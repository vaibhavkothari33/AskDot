-- Phase 4: embeddable widget. Allowed domains, widget settings, rate limiting.
-- Run manually in the Supabase SQL editor AFTER 0001 to 0005.
--
-- Write model as before: owners can READ through the API; every write happens on the
-- server with the service role after membership is verified. Public (visitor) traffic
-- never touches these tables directly; it goes through server code only.

-- ---------- allowed_domains ----------
create table public.allowed_domains (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  assistant_id uuid not null,
  -- lowercase hostname only, e.g. example.com. Subdomains are covered by matching rules in code.
  domain text not null check (
    domain = lower(domain)
    and char_length(domain) between 4 and 253
    and domain ~ '^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+([a-z]{2,}|xn--[a-z0-9-]+)$'
  ),
  created_at timestamptz not null default now(),
  foreign key (assistant_id, workspace_id)
    references public.assistants (id, workspace_id) on delete cascade,
  unique (assistant_id, domain)
);
create index allowed_domains_assistant_idx on public.allowed_domains (assistant_id);

-- ---------- widget_configs (one row per assistant, created on first save) ----------
create table public.widget_configs (
  assistant_id uuid primary key,
  workspace_id uuid not null,
  title text not null default 'Chat with us' check (char_length(title) between 1 and 60),
  accent_color text not null default '#3978f6' check (accent_color ~ '^#[0-9a-fA-F]{6}$'),
  position text not null default 'right' check (position in ('left', 'right')),
  welcome_message text not null default 'Hi! Ask me anything.'
    check (char_length(welcome_message) between 1 and 300),
  input_placeholder text not null default 'Type your question…'
    check (char_length(input_placeholder) between 1 and 80),
  suggested_questions jsonb not null default '[]'::jsonb check (
    jsonb_typeof(suggested_questions) = 'array' and jsonb_array_length(suggested_questions) <= 3
  ),
  show_branding boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (assistant_id, workspace_id)
    references public.assistants (id, workspace_id) on delete cascade
);
create trigger widget_configs_updated_at before update on public.widget_configs
  for each row execute function public.set_updated_at();

-- ---------- rate_limits (fixed-window counters) ----------
create table public.rate_limits (
  key text not null check (char_length(key) <= 200),
  window_start timestamptz not null,
  count integer not null default 0,
  primary key (key, window_start)
);
create index rate_limits_window_idx on public.rate_limits (window_start);

-- ---------- RLS: owners read, nobody writes through the API ----------
alter table public.allowed_domains enable row level security;
alter table public.widget_configs enable row level security;
alter table public.rate_limits enable row level security;

create policy allowed_domains_select_member on public.allowed_domains
  for select to authenticated using (public.is_workspace_member(workspace_id));
create policy widget_configs_select_member on public.widget_configs
  for select to authenticated using (public.is_workspace_member(workspace_id));
-- rate_limits: no policies at all. Only the service role can touch it.

revoke all on public.allowed_domains from anon;
revoke all on public.widget_configs from anon;
revoke all on public.rate_limits from anon, authenticated;
grant select on public.allowed_domains to authenticated;
grant select on public.widget_configs to authenticated;
grant all on public.allowed_domains to service_role;
grant all on public.widget_configs to service_role;
grant all on public.rate_limits to service_role;

-- ---------- atomic rate limiting ----------
-- Counts one hit for p_key in the current fixed window and says whether it is allowed.
-- One statement, so concurrent requests cannot both slip under the limit.
create or replace function public.check_rate_limit(
  p_key text,
  p_limit integer,
  p_window_seconds integer
) returns table (allowed boolean, hits integer, retry_after_seconds integer)
language plpgsql security definer set search_path = '' as $$
declare
  win timestamptz;
  c integer;
begin
  if p_limit < 1 or p_window_seconds < 1 then
    raise exception 'invalid rate limit parameters';
  end if;

  win := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);

  insert into public.rate_limits as r (key, window_start, count)
  values (p_key, win, 1)
  on conflict (key, window_start) do update set count = r.count + 1
  returning r.count into c;

  allowed := c <= p_limit;
  hits := c;
  retry_after_seconds := greatest(
    1,
    ceil(extract(epoch from (win + make_interval(secs => p_window_seconds) - now())))::integer
  );
  return next;
end $$;

-- Housekeeping: remove old windows. Called by a scheduled job.
create or replace function public.purge_rate_limits(p_older_than interval default interval '2 days')
returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  delete from public.rate_limits where window_start < now() - p_older_than;
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function public.check_rate_limit(text, integer, integer)
  from public, anon, authenticated;
revoke all on function public.purge_rate_limits(interval) from public, anon, authenticated;
grant execute on function public.check_rate_limit(text, integer, integer) to service_role;
grant execute on function public.purge_rate_limits(interval) to service_role;
