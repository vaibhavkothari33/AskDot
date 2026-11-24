-- Phase 5 checks (usage metering). Run AFTER 0007. Everything rolls back.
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

  insert into public.usage_events (workspace_id, counted, used_fallback, prompt_tokens, completion_tokens, cost_usd)
    values (ws_a, true, false, 1000, 100, 0.001), (ws_a, false, true, 0, 0, 0),
           (ws_b, true, false, 5000, 500, 0.005);
end $$;

-- ===== a member sees only their own workspace, through the table and the function =====
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);

do $$
declare n int; ws_a uuid; ws_b uuid; r record;
begin
  select id into ws_a from public.workspaces where name = 'A Co';
  select id into ws_b from public.workspaces where name = 'B Co';

  select count(*) into n from public.usage_events;
  if n <> 1 then raise exception 'FAIL: B sees % usage rows, expected 1', n; end if;

  select count(*) into n from public.workspace_usage_daily(ws_a, now() - interval '1 day', now() + interval '1 day');
  if n <> 0 then raise exception 'FAIL: B aggregated workspace A usage'; end if;

  select * into r from public.workspace_usage_daily(ws_b, now() - interval '1 day', now() + interval '1 day');
  if r.answers <> 1 or r.counted_answers <> 1 or r.prompt_tokens <> 5000 then
    raise exception 'FAIL: B own usage wrong: %', r;
  end if;
  raise notice 'PASS: members only read and aggregate their own workspace usage';
end $$;

-- ===== users cannot write usage =====
do $$
declare ws_b uuid;
begin
  select id into ws_b from public.workspaces where name = 'B Co';
  begin
    insert into public.usage_events (workspace_id, counted) values (ws_b, false);
    raise exception 'FAIL: a user inserted a usage event';
  exception when insufficient_privilege then null; end;
  begin
    update public.usage_events set counted = false;
    raise exception 'FAIL: a user updated usage';
  exception when insufficient_privilege then null; end;
  begin
    delete from public.usage_events;
    raise exception 'FAIL: a user deleted usage';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS: users cannot write usage events';
end $$;

-- ===== anonymous callers get nothing =====
reset role;
set local role anon;
do $$
begin
  begin
    perform 1 from public.usage_events;
    raise exception 'FAIL: anon read usage_events';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS: anonymous callers cannot read usage';
end $$;

reset role;
rollback;
