import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Workspace } from "@/types/assistant";
import type { CreateWorkspaceInput } from "@/lib/validation/workspaces";

/** First workspace the signed-in user belongs to (RLS limits rows to theirs). */
export async function findFirstWorkspace(
  db: SupabaseClient,
  userId: string,
): Promise<Workspace | null> {
  const { data, error } = await db
    .from("workspace_memberships")
    .select("workspaces ( id, name, website_url )")
    .eq("user_id", userId)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  const ws = (data as { workspaces: Workspace | Workspace[] | null } | null)?.workspaces;
  return (Array.isArray(ws) ? ws[0] : ws) ?? null;
}

export async function createWorkspaceRpc(
  db: SupabaseClient,
  input: CreateWorkspaceInput,
) {
  const { data, error } = await db.rpc("create_workspace", {
    p_name: input.name,
    p_website_url: input.website_url,
  });
  if (error) throw error;
  return data as string;
}
