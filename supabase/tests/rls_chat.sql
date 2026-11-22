-- Phase 3 checks. Run AFTER 0004. Everything rolls back.
-- Expect NOTICE lines starting with PASS and no errors.
begin;

insert into auth.users (id, aud, role, email) values
  ('00000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated', 'a@test.invalid'),
  ('00000000-0000-0000-0000-00000000000b', 'authenticated', 'authenticated', 'b@test.invalid');

-- ===== two tenants, each with one assistant, one source and one embedded chunk =====
do $$
declare
  ws_a uuid; ws_b uuid; as_a uuid; as_b uuid;
  src_a uuid; src_b uuid; doc_a uuid; doc_b uuid;
  v extensions.vector(1536);
begin
  v := (select array_agg(0.5)::extensions.vector from generate_series(1, 1536));

  insert into public.workspaces (name, created_by) values ('A Co', '00000000-0000-0000-0000-00000000000a') returning id into ws_a;
  insert into public.workspace_memberships (workspace_id, user_id) values (ws_a, '00000000-0000-0000-0000-00000000000a');
  insert into public.assistants (workspace_id, name) values (ws_a, 'A bot') returning id into as_a;
  insert into public.knowledge_sources (workspace_id, assistant_id, type, title, url) values (ws_a, as_a, 'website', 'A site', 'https://a.example') returning id into src_a;
  insert into public.documents (workspace_id, assistant_id, source_id, content_hash, is_active) values (ws_a, as_a, src_a, 'h', true) returning id into doc_a;
  insert into public.knowledge_chunks (workspace_id, assistant_id, source_id, document_id, chunk_index, content, token_count, embedding, is_active)
    values (ws_a, as_a, src_a, doc_a, 0, 'A secret price list', 4, v, true);

  insert into public.workspaces (name, created_by) values ('B Co', '00000000-0000-0000-0000-00000000000b') returning id into ws_b;
  insert into public.workspace_memberships (workspace_id, user_id) values (ws_b, '00000000-0000-0000-0000-00000000000b');
  insert into public.assistants (workspace_id, name) values (ws_b, 'B bot') returning id into as_b;
  insert into public.knowledge_sources (workspace_id, assistant_id, type, title, url) values (ws_b, as_b, 'website', 'B site', 'https://b.example') returning id into src_b;
  insert into public.documents (workspace_id, assistant_id, source_id, content_hash, is_active) values (ws_b, as_b, src_b, 'h', true) returning id into doc_b;
  insert into public.knowledge_chunks (workspace_id, assistant_id, source_id, document_id, chunk_index, content, token_count, embedding, is_active)
    values (ws_b, as_b, src_b, doc_b, 0, 'B own content', 3, v, true);

  -- variables are not substituted in CREATE TABLE AS, so build it dynamically
  execute format(
    'create temp table _ids as select %L::uuid as ws_a, %L::uuid as as_a, %L::uuid as ws_b, %L::uuid as as_b, %L::extensions.vector(1536) as v',
    ws_a, as_a, ws_b, as_b, v::text
  );
  grant select on _ids to authenticated;
end $$;

-- ===== retrieval is scoped to the requested assistant =====
do $$
declare r record; n int; ids record;
begin
  select * into ids from _ids;

  select count(*) into n from public.match_chunks(ids.ws_a, ids.as_a, ids.v, 10);
  if n <> 1 then raise exception 'FAIL: A search should return 1 chunk, got %', n; end if;

  -- asking for B's assistant under A's workspace must return nothing
  select count(*) into n from public.match_chunks(ids.ws_a, ids.as_b, ids.v, 10);
  if n <> 0 then raise exception 'FAIL: cross-tenant search leaked % chunks', n; end if;

  for r in select * from public.match_chunks(ids.ws_a, ids.as_a, ids.v, 10) loop
    if r.content <> 'A secret price list' or r.assistant_id <> ids.as_a then
      raise exception 'FAIL: wrong chunk returned';
    end if;
  end loop;
  raise notice 'PASS: retrieval is scoped to the requested assistant and workspace';
end $$;

-- ===== inactive chunks are never retrieved =====
do $$
declare n int; ids record;
begin
  select * into ids from _ids;
  update public.knowledge_chunks set is_active = false where assistant_id = ids.as_a;
  select count(*) into n from public.match_chunks(ids.ws_a, ids.as_a, ids.v, 10);
  if n <> 0 then raise exception 'FAIL: inactive chunk retrieved'; end if;
  raise notice 'PASS: inactive chunks are excluded';
end $$;

-- ===== users cannot call retrieval directly, or write conversations =====
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);

do $$
declare ids record;
begin
  select * into ids from _ids;
  begin
    perform * from public.match_chunks(ids.ws_a, ids.as_a, ids.v, 5);
    raise exception 'FAIL: user called match_chunks';
  exception when insufficient_privilege then
    raise notice 'PASS: users cannot call match_chunks';
  end;
  begin
    insert into public.conversations (workspace_id, assistant_id) values (ids.ws_a, ids.as_a);
    raise exception 'FAIL: user inserted a conversation';
  exception when insufficient_privilege then
    raise notice 'PASS: users cannot write conversations';
  end;
end $$;

reset role;
rollback;
