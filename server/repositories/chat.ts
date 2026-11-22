import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ChatSource } from "@/lib/chat-events";

// Reads for the UI use the user-scoped client (RLS). Writes use the admin client and are
// always scoped by workspace and assistant.

export interface Scope {
  workspaceId: string;
  assistantId: string;
}

export async function conversationExists(
  admin: SupabaseClient,
  scope: Scope,
  conversationId: string,
): Promise<boolean> {
  const { data, error } = await admin
    .from("conversations")
    .select("id")
    .eq("id", conversationId)
    .eq("workspace_id", scope.workspaceId)
    .eq("assistant_id", scope.assistantId)
    .maybeSingle();
  if (error) throw error;
  return !!data;
}

export async function createConversation(
  admin: SupabaseClient,
  scope: Scope,
  input: { title: string; userId: string },
): Promise<string> {
  const { data, error } = await admin
    .from("conversations")
    .insert({
      workspace_id: scope.workspaceId,
      assistant_id: scope.assistantId,
      channel: "preview",
      title: input.title.slice(0, 200),
      started_by: input.userId,
    })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

/** Returns "duplicate" if this client message id was already accepted for the conversation. */
export async function insertUserMessage(
  admin: SupabaseClient,
  scope: Scope,
  conversationId: string,
  input: { content: string; clientMessageId: string },
): Promise<"ok" | "duplicate"> {
  const { error } = await admin.from("messages").insert({
    workspace_id: scope.workspaceId,
    assistant_id: scope.assistantId,
    conversation_id: conversationId,
    role: "user",
    content: input.content,
    client_message_id: input.clientMessageId,
  });
  if (!error) return "ok";
  if (error.code === "23505") return "duplicate"; // unique (conversation_id, client_message_id)
  throw error;
}

export async function recentMessages(
  admin: SupabaseClient,
  scope: Scope,
  conversationId: string,
  limit: number,
): Promise<{ role: "user" | "assistant"; content: string }[]> {
  const { data, error } = await admin
    .from("messages")
    .select("role, content")
    .eq("workspace_id", scope.workspaceId)
    .eq("assistant_id", scope.assistantId)
    .eq("conversation_id", conversationId)
    .eq("status", "completed")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return ((data ?? []) as { role: "user" | "assistant"; content: string }[]).reverse();
}

export interface AssistantMessageRow {
  content: string;
  status: "completed" | "failed";
  sources: ChatSource[];
  retrieval: {
    chunk_id: string;
    source_id: string;
    similarity: number;
    used?: boolean;
  }[];
  usedFallback: boolean;
  model: string | null;
  promptTokens: number | null;
  completionTokens: number | null;
  latencyMs: number;
  costUsd: number | null;
  errorCode: string | null;
}

export async function insertAssistantMessage(
  admin: SupabaseClient,
  scope: Scope,
  conversationId: string,
  m: AssistantMessageRow,
): Promise<string> {
  const { data, error } = await admin
    .from("messages")
    .insert({
      workspace_id: scope.workspaceId,
      assistant_id: scope.assistantId,
      conversation_id: conversationId,
      role: "assistant",
      content: m.content.slice(0, 8000),
      status: m.status,
      sources: m.sources,
      retrieval: m.retrieval,
      used_fallback: m.usedFallback,
      model: m.model,
      prompt_tokens: m.promptTokens,
      completion_tokens: m.completionTokens,
      latency_ms: m.latencyMs,
      cost_usd: m.costUsd,
      error_code: m.errorCode,
    })
    .select("id")
    .single();
  if (error) throw error;

  await admin
    .from("conversations")
    .update({ last_message_at: new Date().toISOString() })
    .eq("id", conversationId)
    .eq("workspace_id", scope.workspaceId);
  return data.id as string;
}

// ---------- reads for the UI (user-scoped, RLS applies) ----------

export interface ConversationSummary {
  id: string;
  assistant_id: string;
  channel: string;
  title: string | null;
  created_at: string;
  last_message_at: string;
}

export async function listConversations(
  db: SupabaseClient,
  workspaceId: string,
  opts: { assistantId?: string; page: number; limit: number },
) {
  const from = (opts.page - 1) * opts.limit;
  let q = db
    .from("conversations")
    .select("id, assistant_id, channel, title, created_at, last_message_at", {
      count: "exact",
    })
    .eq("workspace_id", workspaceId)
    .order("last_message_at", { ascending: false })
    .range(from, from + opts.limit - 1);
  if (opts.assistantId) q = q.eq("assistant_id", opts.assistantId);
  const { data, error, count } = await q;
  if (error) throw error;
  return { items: (data ?? []) as ConversationSummary[], total: count ?? 0 };
}

export interface StoredMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  status: "completed" | "failed";
  sources: ChatSource[];
  used_fallback: boolean;
  created_at: string;
}

export async function getConversationWithMessages(
  db: SupabaseClient,
  workspaceId: string,
  conversationId: string,
  limit = 200,
) {
  const { data: conversation, error } = await db
    .from("conversations")
    .select("id, assistant_id, channel, title, created_at, last_message_at")
    .eq("workspace_id", workspaceId)
    .eq("id", conversationId)
    .maybeSingle();
  if (error) throw error;
  if (!conversation) return null;

  const { data: messages, error: mErr } = await db
    .from("messages")
    .select("id, role, content, status, sources, used_fallback, created_at")
    .eq("workspace_id", workspaceId)
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true })
    .limit(limit);
  if (mErr) throw mErr;
  return {
    conversation: conversation as ConversationSummary,
    messages: (messages ?? []) as StoredMessage[],
  };
}

export async function countConversations(
  db: SupabaseClient,
  workspaceId: string,
  assistantId: string,
) {
  const { count, error } = await db
    .from("conversations")
    .select("id", { count: "exact", head: true })
    .eq("workspace_id", workspaceId)
    .eq("assistant_id", assistantId);
  if (error) throw error;
  return count ?? 0;
}
