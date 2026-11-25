-- Moderation: suspending accounts, and richer data for /admin.
-- Run manually in the Supabase SQL editor AFTER 0001 to 0010. Adds only; nothing is dropped.

-- One row per suspended workspace. Written and read ONLY by the server (service role).
create table public.workspace_bans (
  workspace_id uuid primary key references public.workspaces (id) on delete cascade,
  reason text not null check (char_length(reason) between 1 and 500),
  banned_by uuid,
  banned_at timestamptz not null default now()
);

alter table public.workspace_bans enable row level security;
-- no policies on purpose: browsers can neither read nor write this table
revoke all on public.workspace_bans from anon, authenticated;
grant all on public.workspace_bans to service_role;

create index if not exists conversations_workspace_time_idx
  on public.conversations (workspace_id, created_at desc);

-- Cross-workspace account list for /admin: busiest first, optionally filtered by email or name.
-- Includes customer email addresses, so only the service role may call it.
create or replace function public.admin_accounts(
  p_month_start timestamptz,
  p_day_start timestamptz,
  p_limit integer,
  p_offset integer,
  p_search text default null
)
returns table (
  workspace_id uuid,
  name text,
  created_at timestamptz,
  owner_email text,
  owner_name text,
  last_sign_in_at timestamptz,
  plan text,
  status text,
  period_end timestamptz,
  assistants bigint,
  sources bigint,
  answers_month bigint,
  answers_day bigint,
  conversations_day bigint,
  cost_month numeric,
  banned_at timestamptz,
  ban_reason text,
  total_count bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  with accounts as (
    select
      w.id,
      w.name,
      w.created_at,
      o.email,
      o.full_name,
      o.last_sign_in_at
    from public.workspaces w
    left join lateral (
      select u.email::text as email,
             coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name') as full_name,
             u.last_sign_in_at
        from public.workspace_memberships m
        join auth.users u on u.id = m.user_id
       where m.workspace_id = w.id and m.role = 'owner'
       order by m.created_at
       limit 1
    ) o on true
    where p_search is null
       or position(lower(p_search) in lower(coalesce(o.email, '') || ' ' || w.name)) > 0
  )
  select
    a.id,
    a.name,
    a.created_at,
    a.email,
    a.full_name,
    a.last_sign_in_at,
    s.plan,
    s.status,
    s.current_period_end,
    (select count(*) from public.assistants x where x.workspace_id = a.id),
    (select count(*) from public.knowledge_sources k where k.workspace_id = a.id),
    m.answers,
    d.answers,
    (select count(*) from public.conversations c
      where c.workspace_id = a.id and c.created_at >= p_day_start),
    m.cost,
    b.banned_at,
    b.reason,
    count(*) over ()
  from accounts a
  left join public.subscriptions s on s.workspace_id = a.id
  left join public.workspace_bans b on b.workspace_id = a.id
  cross join lateral (
    select count(*) filter (where e.counted) as answers, coalesce(sum(e.cost_usd), 0) as cost
      from public.usage_events e
     where e.workspace_id = a.id and e.created_at >= p_month_start
  ) m
  cross join lateral (
    select count(*) as answers
      from public.usage_events e
     where e.workspace_id = a.id and e.counted and e.created_at >= p_day_start
  ) d
  order by d.answers desc, m.answers desc, a.created_at desc
  limit greatest(1, least(p_limit, 200))
  offset greatest(0, p_offset);
$$;

revoke all on function public.admin_accounts(timestamptz, timestamptz, integer, integer, text)
  from public, anon, authenticated;
grant execute on function public.admin_accounts(timestamptz, timestamptz, integer, integer, text)
  to service_role;
