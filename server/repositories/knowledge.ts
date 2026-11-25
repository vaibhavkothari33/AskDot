import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  KnowledgeSource,
  KnowledgeSourceForJob,
  SourceStatus,
  SourceType,
} from "@/types/knowledge";

// Reads use the user-scoped client (RLS applies). Writes use the admin client and
// are always scoped by workspace_id (and assistant_id where relevant).

const SOURCE_COLUMNS =
  "id, workspace_id, assistant_id, type, title, url, file_name, file_size, status, error_message, pages_total, pages_processed, last_synced_at, created_at, updated_at";
const JOB_SOURCE_COLUMNS = `${SOURCE_COLUMNS}, raw_text, storage_path, mime_type`;

export async function listSources(
  db: SupabaseClient,
  workspaceId: string,
  assistantId: string,
  { page, limit }: { page: number; limit: number },
) {
  const from = (page - 1) * limit;
  const { data, error, count } = await db
    .from("knowledge_sources")
    .select(SOURCE_COLUMNS, { count: "exact" })
    .eq("workspace_id", workspaceId)
    .eq("assistant_id", assistantId)
    .order("created_at", { ascending: false })
    .range(from, from + limit - 1);
  if (error) throw error;
  return { items: (data ?? []) as KnowledgeSource[], total: count ?? 0 };
}

export async function getSource(
  db: SupabaseClient,
  workspaceId: string,
  sourceId: string,
) {
  const { data, error } = await db
    .from("knowledge_sources")
    .select(SOURCE_COLUMNS)
    .eq("workspace_id", workspaceId)
    .eq("id", sourceId)
    .maybeSingle();
  if (error) throw error;
  return (data as KnowledgeSource | null) ?? null;
}

export async function countSources(
  db: SupabaseClient,
  workspaceId: string,
  assistantId: string,
) {
  const { count, error } = await db
    .from("knowledge_sources")
    .select("id", { count: "exact", head: true })
    .eq("workspace_id", workspaceId)
    .eq("assistant_id", assistantId);
  if (error) throw error;
  return count ?? 0;
}

export async function findWebsiteSourceByUrl(
  db: SupabaseClient,
  workspaceId: string,
  assistantId: string,
  url: string,
) {
  const { data, error } = await db
    .from("knowledge_sources")
    .select("id")
    .eq("workspace_id", workspaceId)
    .eq("assistant_id", assistantId)
    .eq("type", "website")
    .eq("url", url)
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data?.id as string | undefined;
}

export interface NewSource {
  workspaceId: string;
  assistantId: string;
  type: SourceType;
  title: string;
  url?: string;
  rawText?: string;
  storagePath?: string;
  fileName?: string;
  fileSize?: number;
  mimeType?: string;
  createdBy: string;
}

export async function insertSource(admin: SupabaseClient, s: NewSource) {
  const { data, error } = await admin
    .from("knowledge_sources")
    .insert({
      workspace_id: s.workspaceId,
      assistant_id: s.assistantId,
      type: s.type,
      title: s.title,
      url: s.url ?? null,
      raw_text: s.rawText ?? null,
      storage_path: s.storagePath ?? null,
      file_name: s.fileName ?? null,
      file_size: s.fileSize ?? null,
      mime_type: s.mimeType ?? null,
      created_by: s.createdBy,
    })
    .select(SOURCE_COLUMNS)
    .single();
  if (error) throw error;
  return data as KnowledgeSource;
}

export interface SourcePatch {
  title?: string;
  status?: SourceStatus;
  error_message?: string | null;
  pages_total?: number;
  pages_processed?: number;
  last_synced_at?: string | null;
}

export async function updateSource(
  admin: SupabaseClient,
  workspaceId: string,
  sourceId: string,
  patch: SourcePatch,
) {
  const { error } = await admin
    .from("knowledge_sources")
    .update(patch)
    .eq("workspace_id", workspaceId)
    .eq("id", sourceId);
  if (error) throw error;
}

/** Deletes the source (documents, chunks and jobs cascade). Returns its storage path, if any. */
export async function deleteSourceRow(
  admin: SupabaseClient,
  workspaceId: string,
  sourceId: string,
) {
  const { data, error } = await admin
    .from("knowledge_sources")
    .delete()
    .eq("workspace_id", workspaceId)
    .eq("id", sourceId)
    .select("storage_path");
  if (error) throw error;
  if (!data || data.length === 0) return { deleted: false as const };
  return {
    deleted: true as const,
    storagePath: (data[0].storage_path as string | null) ?? null,
  };
}

export async function getSourceForJob(
  admin: SupabaseClient,
  workspaceId: string,
  assistantId: string,
  sourceId: string,
) {
  const { data, error } = await admin
    .from("knowledge_sources")
    .select(JOB_SOURCE_COLUMNS)
    .eq("workspace_id", workspaceId)
    .eq("assistant_id", assistantId)
    .eq("id", sourceId)
    .maybeSingle();
  if (error) throw error;
  return (data as KnowledgeSourceForJob | null) ?? null;
}

/** Counts of an assistant's sources by state (at most MAX sources per assistant, so a single read). */
export async function sourceStatusCounts(
  db: SupabaseClient,
  workspaceId: string,
  assistantId: string,
) {
  const { data, error } = await db
    .from("knowledge_sources")
    .select("status")
    .eq("workspace_id", workspaceId)
    .eq("assistant_id", assistantId)
    .limit(200);
  if (error) throw error;
  const rows = (data ?? []) as { status: SourceStatus }[];
  return {
    total: rows.length,
    completed: rows.filter((r) => r.status === "completed").length,
    active: rows.filter((r) => r.status === "pending" || r.status === "processing")
      .length,
  };
}

/** Storage paths of every uploaded file belonging to one assistant. */
export async function listAssistantStoragePaths(
  admin: SupabaseClient,
  workspaceId: string,
  assistantId: string,
): Promise<string[]> {
  const { data, error } = await admin
    .from("knowledge_sources")
    .select("storage_path")
    .eq("workspace_id", workspaceId)
    .eq("assistant_id", assistantId)
    .not("storage_path", "is", null);
  if (error) throw error;
  return (data ?? []).map((r) => r.storage_path as string);
}
