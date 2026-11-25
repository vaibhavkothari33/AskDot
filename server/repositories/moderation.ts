import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Service-role only: browsers have no access to workspace_bans. */

/** Postgres / PostgREST codes for "that table or function does not exist yet". */
export function isMissingMigration(error: { code?: string } | null | undefined): boolean {
  return ["42P01", "42883", "PGRST202", "PGRST205"].includes(error?.code ?? "");
}

/**
 * Whether a workspace is suspended. Until migration 0011 has been run there is nothing to
 * check, so the app keeps working; any other database error is thrown (never "not banned").
 */
export async function isWorkspaceBanned(
  admin: SupabaseClient,
  workspaceId: string,
): Promise<boolean> {
  const { data, error } = await admin
    .from("workspace_bans")
    .select("workspace_id")
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  if (error) {
    if (isMissingMigration(error)) return false;
    throw error;
  }
  return !!data;
}

export async function insertBan(
  admin: SupabaseClient,
  row: { workspaceId: string; reason: string; bannedBy: string },
) {
  const { error } = await admin
    .from("workspace_bans")
    .upsert(
      { workspace_id: row.workspaceId, reason: row.reason, banned_by: row.bannedBy },
      { onConflict: "workspace_id" },
    );
  if (error) throw error;
}

export async function deleteBan(admin: SupabaseClient, workspaceId: string) {
  const { error } = await admin
    .from("workspace_bans")
    .delete()
    .eq("workspace_id", workspaceId);
  if (error) throw error;
}

export async function isMember(
  admin: SupabaseClient,
  workspaceId: string,
  userId: string,
): Promise<boolean> {
  const { count, error } = await admin
    .from("workspace_memberships")
    .select("user_id", { count: "exact", head: true })
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId);
  if (error) throw error;
  return (count ?? 0) > 0;
}
