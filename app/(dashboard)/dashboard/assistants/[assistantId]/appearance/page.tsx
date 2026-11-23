import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { AssistantTabs } from "@/components/assistant/assistant-tabs";
import { StatusBadge } from "@/components/assistant/status-badge";
import { PageHeader } from "@/components/dashboard/page-header";
import { AppearanceEditor } from "@/components/widget/appearance-editor";
import { requireWorkspaceContext } from "@/lib/auth/session";
import { AppError } from "@/lib/errors";
import { uuidSchema } from "@/lib/validation/assistants";
import { getAssistantOrThrow } from "@/server/services/assistants";
import { getWidgetSettings } from "@/server/services/widget-settings";

export const metadata: Metadata = { title: "Appearance" };

export default async function AppearancePage(
  props: PageProps<"/dashboard/assistants/[assistantId]/appearance">,
) {
  const { assistantId } = await props.params;
  if (!uuidSchema.safeParse(assistantId).success) notFound();
  const ctx = await requireWorkspaceContext();

  let assistant;
  let settings;
  try {
    assistant = await getAssistantOrThrow(ctx, assistantId);
    settings = await getWidgetSettings(ctx, assistantId);
  } catch (err) {
    if (err instanceof AppError && err.code === "not_found") notFound();
    throw err;
  }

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
        description="Choose how the chat looks on your website."
      />
      <AssistantTabs assistantId={assistantId} />
      <AppearanceEditor assistantId={assistantId} initial={settings.config} />
    </>
  );
}
