import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { SubscriptionLike } from "@/lib/plans";

const COLUMNS = "plan, status, current_period_start, current_period_end";

/** Works with the user-scoped client (RLS) or the service-role client. */
export async function getSubscription(
  db: SupabaseClient,
  workspaceId: string,
): Promise<SubscriptionLike | null> {
  const { data, error } = await db
    .from("subscriptions")
    .select(COLUMNS)
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  if (error) throw error;
  return (data as SubscriptionLike | null) ?? null;
}

/** Answers that called the AI model inside the window. Index: usage_events_counted_idx. */
export async function countCountedAnswers(
  db: SupabaseClient,
  workspaceId: string,
  from: Date,
  to: Date,
): Promise<number> {
  const { count, error } = await db
    .from("usage_events")
    .select("id", { count: "exact", head: true })
    .eq("workspace_id", workspaceId)
    .eq("counted", true)
    .gte("created_at", from.toISOString())
    .lt("created_at", to.toISOString());
  if (error) throw error;
  return count ?? 0;
}

export async function countAssistants(
  db: SupabaseClient,
  workspaceId: string,
): Promise<number> {
  const { count, error } = await db
    .from("assistants")
    .select("id", { count: "exact", head: true })
    .eq("workspace_id", workspaceId);
  if (error) throw error;
  return count ?? 0;
}
