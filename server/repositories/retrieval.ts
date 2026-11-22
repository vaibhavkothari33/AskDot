import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export interface MatchRow {
  chunk_id: string;
  workspace_id: string;
  assistant_id: string;
  source_id: string;
  source_title: string;
  source_type: "website" | "file" | "faq";
  source_url: string | null;
  content: string;
  similarity: number;
}

/** Calls the assistant-scoped vector search. Service role only (the function is not callable by users). */
export async function matchChunks(
  admin: SupabaseClient,
  args: { workspaceId: string; assistantId: string; embedding: number[]; limit: number },
): Promise<MatchRow[]> {
  const { data, error } = await admin.rpc("match_chunks", {
    p_workspace_id: args.workspaceId,
    p_assistant_id: args.assistantId,
    // pgvector text format: "[0.1,0.2,...]"
    p_embedding: `[${args.embedding.join(",")}]`,
    p_limit: args.limit,
  });
  if (error) throw error;
  return (data ?? []) as MatchRow[];
}
