import type { Metadata } from "next";
import { Dot } from "@/components/brand/dot";
import { PageHeader } from "@/components/dashboard/page-header";
import { AllowanceBanner, PlanSummary } from "@/components/usage/plan-summary";
import { UsageOverviewView } from "@/components/usage/usage-overview";
import { isAdminAccount } from "@/lib/auth/is-admin";
import { requireWorkspaceContext } from "@/lib/auth/session";
import { assistantLimit } from "@/lib/plans";
import { countAssistants } from "@/server/repositories/subscriptions";
import { getPlanState } from "@/server/services/plans";
import { getUsageOverview } from "@/server/services/usage";

export const metadata: Metadata = { title: "Usage" };

export default async function UsagePage() {
  const ctx = await requireWorkspaceContext();
  const [usage, plan, assistants] = await Promise.all([
    getUsageOverview(ctx, 30),
    getPlanState(ctx.db, ctx.workspace.id),
    countAssistants(ctx.db, ctx.workspace.id),
  ]);

  return (
    <>
      <Dot className="mb-3 w-14" blink />
      <PageHeader
        title="Usage"
        description="Your plan, and answers, tokens and estimated AI cost over the last 30 days."
      />
      <AllowanceBanner state={plan} />
      <div className="mb-8">
        <PlanSummary
          state={plan}
          assistantsUsed={assistants}
          assistantsLimit={assistantLimit(plan.plan, isAdminAccount(ctx.user))}
        />
      </div>
      <UsageOverviewView usage={usage} />
    </>
  );
}
