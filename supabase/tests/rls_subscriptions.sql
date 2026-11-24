-- Phase 5 checks (subscriptions). Run AFTER 0008. Everything rolls back.
-- Expect NOTICE lines starting with PASS and no errors.
begin;

insert into auth.users (id, aud, role, email) values
  ('00000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated', 'a@test.invalid'),
  ('00000000-0000-0000-0000-00000000000b', 'authenticated', 'authenticated', 'b@test.invalid');

do $$
declare ws_a uuid; ws_b uuid;
begin
  insert into public.workspaces (name, created_by) values ('A Co', '00000000-0000-0000-0000-00000000000a') returning id into ws_a;
  insert into public.workspace_memberships (workspace_id, user_id) values (ws_a, '00000000-0000-0000-0000-00000000000a');
  insert into public.workspaces (name, created_by) values ('B Co', '00000000-0000-0000-0000-00000000000b') returning id into ws_b;
  insert into public.workspace_memberships (workspace_id, user_id) values (ws_b, '00000000-0000-0000-0000-00000000000b');

  insert into public.subscriptions (workspace_id, plan, status, provider_customer_id)
    values (ws_a, 'growth', 'active', 'cus_secret_a'), (ws_b, 'starter', 'active', 'cus_secret_b');
end $$;

-- ===== constraints =====
do $$
declare ws uuid;
begin
  select id into ws from public.workspaces where name = 'A Co';
  begin
    update public.subscriptions set plan = 'enterprise' where workspace_id = ws;
    raise exception 'FAIL: accepted unknown plan';
  exception when check_violation then null; end;
  begin
    update public.subscriptions set status = 'weird' where workspace_id = ws;
    raise exception 'FAIL: accepted unknown status';
  exception when check_violation then null; end;
  begin
    insert into public.subscriptions (workspace_id, plan) values (ws, 'free');
    raise exception 'FAIL: two subscriptions for one workspace';
  exception when unique_violation then null; end;
  raise notice 'PASS: plan, status and one-per-workspace are enforced';
end $$;

-- ===== a member reads only their own subscription, and not provider columns =====
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);

do $$
declare n int; p text;
begin
  select count(*) into n from public.subscriptions;
  if n <> 1 then raise exception 'FAIL: B sees % subscriptions, expected 1', n; end if;
  select plan into p from public.subscriptions;
  if p <> 'starter' then raise exception 'FAIL: B saw plan %', p; end if;

  begin
    perform provider_customer_id from public.subscriptions;
    raise exception 'FAIL: a member read provider_customer_id';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS: members read only their own plan, never provider ids';
end $$;

-- ===== users cannot write =====
do $$
begin
  begin
    update public.subscriptions set plan = 'scale';
    raise exception 'FAIL: a user upgraded their own plan';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.subscriptions (workspace_id, plan)
      select id, 'scale' from public.workspaces limit 1;
    raise exception 'FAIL: a user inserted a subscription';
  exception when insufficient_privilege then null; end;
  begin
    delete from public.subscriptions;
    raise exception 'FAIL: a user deleted a subscription';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS: users cannot grant themselves a plan';
end $$;

reset role;
set local role anon;
do $$
begin
  begin
    perform 1 from public.subscriptions;
    raise exception 'FAIL: anon read subscriptions';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS: anonymous callers cannot read subscriptions';
end $$;

reset role;
rollback;
