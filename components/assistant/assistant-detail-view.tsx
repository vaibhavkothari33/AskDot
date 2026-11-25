import Link from "next/link";
import { ArrowRight, BookOpen, Globe, MessageSquare, Play } from "lucide-react";
import { AssistantForm } from "@/components/assistant/assistant-form";
import { AssistantTabs } from "@/components/assistant/assistant-tabs";
import { DeleteControl, StatusControl } from "@/components/assistant/assistant-controls";
import { CopyButton } from "@/components/assistant/copy-button";
import { SetupChecklist } from "@/components/assistant/setup-checklist";
import { AssistantHeader } from "@/components/assistant/assistant-header";
import { buttonVariants } from "@/components/ui/button";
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

const STATUS_LINE = {
  draft: "Not published yet, so it doesn't appear on any website.",
  published: "Live: it answers on your allowed websites.",
  paused: "Paused: it is hidden from your websites for now.",
} as const;

/** Presentational: the page fetches data and passes it in. */
export function AssistantDetailView({
  assistant,
  updateAction,
  knowledge,
  conversations,
  domains,
}: Props) {
  const base = `/dashboard/assistants/${assistant.id}`;
  const stats = [
    {
      icon: BookOpen,
      label: "Sources ready",
      value: knowledge.completed,
      href: `${base}/knowledge`,
    },
    {
      icon: MessageSquare,
      label: "Conversations",
      value: conversations,
      href: `/dashboard/conversations?assistant=${assistant.id}` as const,
    },
    { icon: Globe, label: "Websites", value: domains, href: `${base}/install` },
  ];

  return (
    <>
      <AssistantHeader
        assistant={assistant}
        description={STATUS_LINE[assistant.status]}
        actions={
          <>
            <Link
              href={`${base}/preview`}
              className={buttonVariants({ variant: "outline" })}
            >
              <Play className="size-4" aria-hidden />
              Try it
            </Link>
            <StatusControl assistantId={assistant.id} status={assistant.status} />
          </>
        }
      />

      <AssistantTabs assistantId={assistant.id} />

      <SetupChecklist
        assistantId={assistant.id}
        status={assistant.status}
        knowledge={knowledge}
        conversations={conversations}
        domains={domains}
      />

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_16rem] lg:items-start">
        <div className="min-w-0 space-y-6">
          <AssistantForm
            action={updateAction}
            assistant={assistant}
            submitLabel="Save changes"
          />

          <Card className="border-danger/30 flex flex-wrap items-center justify-between gap-4">
            <div className="max-w-sm">
              <h2 className="text-sm font-semibold">Delete this assistant</h2>
              <p className="text-muted-foreground mt-1 text-sm">
                Permanently removes it, with its knowledge and conversations.
              </p>
            </div>
            <DeleteControl assistantId={assistant.id} />
          </Card>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-6" aria-label="Overview">
          <ul className="border-border bg-surface divide-border divide-y overflow-hidden rounded-[18px] border">
            {stats.map(({ icon: Icon, label, value, href }) => (
              <li key={label}>
                <Link
                  href={href}
                  className="hover:bg-surface-muted flex items-center gap-3 px-4 py-3.5 transition-colors"
                >
                  <Icon className="text-muted-foreground size-4 shrink-0" aria-hidden />
                  <span className="flex-1 text-sm">{label}</span>
                  <span className="text-lg font-semibold tabular-nums">{value}</span>
                </Link>
              </li>
            ))}
          </ul>

          <Card className="p-4">
            <h2 className="text-sm font-semibold">Public ID</h2>
            <p className="text-muted-foreground mt-1 text-xs">
              Used in your website snippet. Not a secret.
            </p>
            <code className="bg-surface-muted mt-3 block rounded-lg px-3 py-2 font-mono text-xs break-all">
              {assistant.public_id}
            </code>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <CopyButton value={assistant.public_id} />
              <Link
                href={`${base}/install`}
                className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 py-2 text-xs font-medium"
              >
                Install
                <ArrowRight className="size-3" aria-hidden />
              </Link>
            </div>
          </Card>
        </aside>
      </div>
    </>
  );
}
