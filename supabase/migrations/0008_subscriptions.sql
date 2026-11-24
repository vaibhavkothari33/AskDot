-- Phase 5: subscriptions (plan per workspace).
-- Run manually in the Supabase SQL editor AFTER 0001 to 0007.
--
-- No payment provider is wired up yet. A workspace with no row, or a row that is not
-- active, is on the Free plan. Rows are written by the server (service role) or by the
-- owner in the SQL editor, for example to give a pilot customer a plan:
--
--   insert into public.subscriptions (workspace_id, plan, status)
--   values ('<workspace uuid>', 'starter', 'active')
--   on conflict (workspace_id) do update set plan = excluded.plan, status = excluded.status;
--
-- Members can READ their own workspace's subscription; nobody can write through the API.

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null unique references public.workspaces (id) on delete cascade,
  plan text not null default 'free' check (plan in ('free', 'starter', 'growth', 'scale')),
  billing_interval text not null default 'month' check (billing_interval in ('month', 'year')),
  status text not null default 'active'
    check (status in ('active', 'trialing', 'past_due', 'canceled')),
  current_period_start timestamptz,
  current_period_end timestamptz,
  -- filled by the billing integration later; never exposed to browsers
  provider text check (provider is null or char_length(provider) <= 50),
  provider_customer_id text check (provider_customer_id is null or char_length(provider_customer_id) <= 200),
  provider_subscription_id text check (provider_subscription_id is null or char_length(provider_subscription_id) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (current_period_end is null or current_period_start is null or current_period_end > current_period_start)
);

create trigger subscriptions_updated_at before update on public.subscriptions
  for each row execute function public.set_updated_at();

alter table public.subscriptions enable row level security;

create policy subscriptions_select_member on public.subscriptions
  for select to authenticated using (public.is_workspace_member(workspace_id));

revoke all on public.subscriptions from anon;
-- column-level: the provider ids stay server-only
grant select (id, workspace_id, plan, billing_interval, status, current_period_start,
              current_period_end, created_at, updated_at)
  on public.subscriptions to authenticated;
grant all on public.subscriptions to service_role;

-- Fast monthly count for quota checks: counted answers in a window.
create index usage_events_counted_idx
  on public.usage_events (workspace_id, created_at desc)
  where counted;
