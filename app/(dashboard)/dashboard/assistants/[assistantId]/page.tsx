import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { AssistantDetailView } from "@/components/assistant/assistant-detail-view";
import { updateAssistantAction } from "@/features/assistants/actions";
import { requireWorkspaceContext } from "@/lib/auth/session";
import { AppError } from "@/lib/errors";
import { uuidSchema } from "@/lib/validation/assistants";
import { getAssistantOrThrow } from "@/server/services/assistants";
import { conversationCount } from "@/server/services/conversations";
import { knowledgeSummary } from "@/server/services/knowledge";
import { allowedDomainCount } from "@/server/services/widget-settings";

export const metadata: Metadata = { title: "Assistant" };

export default async function AssistantPage(
  props: PageProps<"/dashboard/assistants/[assistantId]">,
) {
  const { assistantId } = await props.params;
  if (!uuidSchema.safeParse(assistantId).success) notFound();
  const ctx = await requireWorkspaceContext();

  let assistant;
  try {
    assistant = await getAssistantOrThrow(ctx, assistantId);
  } catch (err) {
    if (err instanceof AppError && err.code === "not_found") notFound();
    throw err;
  }

  return (
    <AssistantDetailView
      assistant={assistant}
      knowledge={await knowledgeSummary(ctx, assistant.id)}
      conversations={await conversationCount(ctx, assistant.id)}
      domains={await allowedDomainCount(ctx, assistant.id)}
      updateAction={updateAssistantAction.bind(null, assistant.id)}
    />
  );
}
