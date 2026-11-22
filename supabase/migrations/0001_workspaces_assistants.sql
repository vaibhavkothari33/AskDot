-- Phase 1: profiles, workspaces, memberships, assistants + RLS.
-- Run manually in the Supabase SQL editor. Safe to run once on a fresh project.

-- ---------- helpers ----------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------- profiles ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  avatar_url text,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- workspaces ----------
create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  website_url text check (website_url is null or char_length(website_url) <= 2048),
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger workspaces_updated_at before update on public.workspaces
  for each row execute function public.set_updated_at();

create table public.workspace_memberships (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'owner' check (role in ('owner')),
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);
create index workspace_memberships_user_idx on public.workspace_memberships (user_id);

-- Membership check used by RLS. SECURITY DEFINER avoids policy recursion.
create or replace function public.is_workspace_member(ws uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.workspace_memberships m
    where m.workspace_id = ws and m.user_id = (select auth.uid())
  );
$$;

-- Atomic workspace creation (there is no direct INSERT policy on workspaces).
create or replace function public.create_workspace(p_name text, p_website_url text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  ws uuid;
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  insert into public.workspaces (name, website_url, created_by)
  values (trim(p_name), nullif(trim(p_website_url), ''), uid)
  returning id into ws;
  insert into public.workspace_memberships (workspace_id, user_id, role)
  values (ws, uid, 'owner');
  return ws;
end $$;

-- ---------- assistants ----------
create table public.assistants (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  public_id text not null unique
    default ('bot_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 20)),
  name text not null check (char_length(name) between 1 and 120),
  business_description text not null default '' check (char_length(business_description) <= 4000),
  instructions text not null default '' check (char_length(instructions) <= 8000),
  language text not null default 'en' check (char_length(language) between 2 and 16),
  fallback_message text not null default
    'Sorry, I could not find that. Please contact us directly.'
    check (char_length(fallback_message) <= 1000),
  status text not null default 'draft' check (status in ('draft', 'published', 'paused')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- child tables will reference (id, workspace_id) so tenants cannot be mismatched
  unique (id, workspace_id)
);
create index assistants_workspace_idx on public.assistants (workspace_id, created_at desc);
create trigger assistants_updated_at before update on public.assistants
  for each row execute function public.set_updated_at();

-- ---------- RLS ----------
alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_memberships enable row level security;
alter table public.assistants enable row level security;

create policy profiles_select_own on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy profiles_update_own on public.profiles
  for update to authenticated using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy workspaces_select_member on public.workspaces
  for select to authenticated using (public.is_workspace_member(id));
create policy workspaces_update_member on public.workspaces
  for update to authenticated using (public.is_workspace_member(id))
  with check (public.is_workspace_member(id));
create policy workspaces_delete_member on public.workspaces
  for delete to authenticated using (public.is_workspace_member(id));
-- no INSERT policy on workspaces: use create_workspace()

create policy memberships_select_own on public.workspace_memberships
  for select to authenticated using (user_id = (select auth.uid()));
-- no insert/update/delete policies: managed by SECURITY DEFINER functions only

create policy assistants_select_member on public.assistants
  for select to authenticated using (public.is_workspace_member(workspace_id));
create policy assistants_insert_member on public.assistants
  for insert to authenticated with check (public.is_workspace_member(workspace_id));
create policy assistants_update_member on public.assistants
  for update to authenticated using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));
create policy assistants_delete_member on public.assistants
  for delete to authenticated using (public.is_workspace_member(workspace_id));

-- ---------- grants ----------
revoke all on function public.create_workspace(text, text) from public, anon;
grant execute on function public.create_workspace(text, text) to authenticated;
revoke all on function public.is_workspace_member(uuid) from public, anon;
grant execute on function public.is_workspace_member(uuid) to authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
