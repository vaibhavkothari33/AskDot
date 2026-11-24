-- Phase 5 admin checks. Run AFTER 0010. Everything rolls back.
-- Expect NOTICE lines starting with PASS and no errors.
begin;

insert into auth.users (id, aud, role, email) values
  ('00000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated', 'a@test.invalid');

-- the server (service role) can read across tenants
do $$
declare ws uuid; r record;
begin
  insert into public.workspaces (name, created_by) values ('A Co', '00000000-0000-0000-0000-00000000000a') returning id into ws;
  insert into public.workspace_memberships (workspace_id, user_id) values (ws, '00000000-0000-0000-0000-00000000000a');
  insert into public.usage_events (workspace_id, counted, cost_usd) values (ws, true, 0.002), (ws, false, 0);

  select * into r from public.admin_workspaces(date_trunc('month', now()), 10, 0) where name = 'A Co';
  if r.owner_email <> 'a@test.invalid' or r.answers_month <> 1 or r.assistants <> 0 then
    raise exception 'FAIL: admin_workspaces returned %', r;
  end if;

  select * into r from public.admin_totals(date_trunc('month', now()));
  if r.workspaces < 1 or r.answers_month < 1 then raise exception 'FAIL: admin_totals returned %', r; end if;
  raise notice 'PASS: admin functions read across workspaces';
end $$;

-- browsers (signed in or not) cannot call them
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
do $$
begin
  begin
    perform * from public.admin_workspaces(now(), 10, 0);
    raise exception 'FAIL: a signed-in user called admin_workspaces';
  exception when insufficient_privilege then null; end;
  begin
    perform * from public.admin_totals(now());
    raise exception 'FAIL: a signed-in user called admin_totals';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS: signed-in users cannot call admin functions';
end $$;

reset role;
set local role anon;
do $$
begin
  begin
    perform * from public.admin_workspaces(now(), 10, 0);
    raise exception 'FAIL: anon called admin_workspaces';
  exception when insufficient_privilege then null; end;
  begin
    perform * from public.admin_totals(now());
    raise exception 'FAIL: anon called admin_totals';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS: anonymous callers cannot call admin functions';
end $$;

reset role;
rollback;
