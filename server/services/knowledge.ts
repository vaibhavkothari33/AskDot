import "server-only";
import { randomUUID } from "node:crypto";
import { after } from "next/server";
import { AppError } from "@/lib/errors";
import { LIMITS } from "@/lib/limits";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";
import type { WorkspaceContext } from "@/lib/auth/session";
import type { CreateSourceInput } from "@/lib/validation/knowledge";
import { INGEST_REQUESTED, inngest } from "@/jobs/client";
import {
  countSources,
  deleteSourceRow,
  findWebsiteSourceByUrl,
  getSource,
  insertSource,
  listSources,
  sourceStatusCounts,
  updateSource,
} from "@/server/repositories/knowledge";
import { FileValidationError, validateUpload } from "@/server/security/file-validation";
import { BlockedUrlError, parsePublicUrl } from "@/server/security/url-guard";
import { checkRateLimit } from "@/server/repositories/widget";
import { getAssistantOrThrow } from "@/server/services/assistants";
import { getPlanFor, limitReached } from "@/server/services/plans";
import type { KnowledgeSource } from "@/types/knowledge";

type Ctx = Pick<WorkspaceContext, "db" | "workspace" | "user">;

const QUEUE_FAILED = "We couldn't start processing. Press Retry to try again.";

/** Confirms the assistant belongs to the caller's workspace before anything else happens. */
async function requireAssistant(ctx: Ctx, assistantId: string) {
  await getAssistantOrThrow(ctx, assistantId);
}

/**
 * Every new source or retry costs a crawl or an embedding run, so adding and retrying is limited
 * per workspace per hour. Counted in Postgres, so it holds across server instances.
 */
async function throttleIngestion(ctx: Ctx) {
  const r = await checkRateLimit(
    createAdminClient(),
    `sources:${ctx.workspace.id}`,
    LIMITS.sourcesPerHour.limit,
    LIMITS.sourcesPerHour.windowSeconds,
  );
  if (!r.allowed) {
    throw new AppError(
      "rate_limited",
      "You have added a lot of sources in a short time. Please wait a while and try again.",
      { retryAfterSeconds: r.retryAfterSeconds },
    );
  }
}

async function requireQuota(ctx: Ctx, assistantId: string) {
  const [n, plan] = await Promise.all([
    countSources(ctx.db, ctx.workspace.id, assistantId),
    getPlanFor(ctx.db, ctx.workspace.id),
  ]);
  const max = plan.sourcesPerAssistant;
  if (n >= max) throw limitReached("sources per assistant", max, plan.name);
  await throttleIngestion(ctx);
}

/** Queues background processing. If the queue is unreachable the source is marked failed, retryable. */
async function enqueueIngest(source: KnowledgeSource): Promise<KnowledgeSource> {
  try {
    await inngest.send({
      name: INGEST_REQUESTED,
      // unique per request: re-processing after a Retry is a new run
      id: `ingest-${source.id}-${randomUUID()}`,
      data: {
        sourceId: source.id,
        workspaceId: source.workspace_id,
        assistantId: source.assistant_id,
      },
    });
    return source;
  } catch (err) {
    logger.error("ingest_enqueue_failed", {
      sourceId: source.id,
      message: err instanceof Error ? err.message : "unknown",
    });
    await updateSource(createAdminClient(), source.workspace_id, source.id, {
      status: "failed",
      error_message: QUEUE_FAILED,
    });
    return { ...source, status: "failed", error_message: QUEUE_FAILED };
  }
}

/**
 * Answers the browser as soon as the source is saved; the job is queued right after the response.
 * A failure there marks the source failed, which the Sources list shows with a Retry button.
 */
function enqueueAfterResponse(source: KnowledgeSource): KnowledgeSource {
  after(() => enqueueIngest(source));
  return source;
}

export async function listKnowledge(
  ctx: Ctx,
  assistantId: string,
  page: { page: number; limit: number },
) {
  await requireAssistant(ctx, assistantId);
  const { items, total } = await listSources(ctx.db, ctx.workspace.id, assistantId, page);
  return { items, total, page: page.page, limit: page.limit };
}

export async function createSource(
  ctx: Ctx,
  assistantId: string,
  input: CreateSourceInput,
) {
  await requireAssistant(ctx, assistantId);
  await requireQuota(ctx, assistantId);
  const admin = createAdminClient();

  if (input.type === "website") {
    let url: URL;
    try {
      url = parsePublicUrl(input.url);
    } catch (err) {
      if (err instanceof BlockedUrlError) throw new AppError("bad_request", err.message);
      throw err;
    }
    const normalized = url.toString();
    if (await findWebsiteSourceByUrl(ctx.db, ctx.workspace.id, assistantId, normalized)) {
      throw new AppError("conflict", "That website has already been added.");
    }
    const source = await insertSource(admin, {
      workspaceId: ctx.workspace.id,
      assistantId,
      type: "website",
      title: url.hostname + (url.pathname !== "/" ? url.pathname : ""),
      url: normalized,
      createdBy: ctx.user.id,
    });
    return enqueueAfterResponse(source);
  }

  const source = await insertSource(admin, {
    workspaceId: ctx.workspace.id,
    assistantId,
    type: "faq",
    title: input.question,
    rawText: input.answer,
    createdBy: ctx.user.id,
  });
  return enqueueAfterResponse(source);
}

export async function createFileSource(ctx: Ctx, assistantId: string, file: File) {
  await requireAssistant(ctx, assistantId);
  await requireQuota(ctx, assistantId);

  let validated;
  try {
    const head = new Uint8Array(await file.slice(0, 8192).arrayBuffer());
    validated = validateUpload({
      fileName: file.name,
      mimeType: file.type,
      size: file.size,
      head,
    });
  } catch (err) {
    if (err instanceof FileValidationError)
      throw new AppError("bad_request", err.message);
    throw err;
  }

  const admin = createAdminClient();
  // random key: the customer's filename is display-only and never part of a path
  const storagePath = `${ctx.workspace.id}/${assistantId}/${randomUUID()}.${validated.kind}`;
  const { error: uploadError } = await admin.storage
    .from("knowledge-files")
    .upload(storagePath, new Uint8Array(await file.arrayBuffer()), {
      contentType: validated.mime,
      upsert: false,
    });
  if (uploadError) {
    logger.error("upload_failed", { message: uploadError.message });
    throw new AppError("internal", "We couldn't store that file. Please try again.");
  }

  try {
    const source = await insertSource(admin, {
      workspaceId: ctx.workspace.id,
      assistantId,
      type: "file",
      title: validated.displayName,
      storagePath,
      fileName: validated.displayName,
      fileSize: file.size,
      mimeType: validated.mime,
      createdBy: ctx.user.id,
    });
    return enqueueAfterResponse(source);
  } catch (err) {
    await admin.storage.from("knowledge-files").remove([storagePath]); // no orphaned upload
    throw err;
  }
}

export async function retrySource(ctx: Ctx, sourceId: string) {
  const source = await getSource(ctx.db, ctx.workspace.id, sourceId);
  if (!source) throw new AppError("not_found", "Source not found.");
  if (source.status === "pending" || source.status === "processing") {
    throw new AppError("conflict", "This source is already being processed.");
  }
  await throttleIngestion(ctx);
  await updateSource(createAdminClient(), ctx.workspace.id, sourceId, {
    status: "pending",
    error_message: null,
  });
  return enqueueAfterResponse({ ...source, status: "pending", error_message: null });
}

export async function deleteSource(ctx: Ctx, sourceId: string) {
  const source = await getSource(ctx.db, ctx.workspace.id, sourceId);
  if (!source) throw new AppError("not_found", "Source not found.");
  const admin = createAdminClient();
  const result = await deleteSourceRow(admin, ctx.workspace.id, sourceId); // chunks cascade
  if (!result.deleted) throw new AppError("not_found", "Source not found.");
  if (result.storagePath) {
    const { error } = await admin.storage
      .from("knowledge-files")
      .remove([result.storagePath]);
    if (error)
      logger.warn("storage_cleanup_failed", { sourceId, message: error.message });
  }
}

export async function knowledgeSummary(ctx: Ctx, assistantId: string) {
  return sourceStatusCounts(ctx.db, ctx.workspace.id, assistantId);
}
