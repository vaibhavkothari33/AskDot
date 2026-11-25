import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Assistant } from "@/types/assistant";
import type {
  CreateAssistantInput,
  UpdateAssistantInput,
} from "@/lib/validation/assistants";

// Every method requires workspaceId. RLS is a second layer, not the only one.
const COLUMNS =
  "id, workspace_id, public_id, name, business_description, instructions, language, fallback_message, status, created_at, updated_at";

export async function listAssistants(
  db: SupabaseClient,
  workspaceId: string,
  { page, limit }: { page: number; limit: number },
) {
  const from = (page - 1) * limit;
  const { data, error, count } = await db
    .from("assistants")
    .select(COLUMNS, { count: "exact" })
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false })
    .range(from, from + limit - 1);
  if (error) throw error;
  return { items: (data ?? []) as Assistant[], total: count ?? 0 };
}

export async function getAssistant(db: SupabaseClient, workspaceId: string, id: string) {
  const { data, error } = await db
    .from("assistants")
    .select(COLUMNS)
    .eq("workspace_id", workspaceId)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return (data as Assistant | null) ?? null;
}

export async function insertAssistant(
  db: SupabaseClient,
  workspaceId: string,
  input: CreateAssistantInput,
) {
  const { data, error } = await db
    .from("assistants")
    .insert({ ...input, workspace_id: workspaceId })
    .select(COLUMNS)
    .single();
  if (error) throw error;
  return data as Assistant;
}

/** Ids oldest first: used to settle two creations that raced past the limit check. */
export async function listAssistantIdsByAge(db: SupabaseClient, workspaceId: string) {
  const { data, error } = await db
    .from("assistants")
    .select("id")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: true })
    .order("id", { ascending: true });
  if (error) throw error;
  return (data ?? []).map((r) => String(r.id));
}

export async function patchAssistant(
  db: SupabaseClient,
  workspaceId: string,
  id: string,
  patch: UpdateAssistantInput,
) {
  const { data, error } = await db
    .from("assistants")
    .update(patch)
    .eq("workspace_id", workspaceId)
    .eq("id", id)
    .select(COLUMNS)
    .maybeSingle();
  if (error) throw error;
  return (data as Assistant | null) ?? null;
}

export async function removeAssistant(
  db: SupabaseClient,
  workspaceId: string,
  id: string,
) {
  const { data, error } = await db
    .from("assistants")
    .delete()
    .eq("workspace_id", workspaceId)
    .eq("id", id)
    .select("id");
  if (error) throw error;
  return (data?.length ?? 0) > 0;
}
