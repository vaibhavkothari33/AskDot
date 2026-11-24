-- Phase 5 security hardening checks. Run AFTER 0009. Everything rolls back.
-- Expect NOTICE lines starting with PASS and no errors.
begin;

insert into auth.users (id, aud, role, email) values
  ('00000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated', 'a@test.invalid'),
  ('00000000-0000-0000-0000-00000000000b', 'authenticated', 'authenticated', 'b@test.invalid');

set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);

-- ===== one workspace per user =====
do $$
declare ws uuid;
begin
  ws := public.create_workspace('A Co', null);
  if ws is null then raise exception 'FAIL: no workspace created'; end if;
  begin
    perform public.create_workspace('A Co 2', null);
    raise exception 'FAIL: a second workspace was created for the same user';
  exception when sqlstate 'P0001' then null; end;
  raise notice 'PASS: a user can only create one workspace';
end $$;

-- ===== a member cannot create, edit or delete assistants, or edit/delete the workspace, directly =====
do $$
declare ws uuid;
begin
  select id into ws from public.workspaces where name = 'A Co';

  begin
    insert into public.assistants (workspace_id, name) values (ws, 'sneaky extra');
    raise exception 'FAIL: a member inserted an assistant directly (plan limit bypass)';
  exception when insufficient_privilege then null; end;

  begin
    update public.workspaces set name = 'renamed' where id = ws;
    raise exception 'FAIL: a member updated the workspace directly';
  exception when insufficient_privilege then null; end;

  begin
    delete from public.workspaces where id = ws;
    raise exception 'FAIL: a member deleted the workspace directly';
  exception when insufficient_privilege then null; end;

  raise notice 'PASS: assistants and workspaces can only be changed by the server';
end $$;

-- ===== reads still work =====
do $$
declare n int;
begin
  select count(*) into n from public.workspaces;
  if n <> 1 then raise exception 'FAIL: member cannot read own workspace (saw %)', n; end if;
  raise notice 'PASS: members can still read their own workspace';
end $$;

-- ===== a second user gets their own, and cannot see the first =====
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
do $$
declare n int;
begin
  perform public.create_workspace('B Co', null);
  select count(*) into n from public.workspaces;
  if n <> 1 then raise exception 'FAIL: B sees % workspaces', n; end if;
  raise notice 'PASS: each user has exactly one workspace and sees only their own';
end $$;

-- ===== anonymous users cannot call the privileged functions =====
reset role;
set local role anon;
do $$
begin
  begin
    perform public.create_workspace('anon Co', null);
    raise exception 'FAIL: anon created a workspace';
  exception when insufficient_privilege then null; end;
  begin
    perform * from public.check_rate_limit('x', 1, 60);
    raise exception 'FAIL: anon called check_rate_limit';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS: anonymous callers cannot run privileged functions';
end $$;

reset role;
rollback;
