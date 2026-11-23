import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { AssistantTabs } from "@/components/assistant/assistant-tabs";
import { StatusBadge } from "@/components/assistant/status-badge";
import { PageHeader } from "@/components/dashboard/page-header";
import { InstallPanel } from "@/components/widget/install-panel";
import { requireWorkspaceContext } from "@/lib/auth/session";
import { AppError } from "@/lib/errors";
import { uuidSchema } from "@/lib/validation/assistants";
import { installSnippet, widgetBaseUrl } from "@/lib/widget-snippet";
import { getAssistantOrThrow } from "@/server/services/assistants";
import { getWidgetSettings } from "@/server/services/widget-settings";

export const metadata: Metadata = { title: "Install" };

export default async function InstallPage(
  props: PageProps<"/dashboard/assistants/[assistantId]/install">,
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

  const base = widgetBaseUrl({
    widgetUrl: process.env.NEXT_PUBLIC_WIDGET_URL,
    appUrl: process.env.NEXT_PUBLIC_APP_URL,
  });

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
        description="Put this assistant on your website with one line of code."
      />
      <AssistantTabs assistantId={assistantId} />
      <div className="max-w-3xl">
        <InstallPanel
          assistantId={assistantId}
          snippet={installSnippet(settings.assistant.public_id, base)}
          published={assistant.status === "published"}
          domains={settings.domains.map((d) => ({ id: d.id, domain: d.domain }))}
          usage={settings.usage}
          maxDomains={settings.limits.maxDomains}
        />
      </div>
    </>
  );
}
