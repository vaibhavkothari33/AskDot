import "server-only";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { PLAN_IDS, type PlanId } from "@/lib/plans";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  adminTotals,
  adminWorkspaces,
  upsertSubscription,
  workspaceExists,
} from "@/server/repositories/admin";

export const ADMIN_PAGE_SIZE = 25;

const monthStart = (now: Date) =>
  new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

/** Callers MUST have passed requireAdmin(). This service does not check who is asking. */
export async function getAdminOverview(page: number, now: Date = new Date()) {
  const admin = createAdminClient();
  const start = monthStart(now);
  const [totals, list] = await Promise.all([
    adminTotals(admin, start),
    adminWorkspaces(admin, start, ADMIN_PAGE_SIZE, (page - 1) * ADMIN_PAGE_SIZE),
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
