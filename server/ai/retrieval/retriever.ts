import "server-only";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";
import { getEmbeddingProvider, type EmbeddingProvider } from "@/server/ai/embeddings";
import { matchChunks, type MatchRow } from "@/server/repositories/retrieval";
import type { RetrievedChunk, Retriever, SearchParams } from "./types";

type MatchFn = (args: {
  workspaceId: string;
  assistantId: string;
  embedding: number[];
  limit: number;
}) => Promise<MatchRow[]>;

/**
 * Embeds the question and searches ONE assistant's live chunks. Scope is enforced
 * twice: by the database function, and again here by dropping any row whose
 * workspace or assistant does not match the request.
 */
export class VectorRetriever implements Retriever {
  constructor(
    private readonly embeddings: () => EmbeddingProvider = getEmbeddingProvider,
    private readonly match: MatchFn = (a) => matchChunks(createAdminClient(), a),
  ) {}

  async search({
    workspaceId,
    assistantId,
    query,
    limit,
  }: SearchParams): Promise<RetrievedChunk[]> {
    const embedding = await this.embeddings().embedQuery(query);
    const rows = await this.match({ workspaceId, assistantId, embedding, limit });

    const inScope = rows.filter(
      (r) => r.workspace_id === workspaceId && r.assistant_id === assistantId,
    );
    if (inScope.length !== rows.length) {
      // Should be impossible. If it ever happens we drop the rows and make noise.
      logger.error("retrieval_scope_violation", {
        workspaceId,
        assistantId,
        dropped: rows.length - inScope.length,
      });
    }

    return inScope
      .map((r) => ({
        chunkId: r.chunk_id,
        sourceId: r.source_id,
        sourceTitle: r.source_title,
        sourceType: r.source_type,
        sourceUrl: r.source_url,
        content: r.content,
        similarity: r.similarity,
      }))
      .sort((a, b) => b.similarity - a.similarity);
  }
}
