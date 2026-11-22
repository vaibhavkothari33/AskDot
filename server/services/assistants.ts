import "server-only";
import { AppError } from "@/lib/errors";
import type { WorkspaceContext } from "@/lib/auth/session";
import {
  getAssistant,
  insertAssistant,
  listAssistants,
  patchAssistant,
  removeAssistant,
} from "@/server/repositories/assistants";
import type {
  CreateAssistantInput,
  UpdateAssistantInput,
} from "@/lib/validation/assistants";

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

export function createAssistantForWorkspace(ctx: Ctx, input: CreateAssistantInput) {
  return insertAssistant(ctx.db, ctx.workspace.id, input);
}

export async function updateAssistantForWorkspace(
  ctx: Ctx,
  id: string,
  patch: UpdateAssistantInput,
) {
  const a = await patchAssistant(ctx.db, ctx.workspace.id, id, patch);
  if (!a) throw new AppError("not_found", "Assistant not found.");
  return a;
}

export async function deleteAssistantForWorkspace(ctx: Ctx, id: string) {
  const ok = await removeAssistant(ctx.db, ctx.workspace.id, id);
  if (!ok) throw new AppError("not_found", "Assistant not found.");
}
