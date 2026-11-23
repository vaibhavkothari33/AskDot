-- Phase 4 checks. Run AFTER 0006. Everything rolls back.
-- Expect NOTICE lines starting with PASS and no errors.
begin;

insert into auth.users (id, aud, role, email) values
  ('00000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated', 'a@test.invalid'),
  ('00000000-0000-0000-0000-00000000000b', 'authenticated', 'authenticated', 'b@test.invalid');

do $$
declare ws_a uuid; ws_b uuid; as_a uuid; as_b uuid;
begin
  insert into public.workspaces (name, created_by) values ('A Co', '00000000-0000-0000-0000-00000000000a') returning id into ws_a;
  insert into public.workspace_memberships (workspace_id, user_id) values (ws_a, '00000000-0000-0000-0000-00000000000a');
  insert into public.assistants (workspace_id, name) values (ws_a, 'A bot') returning id into as_a;
  insert into public.workspaces (name, created_by) values ('B Co', '00000000-0000-0000-0000-00000000000b') returning id into ws_b;
  insert into public.workspace_memberships (workspace_id, user_id) values (ws_b, '00000000-0000-0000-0000-00000000000b');
  insert into public.assistants (workspace_id, name) values (ws_b, 'B bot') returning id into as_b;

  insert into public.allowed_domains (workspace_id, assistant_id, domain) values (ws_a, as_a, 'a-shop.example');
  insert into public.widget_configs (assistant_id, workspace_id, title) values (as_a, ws_a, 'A title');
end $$;

-- ===== domain format is enforced by the database =====
do $$
declare ws uuid; a uuid; bad text;
begin
  select workspace_id, id into ws, a from public.assistants where name = 'A bot';
  foreach bad in array array['UPPER.example', 'no-dot', 'http://x.example', 'bad_char.example', 'a.b', '-x.example', 'x..example', 'x.example/path', 'x.example:8080', ' x.example'] loop
    begin
      insert into public.allowed_domains (workspace_id, assistant_id, domain) values (ws, a, bad);
      raise exception 'FAIL: accepted bad domain %', bad;
    exception when check_violation then null;
    end;
  end loop;
  raise notice 'PASS: malformed domains are rejected';
end $$;

-- ===== config constraints =====
do $$
declare a uuid;
begin
  select id into a from public.assistants where name = 'A bot';
  begin
    update public.widget_configs set accent_color = 'red' where assistant_id = a;
    raise exception 'FAIL: accepted non-hex colour';
  exception when check_violation then null; end;
  begin
    update public.widget_configs set suggested_questions = '["1","2","3","4"]'::jsonb where assistant_id = a;
    raise exception 'FAIL: accepted 4 suggested questions';
  exception when check_violation then null; end;
  begin
    update public.widget_configs set position = 'top' where assistant_id = a;
    raise exception 'FAIL: accepted bad position';
  exception when check_violation then null; end;
  raise notice 'PASS: widget settings are validated by the database';
end $$;

-- ===== rate limiter counts atomically and blocks over the limit =====
do $$
declare r record; i int; denied int := 0;
begin
  for i in 1..12 loop
    select * into r from public.check_rate_limit('test:visitor', 10, 60);
    if not r.allowed then denied := denied + 1; end if;
  end loop;
  if denied <> 2 then raise exception 'FAIL: expected 2 denied of 12, got %', denied; end if;
  if r.retry_after_seconds < 1 or r.retry_after_seconds > 60 then
    raise exception 'FAIL: bad retry_after %', r.retry_after_seconds;
  end if;
  -- a different key is independent
  select * into r from public.check_rate_limit('test:other', 10, 60);
  if not r.allowed then raise exception 'FAIL: keys are not independent'; end if;
  raise notice 'PASS: rate limiter allows 10, blocks the rest, keys independent';
end $$;

-- ===== owners read their own rows only; nobody writes; rate limiter is server-only =====
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);

do $$
declare n int;
begin
  select count(*) into n from public.allowed_domains;
  if n <> 0 then raise exception 'FAIL: B sees % of A domains', n; end if;
  select count(*) into n from public.widget_configs;
  if n <> 0 then raise exception 'FAIL: B sees % of A configs', n; end if;

  begin
    insert into public.allowed_domains (workspace_id, assistant_id, domain)
      select workspace_id, id, 'evil.example' from public.assistants limit 1;
    raise exception 'FAIL: user inserted a domain directly';
  exception when insufficient_privilege then null; end;

  begin
    perform * from public.check_rate_limit('x', 1, 1);
    raise exception 'FAIL: user called check_rate_limit';
  exception when insufficient_privilege then null; end;

  begin
    perform count(*) from public.rate_limits;
    raise exception 'FAIL: user read rate_limits';
  exception when insufficient_privilege then null; end;

  raise notice 'PASS: tenants isolated, no direct writes, rate limiter is server-only';
end $$;

reset role;
rollback;
