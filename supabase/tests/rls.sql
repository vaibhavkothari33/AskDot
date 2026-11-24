-- RLS isolation check. Run in the Supabase SQL editor AFTER the migration.
-- Everything rolls back. Expect NOTICE lines starting with PASS and no errors.
-- Any "FAIL" exception means a tenant-isolation bug.
begin;

insert into auth.users (id, aud, role, email) values
  ('00000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated', 'a@test.invalid'),
  ('00000000-0000-0000-0000-00000000000b', 'authenticated', 'authenticated', 'b@test.invalid');

-- ===== user A creates a workspace and an assistant =====
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);

do $$
begin
  perform public.create_workspace('A Co', null);
  raise notice 'PASS: A created a workspace';
end $$;

-- the server (service role) creates assistants; here the test plays that part
reset role;
insert into public.assistants (workspace_id, name)
  select id, 'A bot' from public.workspaces where name = 'A Co';
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);

do $$
declare n int;
begin
  select count(*) into n from public.assistants;
  if n <> 1 then raise exception 'FAIL: A should see 1 assistant, saw %', n; end if;
  raise notice 'PASS: A can read own data';
end $$;

-- ===== user B must see nothing of A's =====
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);

do $$
declare n int;
begin
  select count(*) into n from public.workspaces;
  if n <> 0 then raise exception 'FAIL: B sees % workspaces', n; end if;
  select count(*) into n from public.assistants;
  if n <> 0 then raise exception 'FAIL: B sees % assistants', n; end if;
  select count(*) into n from public.workspace_memberships;
  if n <> 0 then raise exception 'FAIL: B sees % memberships', n; end if;
  raise notice 'PASS: B cannot read A data';
end $$;

-- B cannot write into A's workspace (fetch id as superuser first)
reset role;
create temp table _ws as select id from public.workspaces limit 1;
grant select on _ws to authenticated;
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);

do $$
declare ws uuid;
begin
  select id into ws from _ws;
  begin
    insert into public.assistants (workspace_id, name) values (ws, 'intruder');
    raise exception 'FAIL: B inserted into A workspace';
  exception when insufficient_privilege then
    raise notice 'PASS: B cannot insert into A workspace';
  end;
end $$;

-- B cannot update or delete assistants at all through the API (0009 revoked the privileges;
-- before it, RLS made these affect 0 rows). Either way A's data is untouched.
do $$
begin
  begin
    update public.assistants set name = 'hacked';
    raise exception 'FAIL: B updated assistants';
  exception when insufficient_privilege then null; end;
  begin
    delete from public.assistants;
    raise exception 'FAIL: B deleted assistants';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS: B cannot update or delete A data';
end $$;

reset role;
rollback;
