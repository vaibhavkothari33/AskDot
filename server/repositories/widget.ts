import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Assistant } from "@/types/assistant";

// Reads for the dashboard may use the user client; everything public or writing uses the admin
// client and is always scoped by workspace and assistant.

const ASSISTANT_COLUMNS =
  "id, workspace_id, public_id, name, business_description, instructions, language, fallback_message, status, created_at, updated_at";

export async function getBotByPublicId(admin: SupabaseClient, publicId: string) {
  const { data, error } = await admin
    .from("assistants")
    .select(ASSISTANT_COLUMNS)
    .eq("public_id", publicId)
    .maybeSingle();
  if (error) throw error;
  return (data as Assistant | null) ?? null;
}

export async function getBotById(admin: SupabaseClient, assistantId: string) {
  const { data, error } = await admin
    .from("assistants")
    .select(ASSISTANT_COLUMNS)
    .eq("id", assistantId)
    .maybeSingle();
  if (error) throw error;
  return (data as Assistant | null) ?? null;
}

// ---------- widget config ----------

export interface WidgetConfigRow {
  title: string;
  accent_color: string;
  position: "left" | "right";
  welcome_message: string;
  input_placeholder: string;
  suggested_questions: string[];
  show_branding: boolean;
}

const CONFIG_COLUMNS =
  "title, accent_color, position, welcome_message, input_placeholder, suggested_questions, show_branding";

export async function getWidgetConfig(
  db: SupabaseClient,
  workspaceId: string,
  assistantId: string,
) {
  const { data, error } = await db
    .from("widget_configs")
    .select(CONFIG_COLUMNS)
    .eq("workspace_id", workspaceId)
    .eq("assistant_id", assistantId)
    .maybeSingle();
  if (error) throw error;
  return (data as WidgetConfigRow | null) ?? null;
}

export async function upsertWidgetConfig(
  admin: SupabaseClient,
  workspaceId: string,
  assistantId: string,
  patch: Partial<WidgetConfigRow>,
) {
  const { data, error } = await admin
    .from("widget_configs")
    .upsert(
      { assistant_id: assistantId, workspace_id: workspaceId, ...patch },
      { onConflict: "assistant_id" },
    )
    .select(CONFIG_COLUMNS)
    .single();
  if (error) throw error;
  return data as WidgetConfigRow;
}

// ---------- domains ----------

export interface DomainRow {
  id: string;
  domain: string;
  created_at: string;
}

export async function listDomains(
  db: SupabaseClient,
  workspaceId: string,
  assistantId: string,
) {
  const { data, error } = await db
    .from("allowed_domains")
    .select("id, domain, created_at")
    .eq("workspace_id", workspaceId)
    .eq("assistant_id", assistantId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []) as DomainRow[];
}

/** Domain names only, for origin checks on public requests. */
export async function listDomainNames(admin: SupabaseClient, assistantId: string) {
  const { data, error } = await admin
    .from("allowed_domains")
    .select("domain")
    .eq("assistant_id", assistantId);
  if (error) throw error;
  return (data ?? []).map((r) => r.domain as string);
}

export async function addDomain(
  admin: SupabaseClient,
  workspaceId: string,
  assistantId: string,
  domain: string,
): Promise<DomainRow | "duplicate"> {
  const { data, error } = await admin
    .from("allowed_domains")
    .insert({ workspace_id: workspaceId, assistant_id: assistantId, domain })
    .select("id, domain, created_at")
    .single();
  if (error) {
    if (error.code === "23505") return "duplicate";
    throw error;
  }
  return data as DomainRow;
}

export async function removeDomain(
  admin: SupabaseClient,
  workspaceId: string,
  assistantId: string,
  domainId: string,
) {
  const { data, error } = await admin
    .from("allowed_domains")
    .delete()
    .eq("workspace_id", workspaceId)
    .eq("assistant_id", assistantId)
    .eq("id", domainId)
    .select("id");
  if (error) throw error;
  return (data?.length ?? 0) > 0;
}

// ---------- widget conversations ----------

export interface WidgetConversation {
  id: string;
  workspace_id: string;
  assistant_id: string;
  visitor_id: string | null;
  channel: string;
}

export async function createWidgetConversation(
  admin: SupabaseClient,
  scope: { workspaceId: string; assistantId: string },
  visitorId: string,
) {
  const { data, error } = await admin
    .from("conversations")
    .insert({
      workspace_id: scope.workspaceId,
      assistant_id: scope.assistantId,
      channel: "widget",
      visitor_id: visitorId,
    })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

export async function getWidgetConversation(
  admin: SupabaseClient,
  conversationId: string,
) {
  const { data, error } = await admin
    .from("conversations")
    .select("id, workspace_id, assistant_id, visitor_id, channel")
    .eq("id", conversationId)
    .maybeSingle();
  if (error) throw error;
  return (data as WidgetConversation | null) ?? null;
}

/** Deletes visitor chats older than the cutoff (messages cascade). Returns how many were removed. */
export async function purgeWidgetConversations(admin: SupabaseClient, cutoffIso: string) {
  const { data, error } = await admin
    .from("conversations")
    .delete()
    .eq("channel", "widget")
    .lt("last_message_at", cutoffIso)
    .select("id");
  if (error) throw error;
  return data?.length ?? 0;
}

// ---------- rate limiting ----------

export interface RateLimitResult {
  allowed: boolean;
  hits: number;
  retryAfterSeconds: number;
}

export async function checkRateLimit(
  admin: SupabaseClient,
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<RateLimitResult> {
  const { data, error } = await admin.rpc("check_rate_limit", {
    p_key: key,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });
  if (error) throw error;
  const row = (Array.isArray(data) ? data[0] : data) as {
    allowed: boolean;
    hits: number;
    retry_after_seconds: number;
  };
  return {
    allowed: row.allowed,
    hits: row.hits,
    retryAfterSeconds: row.retry_after_seconds,
  };
}

/** How many hits the CURRENT window of a key has (read-only; used for "messages today"). */
export async function currentWindowHits(
  admin: SupabaseClient,
  key: string,
  windowSeconds: number,
  nowMs = Date.now(),
) {
  const start = new Date(Math.floor(nowMs / 1000 / windowSeconds) * windowSeconds * 1000);
  const { data, error } = await admin
    .from("rate_limits")
    .select("count")
    .eq("key", key)
    .eq("window_start", start.toISOString())
    .maybeSingle();
  if (error) throw error;
  return (data?.count as number | undefined) ?? 0;
}

export async function purgeRateLimits(admin: SupabaseClient) {
  const { data, error } = await admin.rpc("purge_rate_limits");
  if (error) throw error;
  return (data as number) ?? 0;
}
