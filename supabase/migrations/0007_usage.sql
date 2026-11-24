-- Phase 5: usage metering.
-- Run manually in the Supabase SQL editor AFTER 0001 to 0006.
--
-- One row per assistant reply. It holds NO message text, so it can be kept after the
-- visitor conversation is purged (retention) and still back a monthly plan count.
-- Written by the server with the service role; workspace members can only READ.
--
-- Deliberately no foreign key to assistants or conversations: deleting an assistant or
-- purging old chats must not erase what was already used this billing period.

create table public.usage_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  assistant_id uuid,
  conversation_id uuid,
  kind text not null default 'answer' check (kind in ('answer')),
  -- true when a model call was made. Greetings and "nothing found" replies cost nothing
  -- and do not count against a plan.
  counted boolean not null,
  used_fallback boolean not null default false,
  model text check (model is null or char_length(model) <= 100),
  prompt_tokens integer not null default 0 check (prompt_tokens >= 0),
  completion_tokens integer not null default 0 check (completion_tokens >= 0),
  cost_usd numeric(12, 6) not null default 0 check (cost_usd >= 0), -- estimate
  created_at timestamptz not null default now()
);

create index usage_events_workspace_time_idx
  on public.usage_events (workspace_id, created_at desc);
create index usage_events_assistant_time_idx
  on public.usage_events (assistant_id, created_at desc);

alter table public.usage_events enable row level security;

create policy usage_events_select_member on public.usage_events
  for select to authenticated using (public.is_workspace_member(workspace_id));

revoke all on public.usage_events from anon;
grant select on public.usage_events to authenticated;
grant all on public.usage_events to service_role;

-- Per-day totals for a workspace. SECURITY INVOKER (the default), so Row Level Security
-- applies: a user only ever aggregates workspaces they belong to.
create or replace function public.workspace_usage_daily(
  p_workspace_id uuid,
  p_from timestamptz,
  p_to timestamptz
)
returns table (
  day date,
  answers bigint,
  counted_answers bigint,
  fallbacks bigint,
  prompt_tokens bigint,
  completion_tokens bigint,
  cost_usd numeric
)
language sql
stable
set search_path = ''
as $$
  select
    (u.created_at at time zone 'UTC')::date as day,
    count(*) as answers,
    count(*) filter (where u.counted) as counted_answers,
    count(*) filter (where u.used_fallback) as fallbacks,
    coalesce(sum(u.prompt_tokens), 0)::bigint as prompt_tokens,
    coalesce(sum(u.completion_tokens), 0)::bigint as completion_tokens,
    coalesce(sum(u.cost_usd), 0) as cost_usd
  from public.usage_events u
  where u.workspace_id = p_workspace_id
    and u.created_at >= p_from
    and u.created_at < p_to
  group by 1
  order by 1;
$$;

revoke all on function public.workspace_usage_daily(uuid, timestamptz, timestamptz) from public, anon;
grant execute on function public.workspace_usage_daily(uuid, timestamptz, timestamptz)
  to authenticated, service_role;
