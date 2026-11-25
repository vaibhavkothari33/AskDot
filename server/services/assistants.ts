import "server-only";
import { AppError } from "@/lib/errors";
import type { WorkspaceContext } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { logger } from "@/lib/logger";
import { listAssistantStoragePaths } from "@/server/repositories/knowledge";
import {
  assertCanCreateAssistant,
  assistantLimitFor,
  assistantLimitReached,
} from "@/server/services/plans";
import {
  getAssistant,
  insertAssistant,
  listAssistantIdsByAge,
  listAssistants,
  patchAssistant,
  removeAssistant,
} from "@/server/repositories/assistants";
import type {
  CreateAssistantInput,
  UpdateAssistantInput,
} from "@/lib/validation/assistants";

/**
 * Reads use the signed-in user's client (Row Level Security applies). Writes use the server's
 * client AFTER the workspace has been derived from the caller's own membership: browsers
 * cannot write assistants directly (migration 0009), so plan limits cannot be skipped.
 */
type Ctx = Pick<WorkspaceContext, "db" | "workspace">;

export async function listAssistantsForWorkspace(
  ctx: Ctx,
  page: { page: number; limit: number },
) {
  const { items, total } = await listAssistants(ctx.db, ctx.workspace.id, page);
  return { items, total, page: page.page, limit: page.limit };
}

export async function getAssistantOrThrow(ctx: Ctx, id: string) {
  const a = await getAssistant(ctx.db, ctx.workspace.id, id);
  if (!a) throw new AppError("not_found", "Assistant not found.");
  return a;
}

export async function createAssistantForWorkspace(
  ctx: Ctx & Pick<WorkspaceContext, "user">,
  input: CreateAssistantInput,
) {
  const limit = await assertCanCreateAssistant(ctx); // plan limit
  const admin = createAdminClient();
  const created = await insertAssistant(admin, ctx.workspace.id, input);

  // Requests sent at the same moment can all pass the check above. Look again now that the row
  // exists, and withdraw it if it landed beyond the limit.
  if (Number.isFinite(limit)) {
    const ids = await listAssistantIdsByAge(admin, ctx.workspace.id);
    if (ids.indexOf(created.id) >= limit) {
      await removeAssistant(admin, ctx.workspace.id, created.id);
      throw assistantLimitReached(limit, (await assistantLimitFor(ctx)).plan.name);
    }
  }
  return created;
}

export async function updateAssistantForWorkspace(
  ctx: Ctx,
  id: string,
  patch: UpdateAssistantInput,
) {
  const a = await patchAssistant(createAdminClient(), ctx.workspace.id, id, patch);
  if (!a) throw new AppError("not_found", "Assistant not found.");
  return a;
}

export async function deleteAssistantForWorkspace(ctx: Ctx, id: string) {
  const admin = createAdminClient();
  // read the file paths first: the rows that hold them go away with the assistant
  const paths = await listAssistantStoragePaths(admin, ctx.workspace.id, id);
  const ok = await removeAssistant(admin, ctx.workspace.id, id);
  if (!ok) throw new AppError("not_found", "Assistant not found.");
  if (paths.length > 0) {
    const { error } = await admin.storage.from("knowledge-files").remove(paths);
    if (error) {
      logger.warn("storage_cleanup_failed", { assistantId: id, message: error.message });
    }
  }
}
