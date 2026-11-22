import "server-only";
import { NonRetriableError } from "inngest";
import { z } from "zod";
import { LIMITS } from "@/lib/limits";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";
import { getEmbeddingProvider, EmbeddingError } from "@/server/ai/embeddings";
import { CrawlError } from "@/server/ingestion/crawler/safe-fetch";
import { addContextHeader, chunkText } from "@/server/ingestion/chunking/chunker";
import { hashText } from "@/server/ingestion/normalize";
import { ParseError } from "@/server/ingestion/parsers/documents";
import { extractSource, IngestionError } from "@/server/ingestion/pipeline";
import {
  activateDocument,
  addJobTokens,
  createJob,
  deleteInactiveDocuments,
  getActiveDocumentHash,
  insertChunks,
  insertDocument,
  listChunksNeedingEmbedding,
  setChunkEmbeddings,
  updateJob,
} from "@/server/repositories/ingestion";
import { getSourceForJob, updateSource } from "@/server/repositories/knowledge";
import { FileValidationError } from "@/server/security/file-validation";
import { BlockedUrlError } from "@/server/security/url-guard";
import { INGEST_REQUESTED, inngest } from "./client";

const eventSchema = z.object({
  sourceId: z.string().uuid(),
  workspaceId: z.string().uuid(),
  assistantId: z.string().uuid(),
});

const GENERIC = "Processing failed unexpectedly. Please try again.";
/** Error names whose messages are written for customers and safe to store. */
const SAFE_NAMES = new Set(["NonRetriableError", "IngestionError"]);

function retryableOf(err: unknown): boolean {
  if (
    err instanceof CrawlError ||
    err instanceof EmbeddingError ||
    err instanceof IngestionError
  ) {
    return err.retryable;
  }
  return false;
}

/** Converts any error into one whose message is safe to show and whose retry behaviour is explicit. */
function toJobError(err: unknown): Error {
  if (err instanceof NonRetriableError) return err;
  const known =
    err instanceof CrawlError ||
    err instanceof EmbeddingError ||
    err instanceof IngestionError ||
    err instanceof ParseError ||
    err instanceof FileValidationError ||
    err instanceof BlockedUrlError;
  if (known) {
    const message = (err as Error).message;
    if (retryableOf(err))
      return Object.assign(new Error(message), { name: "IngestionError" });
    return new NonRetriableError(message);
  }
  // unknown: keep details in server logs only
  logger.error("ingest_unexpected_error", {
    message: err instanceof Error ? err.message : "unknown",
  });
  return Object.assign(new Error(GENERIC), { name: "IngestionError" });
}

async function guard<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    throw toJobError(err);
  }
}

export const ingestSource = inngest.createFunction(
  {
    id: "ingest-source",
    triggers: [{ event: INGEST_REQUESTED }],
    // never process the same source twice at once; bound total parallelism
    concurrency: [{ limit: 1, key: "event.data.sourceId" }, { limit: 5 }],
    retries: 3,
    onFailure: async ({ event, error }) => {
      const parsed = eventSchema.safeParse(event.data.event?.data);
      if (!parsed.success) return;
      const { sourceId, workspaceId, assistantId } = parsed.data;
      const admin = createAdminClient();
      const message = SAFE_NAMES.has(error.name) ? error.message.slice(0, 480) : GENERIC;
      try {
        await updateSource(admin, workspaceId, sourceId, {
          status: "failed",
          error_message: message,
        });
        // drop half-built versions; an already-live version (re-sync) is kept
        await deleteInactiveDocuments(admin, { workspaceId, assistantId, sourceId });
        await admin
          .from("ingestion_jobs")
          .update({
            status: "failed",
            error_message: message,
            finished_at: new Date().toISOString(),
          })
          .eq("workspace_id", workspaceId)
          .eq("source_id", sourceId)
          .eq("status", "running");
      } catch (e) {
        logger.error("ingest_on_failure_cleanup_failed", {
          sourceId,
          message: e instanceof Error ? e.message : "unknown",
        });
      }
    },
  },
  async ({ event, step }) => {
    const parsed = eventSchema.safeParse(event.data);
    if (!parsed.success) throw new NonRetriableError("Invalid ingestion request.");
    const scope = parsed.data;

    // 1. mark processing and open a job record
    const { jobId } = await step.run("prepare", () =>
      guard(async () => {
        const admin = createAdminClient();
        const source = await getSourceForJob(
          admin,
          scope.workspaceId,
          scope.assistantId,
          scope.sourceId,
        );
        if (!source) throw new NonRetriableError("This source no longer exists.");
        const id = await createJob(admin, scope);
        await updateSource(admin, scope.workspaceId, scope.sourceId, {
          status: "processing",
          error_message: null,
          pages_processed: 0,
        });
        return { jobId: id };
      }),
    );

    // 2. read the source, clean it, split it, store the (not yet live) chunks
    const prepared = await step.run("extract-and-chunk", () =>
      guard(async () => {
        const admin = createAdminClient();
        const source = await getSourceForJob(
          admin,
          scope.workspaceId,
          scope.assistantId,
          scope.sourceId,
        );
        if (!source) throw new NonRetriableError("This source no longer exists.");

        await deleteInactiveDocuments(admin, scope);
        const extracted = await extractSource(admin, source);
        // The index version is part of the hash: after chunking or embedding rules change,
        // a re-sync rebuilds the index instead of being skipped as "unchanged".
        const contentHash = hashText(`index-v${LIMITS.index.version}\n${extracted.text}`);

        // unchanged content: keep the live version, skip the embedding cost
        const liveHash = await getActiveDocumentHash(admin, scope);
        if (liveHash === contentHash) {
          return { unchanged: true as const, documentId: null, chunkCount: 0 };
        }

        // Every chunk starts with its source title, so a chunk about "links and accounts"
        // still says which page or document it belongs to (written answers already do).
        const header = source.type === "faq" ? null : (extracted.title ?? source.title);
        const chunks = addContextHeader(chunkText(extracted.text), header);
        if (chunks.length === 0) throw new IngestionError("No readable text was found.");

        const documentId = await insertDocument(admin, scope, {
          url: extracted.url,
          title: extracted.title ?? source.title,
          contentHash,
          charCount: extracted.text.length,
        });
        await insertChunks(admin, scope, documentId, extracted.url, chunks);

        await updateSource(admin, scope.workspaceId, scope.sourceId, {
          pages_total: extracted.pages,
          ...(source.type === "website" && extracted.title
            ? { title: extracted.title }
            : {}),
        });
        return { unchanged: false as const, documentId, chunkCount: chunks.length };
      }),
    );

    if (prepared.unchanged || !prepared.documentId) {
      await step.run("finish-unchanged", () =>
        guard(async () => {
          const admin = createAdminClient();
          const now = new Date().toISOString();
          await updateSource(admin, scope.workspaceId, scope.sourceId, {
            status: "completed",
            error_message: null,
            last_synced_at: now,
          });
          await updateJob(admin, scope.workspaceId, jobId, {
            status: "completed",
            progress: 100,
            finished_at: now,
          });
        }),
      );
      return { unchanged: true };
    }

    // 3. embed in small batches: each batch is its own retryable, resumable step
    const documentId = prepared.documentId;
    const batches = Math.ceil(prepared.chunkCount / LIMITS.embedding.batchSize);
    for (let i = 0; i < batches; i++) {
      await step.run(`embed-${i}`, () =>
        guard(async () => {
          const admin = createAdminClient();
          const rows = await listChunksNeedingEmbedding(
            admin,
            scope,
            documentId,
            LIMITS.embedding.batchSize,
          );
          if (rows.length === 0) return { embedded: 0 };

          const provider = getEmbeddingProvider();
          const { embeddings, tokens } = await provider.embedDocuments(
            rows.map((r) => r.content),
          );
          await setChunkEmbeddings(
            admin,
            documentId,
            provider.model,
            provider.dimensions,
            rows.map((r, idx) => ({ id: r.id, embedding: embeddings[idx] })),
          );
          await addJobTokens(
            admin,
            scope.workspaceId,
            jobId,
            Math.min(95, Math.round(((i + 1) / batches) * 95)),
            tokens,
          );
          return { embedded: rows.length };
        }),
      );
    }

    // 4. swap the new version in atomically, then mark the source completed
    await step.run("activate", () =>
      guard(async () => {
        const admin = createAdminClient();
        await activateDocument(admin, scope.sourceId, documentId);
        const now = new Date().toISOString();
        await updateSource(admin, scope.workspaceId, scope.sourceId, {
          status: "completed",
          error_message: null,
          pages_processed: 1,
          last_synced_at: now,
        });
        await updateJob(admin, scope.workspaceId, jobId, {
          status: "completed",
          progress: 100,
          finished_at: now,
        });
      }),
    );

    return { unchanged: false, chunks: prepared.chunkCount };
  },
);
