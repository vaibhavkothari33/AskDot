export type SourceType = "website" | "file" | "faq";
export type SourceStatus = "pending" | "processing" | "completed" | "failed" | "paused";

/** Browser-safe view of a source: no raw text, no storage paths. */
export interface KnowledgeSource {
  id: string;
  workspace_id: string;
  assistant_id: string;
  type: SourceType;
  title: string;
  url: string | null;
  file_name: string | null;
  file_size: number | null;
  status: SourceStatus;
  error_message: string | null;
  pages_total: number;
  pages_processed: number;
  last_synced_at: string | null;
  created_at: string;
  updated_at: string;
}

/** Server-only fields used by background jobs. */
export interface KnowledgeSourceForJob extends KnowledgeSource {
  raw_text: string | null;
  storage_path: string | null;
  mime_type: string | null;
}
