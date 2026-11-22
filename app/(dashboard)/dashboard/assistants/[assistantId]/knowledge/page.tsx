import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { AssistantTabs } from "@/components/assistant/assistant-tabs";
import { StatusBadge } from "@/components/assistant/status-badge";
import { PageHeader } from "@/components/dashboard/page-header";
import { AddSource } from "@/components/knowledge/add-source";
import { AutoRefresh } from "@/components/knowledge/auto-refresh";
import { SourceList } from "@/components/knowledge/source-list";
import { requireWorkspaceContext } from "@/lib/auth/session";
import { AppError } from "@/lib/errors";
import { uuidSchema } from "@/lib/validation/assistants";
import { getAssistantOrThrow } from "@/server/services/assistants";
import { listKnowledge } from "@/server/services/knowledge";

export const metadata: Metadata = { title: "Knowledge" };

export default async function KnowledgePage(
  props: PageProps<"/dashboard/assistants/[assistantId]/knowledge">,
) {
  const { assistantId } = await props.params;
  if (!uuidSchema.safeParse(assistantId).success) notFound();
  const ctx = await requireWorkspaceContext();

  let assistant;
  let list;
  try {
    assistant = await getAssistantOrThrow(ctx, assistantId);
    list = await listKnowledge(ctx, assistantId, { page: 1, limit: 50 });
  } catch (err) {
    if (err instanceof AppError && err.code === "not_found") notFound();
    throw err;
  }

  const active = list.items.some(
    (s) => s.status === "pending" || s.status === "processing",
  );

  return (
    <>
      <PageHeader
        back={{ href: "/dashboard/assistants", label: "Assistants" }}
        title={
          <>
            <span className="truncate">{assistant.name}</span>
            <StatusBadge status={assistant.status} />
          </>
        }
        description="Add what this assistant should know. It only answers from what you add here."
      />
      <AssistantTabs assistantId={assistantId} />
      <AutoRefresh active={active} />

      <div className="space-y-8">
        <AddSource assistantId={assistantId} />
        <section aria-labelledby="sources-heading">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 id="sources-heading" className="text-base font-semibold">
              Sources
            </h2>
            <span className="text-muted-foreground text-sm tabular-nums">
              {list.total}
            </span>
          </div>
          <SourceList items={list.items} />
        </section>
      </div>
    </>
  );
}
