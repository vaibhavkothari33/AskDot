-- Phase 2: knowledge sources, documents, chunks (pgvector), ingestion jobs.
-- Run manually in the Supabase SQL editor AFTER 0001 and 0002.
--
-- Write model: browsers/users can only READ these tables (RLS + SELECT grant).
-- All writes happen on the server with the service role, after the server has
-- verified the caller's workspace membership. This also stops a user from
-- pointing a source at someone else's storage object.

create extension if not exists vector with schema extensions;

-- ---------- knowledge_sources ----------
create table public.knowledge_sources (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  assistant_id uuid not null,
  type text not null check (type in ('website', 'file', 'faq')),
  title text not null check (char_length(title) between 1 and 300),
  url text check (url is null or char_length(url) <= 2048),
  raw_text text check (raw_text is null or char_length(raw_text) <= 20000),
  storage_path text,
  file_name text check (file_name is null or char_length(file_name) <= 255),
  file_size bigint check (file_size is null or file_size >= 0),
  mime_type text,
  status text not null default 'pending'
    check (status in ('pending', 'processing', 'completed', 'failed', 'paused')),
  error_message text check (error_message is null or char_length(error_message) <= 500),
  pages_total integer not null default 0 check (pages_total >= 0),
  pages_processed integer not null default 0 check (pages_processed >= 0),
  last_synced_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (assistant_id, workspace_id)
    references public.assistants (id, workspace_id) on delete cascade,
  -- children reference this so tenant/assistant can never mismatch
  unique (id, workspace_id, assistant_id),
  check (
    (type = 'website' and url is not null)
    or (type = 'file' and storage_path is not null)
    or (type = 'faq' and raw_text is not null)
  )
);
create index knowledge_sources_assistant_idx
  on public.knowledge_sources (assistant_id, created_at desc);
create index knowledge_sources_workspace_idx on public.knowledge_sources (workspace_id);
create index knowledge_sources_status_idx on public.knowledge_sources (status)
  where status in ('pending', 'processing');
create trigger knowledge_sources_updated_at before update on public.knowledge_sources
  for each row execute function public.set_updated_at();

-- ---------- documents (one active version per source) ----------
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  assistant_id uuid not null,
  source_id uuid not null,
  url text,
  title text,
  content_hash text not null,
  char_count integer not null default 0,
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  foreign key (source_id, workspace_id, assistant_id)
    references public.knowledge_sources (id, workspace_id, assistant_id) on delete cascade,
  unique (id, workspace_id, assistant_id)
);
create index documents_source_idx on public.documents (source_id, is_active);

-- ---------- knowledge_chunks ----------
-- Embedding dimension (1536) matches OpenAI text-embedding-3-small. The model
-- and dimension are stored per row so a future model change can be re-embedded.
create table public.knowledge_chunks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  assistant_id uuid not null,
  source_id uuid not null,
  document_id uuid not null,
  chunk_index integer not null check (chunk_index >= 0),
  content text not null,
  token_count integer not null check (token_count > 0),
  embedding extensions.vector(1536),
  embedding_model text,
  embedding_dim integer,
  source_url text,
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  foreign key (document_id, workspace_id, assistant_id)
    references public.documents (id, workspace_id, assistant_id) on delete cascade
);
create index knowledge_chunks_assistant_active_idx
  on public.knowledge_chunks (assistant_id) where is_active;
create index knowledge_chunks_pending_embed_idx
  on public.knowledge_chunks (document_id, chunk_index) where embedding is null;
create index knowledge_chunks_source_idx on public.knowledge_chunks (source_id);
-- Approximate nearest-neighbour index for retrieval (Phase 3 always filters by assistant).
create index knowledge_chunks_embedding_idx
  on public.knowledge_chunks using hnsw (embedding extensions.vector_cosine_ops)
  where is_active;

-- ---------- ingestion_jobs ----------
create table public.ingestion_jobs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  assistant_id uuid not null,
  source_id uuid not null,
  status text not null default 'queued'
    check (status in ('queued', 'running', 'completed', 'failed')),
  attempts integer not null default 0,
  progress integer not null default 0 check (progress between 0 and 100),
  tokens_used integer not null default 0,
  error_message text check (error_message is null or char_length(error_message) <= 500),
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (source_id, workspace_id, assistant_id)
    references public.knowledge_sources (id, workspace_id, assistant_id) on delete cascade
);
create index ingestion_jobs_source_idx on public.ingestion_jobs (source_id, created_at desc);

-- ---------- RLS: members can read; nobody writes through the API ----------
alter table public.knowledge_sources enable row level security;
alter table public.documents enable row level security;
alter table public.knowledge_chunks enable row level security;
alter table public.ingestion_jobs enable row level security;

create policy knowledge_sources_select_member on public.knowledge_sources
  for select to authenticated using (public.is_workspace_member(workspace_id));
create policy documents_select_member on public.documents
  for select to authenticated using (public.is_workspace_member(workspace_id));
create policy knowledge_chunks_select_member on public.knowledge_chunks
  for select to authenticated using (public.is_workspace_member(workspace_id));
create policy ingestion_jobs_select_member on public.ingestion_jobs
  for select to authenticated using (public.is_workspace_member(workspace_id));

-- ---------- grants (least privilege) ----------
revoke all on public.knowledge_sources from anon;
revoke all on public.documents from anon;
revoke all on public.knowledge_chunks from anon;
revoke all on public.ingestion_jobs from anon;

grant select on public.knowledge_sources to authenticated;
grant select on public.documents to authenticated;
-- Chunk text/embeddings are internal: browsers never need them.
revoke all on public.knowledge_chunks from authenticated;
grant select on public.ingestion_jobs to authenticated;

grant all on public.knowledge_sources to service_role;
grant all on public.documents to service_role;
grant all on public.knowledge_chunks to service_role;
grant all on public.ingestion_jobs to service_role;

-- ---------- functions (service role only) ----------
-- Write embeddings for many chunks of one document in a single round trip.
create or replace function public.set_chunk_embeddings(
  p_document_id uuid,
  p_model text,
  p_dim integer,
  p_items jsonb
) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  n integer;
begin
  update public.knowledge_chunks c
     set embedding = (i.embedding)::extensions.vector,
         embedding_model = p_model,
         embedding_dim = p_dim
    from jsonb_to_recordset(p_items) as i(id uuid, embedding text)
   where c.id = i.id
     and c.document_id = p_document_id;
  get diagnostics n = row_count;
  return n;
end $$;

-- Atomically make one document the live version of its source: old chunks are
-- removed in the same transaction, so retrieval never sees a mix of versions.
create or replace function public.activate_document(
  p_source_id uuid,
  p_document_id uuid
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1 from public.knowledge_chunks
     where document_id = p_document_id and embedding is null
  ) then
    raise exception 'document has chunks without embeddings';
  end if;

  delete from public.documents
   where source_id = p_source_id and id <> p_document_id;   -- cascades to old chunks

  update public.documents set is_active = true where id = p_document_id;
  update public.knowledge_chunks set is_active = true where document_id = p_document_id;
end $$;

revoke all on function public.set_chunk_embeddings(uuid, text, integer, jsonb)
  from public, anon, authenticated;
revoke all on function public.activate_document(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.set_chunk_embeddings(uuid, text, integer, jsonb) to service_role;
grant execute on function public.activate_document(uuid, uuid) to service_role;

-- ---------- private storage bucket for uploads ----------
-- No storage policies are created, so only the service role can read or write.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('knowledge-files', 'knowledge-files', false, 8388608,
        array['application/pdf', 'text/plain'])
on conflict (id) do nothing;
