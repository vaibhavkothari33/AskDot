import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

// Used only by background jobs (admin client). Everything is scoped by workspace and assistant.

interface Scope {
  workspaceId: string;
  assistantId: string;
  sourceId: string;
}

export async function createJob(admin: SupabaseClient, s: Scope) {
  const { data, error } = await admin
    .from("ingestion_jobs")
    .insert({
      workspace_id: s.workspaceId,
      assistant_id: s.assistantId,
      source_id: s.sourceId,
      status: "running",
      attempts: 1,
      started_at: new Date().toISOString(),
    })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

export async function updateJob(
  admin: SupabaseClient,
  workspaceId: string,
  jobId: string,
  patch: {
    status?: "running" | "completed" | "failed";
    progress?: number;
    tokens_used?: number;
    error_message?: string | null;
    finished_at?: string;
  },
) {
  const { error } = await admin
    .from("ingestion_jobs")
    .update(patch)
    .eq("workspace_id", workspaceId)
    .eq("id", jobId);
  if (error) throw error;
}

/** Adds to the job's token counter without a read-modify-write race in application code. */
export async function addJobTokens(
  admin: SupabaseClient,
  workspaceId: string,
  jobId: string,
  progress: number,
  tokens: number,
) {
  const { data, error } = await admin
    .from("ingestion_jobs")
    .select("tokens_used")
    .eq("workspace_id", workspaceId)
    .eq("id", jobId)
    .single();
  if (error) throw error;
  await updateJob(admin, workspaceId, jobId, {
    progress,
    tokens_used: ((data.tokens_used as number) ?? 0) + tokens,
  });
}

export async function getActiveDocumentHash(admin: SupabaseClient, s: Scope) {
  const { data, error } = await admin
    .from("documents")
    .select("content_hash")
    .eq("workspace_id", s.workspaceId)
    .eq("assistant_id", s.assistantId)
    .eq("source_id", s.sourceId)
    .eq("is_active", true)
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return (data?.content_hash as string | undefined) ?? null;
}

/** Removes leftovers from a previous failed attempt (inactive documents and their chunks). */
export async function deleteInactiveDocuments(admin: SupabaseClient, s: Scope) {
  const { error } = await admin
    .from("documents")
    .delete()
    .eq("workspace_id", s.workspaceId)
    .eq("assistant_id", s.assistantId)
    .eq("source_id", s.sourceId)
    .eq("is_active", false);
  if (error) throw error;
}

export async function insertDocument(
  admin: SupabaseClient,
  s: Scope,
  doc: {
    url: string | null;
    title: string | null;
    contentHash: string;
    charCount: number;
  },
) {
  const { data, error } = await admin
    .from("documents")
    .insert({
      workspace_id: s.workspaceId,
      assistant_id: s.assistantId,
      source_id: s.sourceId,
      url: doc.url,
      title: doc.title,
      content_hash: doc.contentHash,
      char_count: doc.charCount,
      is_active: false,
    })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

export async function insertChunks(
  admin: SupabaseClient,
  s: Scope,
  documentId: string,
  sourceUrl: string | null,
  chunks: { index: number; content: string; tokenCount: number }[],
) {
  // inserted inactive and without embeddings; they go live only via activate_document
  const BATCH = 200;
  for (let i = 0; i < chunks.length; i += BATCH) {
    const rows = chunks.slice(i, i + BATCH).map((c) => ({
      workspace_id: s.workspaceId,
      assistant_id: s.assistantId,
      source_id: s.sourceId,
      document_id: documentId,
      chunk_index: c.index,
      content: c.content,
      token_count: c.tokenCount,
      source_url: sourceUrl,
      is_active: false,
    }));
    const { error } = await admin.from("knowledge_chunks").insert(rows);
    if (error) throw error;
  }
}

export async function listChunksNeedingEmbedding(
  admin: SupabaseClient,
  s: Scope,
  documentId: string,
  limit: number,
) {
  const { data, error } = await admin
    .from("knowledge_chunks")
    .select("id, content")
    .eq("workspace_id", s.workspaceId)
    .eq("assistant_id", s.assistantId)
    .eq("document_id", documentId)
    .is("embedding", null)
    .order("chunk_index", { ascending: true })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as { id: string; content: string }[];
}

export async function setChunkEmbeddings(
  admin: SupabaseClient,
  documentId: string,
  model: string,
  dimensions: number,
  items: { id: string; embedding: number[] }[],
) {
  const { error } = await admin.rpc("set_chunk_embeddings", {
    p_document_id: documentId,
    p_model: model,
    p_dim: dimensions,
    // pgvector text format: "[0.1,0.2,...]"
    p_items: items.map((i) => ({ id: i.id, embedding: `[${i.embedding.join(",")}]` })),
  });
  if (error) throw error;
}

export async function activateDocument(
  admin: SupabaseClient,
  sourceId: string,
  documentId: string,
) {
  const { error } = await admin.rpc("activate_document", {
    p_source_id: sourceId,
    p_document_id: documentId,
  });
  if (error) throw error;
}
