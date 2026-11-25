import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { WorkspaceContext } from "@/lib/auth/session";
import { isAdminAccount } from "@/lib/auth/is-admin";
import { AppError } from "@/lib/errors";
import {
  assistantLimit,
  billingPeriod,
  effectivePlan,
  usageLevel,
  type BillingPeriod,
  type Plan,
  type UsageLevel,
} from "@/lib/plans";
import {
  countAssistants,
  countCountedAnswers,
  getSubscription,
} from "@/server/repositories/subscriptions";

export interface WorkspacePlanState {
  plan: Plan;
  period: BillingPeriod;
  messages: { used: number; limit: number; level: UsageLevel };
}

/** Plan, billing period and this period's message usage. `db` may be the user client or the admin client. */
export async function getPlanState(
  db: SupabaseClient,
  workspaceId: string,
  now: Date = new Date(),
): Promise<WorkspacePlanState> {
  const sub = await getSubscription(db, workspaceId);
  const plan = effectivePlan(sub, now);
  const period = billingPeriod(sub, now);
  const used = await countCountedAnswers(db, workspaceId, period.start, period.end);
  return {
    plan,
    period,
    messages: {
      used,
      limit: plan.monthlyMessages,
      level: usageLevel(used, plan.monthlyMessages),
    },
  };
}

export async function getPlanFor(
  db: SupabaseClient,
  workspaceId: string,
  now: Date = new Date(),
): Promise<Plan> {
  return effectivePlan(await getSubscription(db, workspaceId), now);
}

/** Resource limits show an upgrade hint, not a bare error. */
export function limitReached(what: string, limit: number, planName: string): AppError {
  return new AppError(
    "conflict",
    `Your ${planName} plan allows ${limit} ${what}. Remove one, or upgrade to add more.`,
  );
}

/** This user's assistant limit in this workspace: the plan, capped, unless they are an admin. */
export async function assistantLimitFor(
  ctx: Pick<WorkspaceContext, "db" | "workspace" | "user">,
) {
  const plan = await getPlanFor(ctx.db, ctx.workspace.id);
  return { plan, limit: assistantLimit(plan, isAdminAccount(ctx.user)) };
}

export async function assertCanCreateAssistant(
  ctx: Pick<WorkspaceContext, "db" | "workspace" | "user">,
): Promise<number> {
  const [{ plan, limit }, count] = await Promise.all([
    assistantLimitFor(ctx),
    countAssistants(ctx.db, ctx.workspace.id),
  ]);
  if (count >= limit) throw assistantLimitReached(limit, plan.name);
  return limit;
}

export function assistantLimitReached(limit: number, planName: string): AppError {
  return limitReached(limit === 1 ? "assistant" : "assistants", limit, planName);
}
