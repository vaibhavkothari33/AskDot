import Link from "next/link";
import type { Metadata } from "next";
import { Plus } from "lucide-react";
import { PortfolioLink } from "@/components/assistant/portfolio-link";
import { AssistantList } from "@/components/assistant/assistant-list";
import { PageHeader } from "@/components/dashboard/page-header";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { requireWorkspaceContext } from "@/lib/auth/session";
import { AllowanceBanner } from "@/components/usage/plan-summary";
import { listAssistantsForWorkspace } from "@/server/services/assistants";
import { getPlanState } from "@/server/services/plans";

export const metadata: Metadata = { title: "Assistants" };

export default async function AssistantsPage() {
  const ctx = await requireWorkspaceContext();
  const [{ items, total }, plan] = await Promise.all([
    listAssistantsForWorkspace(ctx, { page: 1, limit: 50 }),
    // the banner is a courtesy: a failure to read the plan must not break the page
    getPlanState(ctx.db, ctx.workspace.id).catch(() => null),
  ]);

  return (
    <>
      <PageHeader
        title="Assistants"
        description={
          total === 0
            ? "Create an assistant to answer your customers' questions."
            : `${total} ${total === 1 ? "assistant" : "assistants"} in this workspace`
        }
        actions={
          total > 0 && (
            <Link href="/dashboard/assistants/new" className={buttonVariants()}>
              <Plus className="size-4" aria-hidden />
              New assistant
            </Link>
          )
        }
      />

      {plan && <AllowanceBanner state={plan} />}

      <PortfolioLink className="mb-6" />

      {total === 0 ? (
        <EmptyState
          title="No assistants yet"
          description="An assistant answers your customers' questions on your website. Create one to get started."
          action={
            <Link href="/dashboard/assistants/new" className={buttonVariants()}>
              Create assistant
            </Link>
          }
        />
      ) : (
        <AssistantList items={items} />
      )}
    </>
  );
}
