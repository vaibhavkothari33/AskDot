import "server-only";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { PLAN_IDS, type PlanId } from "@/lib/plans";
import { createAdminClient } from "@/lib/supabase/admin";
import { deleteBan, insertBan, isMember } from "@/server/repositories/moderation";
import {
  adminAccounts,
  adminTotals,
  upsertSubscription,
  workspaceExists,
} from "@/server/repositories/admin";

export const ADMIN_PAGE_SIZE = 25;

const monthStart = (now: Date) =>
  new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

/** Callers MUST have passed requireAdmin(). This service does not check who is asking. */
export async function getAdminOverview(
  page: number,
  search: string | null = null,
  now: Date = new Date(),
) {
  const admin = createAdminClient();
  const start = monthStart(now);
  const [totals, list] = await Promise.all([
    adminTotals(admin, start),
    adminAccounts(admin, {
      monthStart: start,
      dayStart: new Date(now.getTime() - 24 * 60 * 60 * 1000),
      limit: ADMIN_PAGE_SIZE,
      offset: (page - 1) * ADMIN_PAGE_SIZE,
      search,
    }),
  ]);
  return { totals, ...list, page, pageSize: ADMIN_PAGE_SIZE, monthStart: start };
}

export function isPlanId(value: string): value is PlanId {
  return (PLAN_IDS as string[]).includes(value);
}

/** Callers MUST have passed requireAdmin(). `adminUserId` is only used for the audit log. */
export async function setWorkspacePlan(
  adminUserId: string,
  workspaceId: string,
  plan: string,
) {
  if (!isPlanId(plan)) throw new AppError("bad_request", "Unknown plan.");
  const admin = createAdminClient();
  if (!(await workspaceExists(admin, workspaceId))) {
    throw new AppError("not_found", "Workspace not found.");
  }
  await upsertSubscription(admin, workspaceId, plan);
  // audit trail: who changed which workspace to which plan (ids only, no personal data)
  logger.info("admin_plan_changed", { adminUserId, workspaceId, plan });
}

/**
 * Takes an account offline: its dashboard, API and every widget stop working. Reversible, and
 * nothing is deleted. Callers MUST have passed requireAdmin().
 */
export async function suspendWorkspace(
  adminUserId: string,
  workspaceId: string,
  reason: string,
) {
  const text = reason.trim();
  if (text.length < 3 || text.length > 500) {
    throw new AppError("bad_request", "Give a reason of 3 to 500 characters.");
  }
  const admin = createAdminClient();
  if (!(await workspaceExists(admin, workspaceId))) {
    throw new AppError("not_found", "Workspace not found.");
  }
  if (await isMember(admin, workspaceId, adminUserId)) {
    throw new AppError("bad_request", "You can't suspend your own account.");
  }
  await insertBan(admin, { workspaceId, reason: text, bannedBy: adminUserId });
  // the reason is free text an admin typed, so it stays out of the logs
  logger.info("admin_workspace_suspended", { adminUserId, workspaceId });
}

export async function reinstateWorkspace(adminUserId: string, workspaceId: string) {
  await deleteBan(createAdminClient(), workspaceId);
  logger.info("admin_workspace_reinstated", { adminUserId, workspaceId });
}
