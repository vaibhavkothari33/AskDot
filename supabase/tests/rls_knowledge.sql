-- Tenant isolation check for Phase 2 tables. Run AFTER 0003. Everything rolls back.
-- Expect NOTICE lines starting with PASS and no errors.
begin;

insert into auth.users (id, aud, role, email) values
  ('00000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated', 'a@test.invalid'),
  ('00000000-0000-0000-0000-00000000000b', 'authenticated', 'authenticated', 'b@test.invalid');

-- ===== set up user A's workspace, assistant and source (as the table owner) =====
do $$
declare ws uuid; asst uuid; src uuid; doc uuid;
begin
  insert into public.workspaces (name, created_by)
    values ('A Co', '00000000-0000-0000-0000-00000000000a') returning id into ws;
  insert into public.workspace_memberships (workspace_id, user_id)
    values (ws, '00000000-0000-0000-0000-00000000000a');
  insert into public.assistants (workspace_id, name) values (ws, 'A bot') returning id into asst;
  insert into public.knowledge_sources (workspace_id, assistant_id, type, title, url)
    values (ws, asst, 'website', 'A site', 'https://a.example') returning id into src;
  insert into public.documents (workspace_id, assistant_id, source_id, content_hash)
    values (ws, asst, src, 'h') returning id into doc;
  insert into public.knowledge_chunks (workspace_id, assistant_id, source_id, document_id, chunk_index, content, token_count)
    values (ws, asst, src, doc, 0, 'secret text', 2);
end $$;

grant usage on schema public to authenticated;

-- ===== A can read sources but not chunks, and cannot write =====
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);

do $$
declare n int;
begin
  select count(*) into n from public.knowledge_sources;
  if n <> 1 then raise exception 'FAIL: A should see 1 source, saw %', n; end if;
  raise notice 'PASS: A can read own sources';

  begin
    perform count(*) from public.knowledge_chunks;
    raise exception 'FAIL: A can read chunk text directly';
  exception when insufficient_privilege then
    raise notice 'PASS: chunks are not readable by users';
  end;

  begin
    insert into public.knowledge_sources (workspace_id, assistant_id, type, title, url)
      select workspace_id, assistant_id, 'website', 'x', 'https://x.example' from public.knowledge_sources limit 1;
    raise exception 'FAIL: user inserted a source directly';
  exception when insufficient_privilege then
    raise notice 'PASS: users cannot insert sources directly';
  end;
end $$;

-- ===== B sees nothing of A's =====
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);

do $$
declare n int;
begin
  select count(*) into n from public.knowledge_sources;
  if n <> 0 then raise exception 'FAIL: B sees % sources', n; end if;
  select count(*) into n from public.documents;
  if n <> 0 then raise exception 'FAIL: B sees % documents', n; end if;
  select count(*) into n from public.ingestion_jobs;
  if n <> 0 then raise exception 'FAIL: B sees % jobs', n; end if;
  raise notice 'PASS: B cannot read A knowledge data';
end $$;

reset role;
rollback;
