import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export interface UsageEventInput {
  workspaceId: string;
  assistantId: string;
  conversationId: string;
  counted: boolean;
  usedFallback: boolean;
  model: string | null;
  promptTokens: number;
  completionTokens: number;
  costUsd: number;
}

/** Service-role write. Holds no message text, so it survives chat retention. */
export async function insertUsageEvent(admin: SupabaseClient, e: UsageEventInput) {
  const { error } = await admin.from("usage_events").insert({
    workspace_id: e.workspaceId,
    assistant_id: e.assistantId,
    conversation_id: e.conversationId,
    kind: "answer",
    counted: e.counted,
    used_fallback: e.usedFallback,
    model: e.model,
    prompt_tokens: e.promptTokens,
    completion_tokens: e.completionTokens,
    cost_usd: e.costUsd,
  });
  if (error) throw error;
}

export interface DailyUsageRow {
  day: string; // YYYY-MM-DD (UTC)
  answers: number;
  counted_answers: number;
  fallbacks: number;
  prompt_tokens: number;
  completion_tokens: number;
  cost_usd: number;
}

/** User-scoped read through a SECURITY INVOKER function, so Row Level Security applies. */
export async function usageDaily(
  db: SupabaseClient,
  workspaceId: string,
  from: Date,
  to: Date,
): Promise<DailyUsageRow[]> {
  const { data, error } = await db.rpc("workspace_usage_daily", {
    p_workspace_id: workspaceId,
    p_from: from.toISOString(),
    p_to: to.toISOString(),
  });
  if (error) throw error;
  // bigint and numeric come back as strings or numbers depending on size; normalise.
  return ((data ?? []) as Record<string, string | number>[]).map((r) => ({
    day: String(r.day),
    answers: Number(r.answers),
    counted_answers: Number(r.counted_answers),
    fallbacks: Number(r.fallbacks),
    prompt_tokens: Number(r.prompt_tokens),
    completion_tokens: Number(r.completion_tokens),
    cost_usd: Number(r.cost_usd),
  }));
}
