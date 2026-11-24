-- Phase 5: security hardening. Run manually in the Supabase SQL editor AFTER 0001 to 0008.
--
-- Why: the browser holds a user JWT and the public anon key, so a signed-in user can call the
-- database API (PostgREST) directly and skip the app's own checks. Anything a plan limit or a
-- business rule depends on must therefore be impossible to do that way.
--
-- 1. Assistants are created, edited and deleted by the server (after it checks membership and
--    the plan limit), never directly by the browser. Users keep read access.
-- 2. Workspaces cannot be edited or deleted directly. No feature uses it yet; when one does,
--    it goes through the server.
-- 3. One workspace per user. Without this, anyone could create unlimited workspaces and
--    get a fresh Free allowance (and a fresh set of limits) for each.

revoke insert, update, delete on public.assistants from authenticated;
revoke update, delete on public.workspaces from authenticated;

-- The server already derives the workspace from the caller's own membership; this keeps the
-- database from handing out a second one, even under concurrent requests.
create or replace function public.create_workspace(p_name text, p_website_url text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  ws uuid;
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  -- serialise concurrent calls from the same user so the check below cannot be raced
  perform pg_advisory_xact_lock(hashtextextended('create_workspace:' || uid::text, 0));

  if exists (select 1 from public.workspace_memberships where user_id = uid) then
    raise exception 'you already have a workspace' using errcode = 'P0001';
  end if;

  insert into public.workspaces (name, website_url, created_by)
  values (trim(p_name), nullif(trim(p_website_url), ''), uid)
  returning id into ws;
  insert into public.workspace_memberships (workspace_id, user_id, role)
  values (ws, uid, 'owner');
  return ws;
end $$;

-- create or replace keeps existing grants; restate them so this file is the whole truth.
revoke all on function public.create_workspace(text, text) from public, anon;
grant execute on function public.create_workspace(text, text) to authenticated;
