-- Phase 5: read-only cross-workspace views for the /admin page.
-- Run manually in the Supabase SQL editor AFTER 0001 to 0009.
--
-- These functions read across ALL workspaces (that is their job) and include customer email
-- addresses, so they are callable ONLY by the server's service role. They are never exposed to
-- browsers: anon and authenticated are explicitly revoked. The app calls them only after
-- checking that the signed-in user's email is on the ADMIN_EMAILS list.

create or replace function public.admin_workspaces(
  p_month_start timestamptz,
  p_limit integer,
  p_offset integer
)
returns table (
  workspace_id uuid,
  name text,
  created_at timestamptz,
  owner_email text,
  plan text,
  status text,
  period_end timestamptz,
  assistants bigint,
  sources bigint,
  answers_month bigint,
  cost_month numeric,
  total_count bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    w.id,
    w.name,
    w.created_at,
    (select u.email::text
       from public.workspace_memberships m
       join auth.users u on u.id = m.user_id
      where m.workspace_id = w.id and m.role = 'owner'
      order by m.created_at
      limit 1),
    s.plan,
    s.status,
    s.current_period_end,
    (select count(*) from public.assistants a where a.workspace_id = w.id),
    (select count(*) from public.knowledge_sources k where k.workspace_id = w.id),
    (select count(*) from public.usage_events e
      where e.workspace_id = w.id and e.counted and e.created_at >= p_month_start),
    (select coalesce(sum(e.cost_usd), 0) from public.usage_events e
      where e.workspace_id = w.id and e.created_at >= p_month_start),
    count(*) over ()
  from public.workspaces w
  left join public.subscriptions s on s.workspace_id = w.id
  order by w.created_at desc
  limit greatest(1, least(p_limit, 200))
  offset greatest(0, p_offset);
$$;

create or replace function public.admin_totals(p_month_start timestamptz)
returns table (
  workspaces bigint,
  assistants bigint,
  sources bigint,
  conversations bigint,
  answers_month bigint,
  cost_month numeric
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select count(*) from public.workspaces),
    (select count(*) from public.assistants),
    (select count(*) from public.knowledge_sources),
    (select count(*) from public.conversations),
    (select count(*) from public.usage_events where counted and created_at >= p_month_start),
    (select coalesce(sum(cost_usd), 0) from public.usage_events where created_at >= p_month_start);
$$;

revoke all on function public.admin_workspaces(timestamptz, integer, integer)
  from public, anon, authenticated;
revoke all on function public.admin_totals(timestamptz) from public, anon, authenticated;
grant execute on function public.admin_workspaces(timestamptz, integer, integer) to service_role;
grant execute on function public.admin_totals(timestamptz) to service_role;
