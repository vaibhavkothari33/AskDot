import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { AssistantTabs } from "@/components/assistant/assistant-tabs";
import { StatusBadge } from "@/components/assistant/status-badge";
import { ChatPanel } from "@/components/chat/chat-panel";
import { PageHeader } from "@/components/dashboard/page-header";
import { requireWorkspaceContext } from "@/lib/auth/session";
import { AppError } from "@/lib/errors";
import { uuidSchema } from "@/lib/validation/assistants";
import { getAssistantOrThrow } from "@/server/services/assistants";
import { knowledgeSummary, listKnowledge } from "@/server/services/knowledge";

export const metadata: Metadata = { title: "Preview" };

export default async function PreviewPage(
  props: PageProps<"/dashboard/assistants/[assistantId]/preview">,
) {
  const { assistantId } = await props.params;
  if (!uuidSchema.safeParse(assistantId).success) notFound();
  const ctx = await requireWorkspaceContext();

  let assistant;
  let summary;
  let sources;
  try {
    assistant = await getAssistantOrThrow(ctx, assistantId);
    summary = await knowledgeSummary(ctx, assistantId);
    sources = await listKnowledge(ctx, assistantId, { page: 1, limit: 50 });
  } catch (err) {
    if (err instanceof AppError && err.code === "not_found") notFound();
    throw err;
  }

  // Starter questions: the questions the owner wrote as FAQs (completed ones only).
  const suggestions = sources.items
    .filter((s) => s.type === "faq" && s.status === "completed")
    .slice(0, 3)
    .map((s) => s.title);
  const knowledgeHref = `/dashboard/assistants/${assistantId}/knowledge`;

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
        description="Try your assistant the way a customer would. Nothing here is visible to the public."
      />
      <AssistantTabs assistantId={assistantId} />

      {summary.completed === 0 && (
        <div
          role="status"
          className="border-border bg-surface-muted mb-6 rounded-xl border px-4 py-3 text-sm"
        >
          {summary.active > 0
            ? "Your knowledge is still being processed. Answers will improve once it finishes."
            : "This assistant has no knowledge yet, so it can only reply with your fallback message. "}
          {summary.active === 0 && (
            <Link
              href={knowledgeHref}
              className="font-medium underline underline-offset-2"
            >
              Add knowledge
            </Link>
          )}
        </div>
      )}

      <ChatPanel
        assistantId={assistantId}
        suggestions={suggestions}
        knowledgeHref={knowledgeHref}
      />
    </>
  );
}
