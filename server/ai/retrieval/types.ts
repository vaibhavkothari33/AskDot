import type { SourceType } from "@/types/knowledge";

export interface RetrievedChunk {
  chunkId: string;
  sourceId: string;
  sourceTitle: string;
  sourceType: SourceType;
  sourceUrl: string | null;
  content: string;
  /** Cosine similarity, 0 to 1 (higher is closer). */
  similarity: number;
}

export interface SearchParams {
  workspaceId: string;
  assistantId: string;
  query: string;
  limit: number;
}

export interface Retriever {
  /** Returns chunks of THIS assistant's live knowledge only, best first. */
  search(params: SearchParams): Promise<RetrievedChunk[]>;
}
