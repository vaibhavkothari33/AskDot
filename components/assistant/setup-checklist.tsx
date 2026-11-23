import Link from "next/link";
import { Check } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { AssistantStatus } from "@/types/assistant";

interface Step {
  title: string;
  note: string;
  state: "done" | "todo" | "soon";
  href?: string;
}

interface Props {
  assistantId: string;
  status: AssistantStatus;
  knowledge: { total: number; completed: number; active: number };
  /** Conversations (preview chats) started with this assistant. */
  conversations: number;
  /** Number of websites allowed to show the widget. */
  domains: number;
}

/** The road to a live assistant. */
export function SetupChecklist({
  assistantId,
  status,
  knowledge,
  conversations,
  domains,
}: Props) {
  const knowledgeHref = `/dashboard/assistants/${assistantId}/knowledge`;
  const knowledgeNote =
    knowledge.completed > 0
      ? `${knowledge.completed} ${knowledge.completed === 1 ? "source" : "sources"} ready`
      : knowledge.active > 0
        ? "Processing…"
        : knowledge.total > 0
          ? "Needs attention"
          : "Add your first source";

  const steps: Step[] = [
    { title: "Create assistant", note: "Done", state: "done" },
    {
      title: "Add knowledge",
      note: knowledgeNote,
      state: knowledge.completed > 0 ? "done" : "todo",
      href: knowledgeHref,
    },
    {
      title: "Test in preview",
      note:
        conversations > 0
          ? "Tried it out"
          : knowledge.completed > 0
            ? "Ask it a question"
            : "Add knowledge first",
      state: conversations > 0 ? "done" : "todo",
      href: `/dashboard/assistants/${assistantId}/preview`,
    },
    {
      title: "Install on your site",
      note:
        status === "published" && domains > 0
          ? "Ready to install"
          : status !== "published"
            ? "Publish the assistant first"
            : "Add your website",
      state: status === "published" && domains > 0 ? "done" : "todo",
      href: `/dashboard/assistants/${assistantId}/install`,
    },
  ];
  const done = steps.filter((s) => s.state === "done").length;

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-base font-semibold">Setup progress</h2>
        <span className="text-muted-foreground text-sm tabular-nums">
          {done} of {steps.length}
        </span>
      </div>
      <div
        className="bg-border mt-3 h-1 overflow-hidden rounded-full"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={steps.length}
        aria-valuenow={done}
        aria-label="Setup progress"
      >
        <div
          className="grow-x bg-primary h-full rounded-full"
          style={{ width: `${(done / steps.length) * 100}%` }}
        />
      </div>
      <ol className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((s) => (
          <li key={s.title} className="flex items-start gap-3">
            <span
              className={cn(
                "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border",
                s.state === "done"
                  ? "border-success bg-success text-white"
                  : "border-border text-transparent",
              )}
              aria-hidden
            >
              <Check className="size-3" />
            </span>
            <div>
              {s.href ? (
                <Link
                  href={s.href}
                  className="text-sm font-medium underline-offset-4 hover:underline"
                >
                  {s.title}
                </Link>
              ) : (
                <p className="text-sm font-medium">{s.title}</p>
              )}
              <p className="text-muted-foreground text-xs">{s.note}</p>
            </div>
          </li>
        ))}
      </ol>
    </Card>
  );
}
