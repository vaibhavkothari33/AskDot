-- Phase 1 fix: explicit table privileges.
-- Row Level Security only filters rows for roles that already hold table
-- privileges. Newer Supabase projects do not auto-grant them, so grant the
-- minimum each table needs. Safe to run more than once.

-- Never expose these tables to unauthenticated (anon) requests.
revoke all on public.profiles from anon;
revoke all on public.workspaces from anon;
revoke all on public.workspace_memberships from anon;
revoke all on public.assistants from anon;

-- Signed-in users: least privilege. RLS policies still decide which rows.
grant select, update on public.profiles to authenticated;
grant select, update, delete on public.workspaces to authenticated;       -- insert via create_workspace()
grant select on public.workspace_memberships to authenticated;            -- writes via SECURITY DEFINER only
grant select, insert, update, delete on public.assistants to authenticated;

-- Server-side privileged client (service role) for jobs and admin tasks.
grant all on public.profiles to service_role;
grant all on public.workspaces to service_role;
grant all on public.workspace_memberships to service_role;
grant all on public.assistants to service_role;
