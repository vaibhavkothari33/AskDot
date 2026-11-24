import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard/page-header";
import { UsageOverviewView } from "@/components/usage/usage-overview";
import { requireWorkspaceContext } from "@/lib/auth/session";
import { getUsageOverview } from "@/server/services/usage";

export const metadata: Metadata = { title: "Usage" };

export default async function UsagePage() {
  const ctx = await requireWorkspaceContext();
  const usage = await getUsageOverview(ctx, 30);

  return (
    <>
      <PageHeader
        title="Usage"
        description="Answers, tokens and estimated AI cost over the last 30 days. Greetings and replies where nothing relevant was found use no AI model."
      />
      <UsageOverviewView usage={usage} />
    </>
  );
}
