import "server-only";
import { AppError } from "@/lib/errors";
import type { WorkspaceContext } from "@/lib/auth/session";
import {
  countConversations,
  getConversationWithMessages,
  listConversations,
} from "@/server/repositories/chat";

type Ctx = Pick<WorkspaceContext, "db" | "workspace">;

/** Reads use the user-scoped client, so Row Level Security applies as well as the workspace filter. */
export async function listConversationsForWorkspace(
  ctx: Ctx,
  opts: { assistantId?: string; page: number; limit: number },
) {
  const { items, total } = await listConversations(ctx.db, ctx.workspace.id, opts);
  return { items, total, page: opts.page, limit: opts.limit };
}

export async function getConversationOrThrow(ctx: Ctx, conversationId: string) {
  const result = await getConversationWithMessages(
    ctx.db,
    ctx.workspace.id,
    conversationId,
  );
  if (!result) throw new AppError("not_found", "Conversation not found.");
  return result;
}

export function conversationCount(ctx: Ctx, assistantId: string) {
  return countConversations(ctx.db, ctx.workspace.id, assistantId);
}
