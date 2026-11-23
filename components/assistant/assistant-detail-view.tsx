import { AssistantForm } from "@/components/assistant/assistant-form";
import { AssistantTabs } from "@/components/assistant/assistant-tabs";
import { DeleteControl, StatusControl } from "@/components/assistant/assistant-controls";
import { CopyButton } from "@/components/assistant/copy-button";
import { SetupChecklist } from "@/components/assistant/setup-checklist";
import { StatusBadge } from "@/components/assistant/status-badge";
import { PageHeader } from "@/components/dashboard/page-header";
import { SettingsSection } from "@/components/dashboard/settings-section";
import { Card } from "@/components/ui/card";
import type { FormState } from "@/features/assistants/actions";
import type { Assistant } from "@/types/assistant";

interface Props {
  assistant: Assistant;
  knowledge: { total: number; completed: number; active: number };
  conversations: number;
  domains: number;
  updateAction: (prev: FormState, fd: FormData) => Promise<FormState>;
}

/** Presentational: the page fetches data and passes it in. */
export function AssistantDetailView({
  assistant,
  updateAction,
  knowledge,
  conversations,
  domains,
}: Props) {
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
        description="Configure how this assistant behaves. Changes save to this assistant only."
        actions={<StatusControl assistantId={assistant.id} status={assistant.status} />}
      />

      <AssistantTabs assistantId={assistant.id} />

      <SetupChecklist
        assistantId={assistant.id}
        status={assistant.status}
        knowledge={knowledge}
        conversations={conversations}
        domains={domains}
      />

      <div className="divide-border divide-y">
        <SettingsSection
          title="General"
          description="Its name, what your business does, and how it should sound."
        >
          <Card>
            <AssistantForm
              action={updateAction}
              assistant={assistant}
              submitLabel="Save changes"
            />
          </Card>
        </SettingsSection>

        <SettingsSection
          title="Installation"
          description="The identifier your website snippet will use. It is not a secret."
        >
          <Card className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-medium">Public ID</p>
                <code className="text-muted-foreground font-mono text-sm break-all">
                  {assistant.public_id}
                </code>
              </div>
              <CopyButton value={assistant.public_id} />
            </div>
            <p className="text-muted-foreground border-border border-t pt-3 text-xs">
              The embed snippet and domain settings arrive in a later update.
            </p>
          </Card>
        </SettingsSection>

        <SettingsSection title="Danger zone" description="Actions here can't be undone.">
          <Card className="border-danger/30 flex flex-wrap items-center justify-between gap-4">
            <div className="max-w-sm">
              <p className="text-sm font-medium">Delete this assistant</p>
              <p className="text-muted-foreground mt-1 text-sm">
                Permanently removes the assistant and its settings.
              </p>
            </div>
            <DeleteControl assistantId={assistant.id} />
          </Card>
        </SettingsSection>
      </div>
    </>
  );
}
