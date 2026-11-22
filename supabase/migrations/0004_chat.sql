-- Phase 3: conversations, messages, and assistant-scoped retrieval.
-- Run manually in the Supabase SQL editor AFTER 0001, 0002 and 0003.
--
-- Same write model as Phase 2: users can only READ; the server writes with the
-- service role after verifying workspace membership.

-- ---------- conversations ----------
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  assistant_id uuid not null,
  channel text not null default 'preview' check (channel in ('preview', 'widget')),
  title text check (title is null or char_length(title) <= 200),
  started_by uuid references auth.users (id) on delete set null, -- preview chats only
  visitor_id text check (visitor_id is null or char_length(visitor_id) <= 100), -- widget (Phase 4)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  foreign key (assistant_id, workspace_id)
    references public.assistants (id, workspace_id) on delete cascade,
  unique (id, workspace_id, assistant_id)
);
create index conversations_assistant_idx
  on public.conversations (assistant_id, last_message_at desc);
create index conversations_workspace_idx on public.conversations (workspace_id);
create trigger conversations_updated_at before update on public.conversations
  for each row execute function public.set_updated_at();

-- ---------- messages ----------
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  assistant_id uuid not null,
  conversation_id uuid not null,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (char_length(content) <= 8000),
  status text not null default 'completed' check (status in ('completed', 'failed')),
  -- sources shown to the customer: [{n, title, url, kind}]
  sources jsonb not null default '[]'::jsonb,
  -- retrieval trace for quality review: [{chunk_id, source_id, similarity}]
  retrieval jsonb not null default '[]'::jsonb,
  used_fallback boolean not null default false,
  model text,
  prompt_tokens integer check (prompt_tokens is null or prompt_tokens >= 0),
  completion_tokens integer check (completion_tokens is null or completion_tokens >= 0),
  latency_ms integer check (latency_ms is null or latency_ms >= 0),
  cost_usd numeric(12, 6) check (cost_usd is null or cost_usd >= 0), -- estimate
  error_code text check (error_code is null or char_length(error_code) <= 50),
  -- idempotency: the same client message id can only be accepted once per conversation
  client_message_id uuid,
  created_at timestamptz not null default now(),
  foreign key (conversation_id, workspace_id, assistant_id)
    references public.conversations (id, workspace_id, assistant_id) on delete cascade,
  unique (conversation_id, client_message_id)
);
create index messages_conversation_idx on public.messages (conversation_id, created_at);
create index messages_assistant_idx on public.messages (assistant_id, created_at desc);

-- ---------- RLS: members can read; nobody writes through the API ----------
alter table public.conversations enable row level security;
alter table public.messages enable row level security;

create policy conversations_select_member on public.conversations
  for select to authenticated using (public.is_workspace_member(workspace_id));
create policy messages_select_member on public.messages
  for select to authenticated using (public.is_workspace_member(workspace_id));

revoke all on public.conversations from anon;
revoke all on public.messages from anon;
grant select on public.conversations to authenticated;
grant select on public.messages to authenticated;
grant all on public.conversations to service_role;
grant all on public.messages to service_role;

-- ---------- retrieval ----------
-- Always filtered by BOTH workspace and assistant, and only live (active) chunks
-- from sources that are not paused. Returns scope columns so the server can
-- double-check every row it receives.
create or replace function public.match_chunks(
  p_workspace_id uuid,
  p_assistant_id uuid,
  p_embedding extensions.vector(1536),
  p_limit integer default 8
) returns table (
  chunk_id uuid,
  workspace_id uuid,
  assistant_id uuid,
  source_id uuid,
  source_title text,
  source_type text,
  source_url text,
  content text,
  similarity double precision
)
-- search_path includes `extensions` so pgvector's <=> operator resolves; everything else
-- is schema-qualified (public.*), so nothing else is picked up from the path.
language plpgsql stable security definer set search_path = 'extensions' as $$
begin
  -- pgvector 0.8+: keep scanning the index until enough rows pass the tenant filter.
  -- Ignored on older versions.
  begin
    perform set_config('hnsw.iterative_scan', 'relaxed_order', true);
  exception when others then
    null;
  end;

  return query
  select c.id,
         c.workspace_id,
         c.assistant_id,
         c.source_id,
         s.title,
         s.type,
         c.source_url,
         c.content,
         1 - (c.embedding <=> p_embedding)
    from public.knowledge_chunks c
    join public.knowledge_sources s on s.id = c.source_id
   where c.workspace_id = p_workspace_id
     and c.assistant_id = p_assistant_id
     and c.is_active
     and c.embedding is not null
     and s.status <> 'paused'
   order by c.embedding <=> p_embedding
   limit least(greatest(p_limit, 1), 20);
end $$;

revoke all on function public.match_chunks(uuid, uuid, extensions.vector, integer)
  from public, anon, authenticated;
grant execute on function public.match_chunks(uuid, uuid, extensions.vector, integer)
  to service_role;
