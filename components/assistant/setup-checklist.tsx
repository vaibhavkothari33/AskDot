import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { Card } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { AssistantStatus } from "@/types/assistant";

interface Step {
  title: string;
  note: string;
  done: boolean;
  href?: string;
  action: string;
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

/** The road to a live assistant, with the next thing to do made obvious. */
export function SetupChecklist({
  assistantId,
  status,
  knowledge,
  conversations,
  domains,
}: Props) {
  const base = `/dashboard/assistants/${assistantId}`;
  const knowledgeNote =
    knowledge.completed > 0
      ? `${knowledge.completed} ${knowledge.completed === 1 ? "source" : "sources"} ready`
      : knowledge.active > 0
        ? "Processing…"
        : knowledge.total > 0
          ? "Needs attention"
          : "Add your first source";

  const steps: Step[] = [
    { title: "Create assistant", note: "Done", done: true, action: "" },
    {
      title: "Add knowledge",
      note: knowledgeNote,
      done: knowledge.completed > 0,
      href: `${base}/knowledge`,
      action: "Add knowledge",
    },
    {
      title: "Test in preview",
      note:
        conversations > 0
          ? "Tried it out"
          : knowledge.completed > 0
            ? "Ask it a question"
            : "Add knowledge first",
      done: conversations > 0,
      href: `${base}/preview`,
      action: "Open preview",
    },
    {
      title: "Install on your site",
      note:
        status === "published" && domains > 0
          ? "Ready to install"
          : status !== "published"
            ? "Publish the assistant first"
            : "Add your website",
      done: status === "published" && domains > 0,
      href: `${base}/install`,
      action: "Install",
    },
  ];
  const done = steps.filter((s) => s.done).length;
  const next = steps.find((s) => !s.done);

  // nothing left to do: one quiet line instead of a full checklist
  if (!next) {
    return (
      <Card className="flex items-center gap-3 p-4">
        <span className="bg-success flex size-6 shrink-0 items-center justify-center rounded-full text-white">
          <Check className="size-3.5" aria-hidden />
        </span>
        <p className="text-sm font-medium">Setup complete. Your assistant is ready.</p>
      </Card>
    );
  }

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Setup progress</h2>
          <p className="text-muted-foreground mt-0.5 text-sm tabular-nums">
            {done} of {steps.length} done. Next: {next.title.toLowerCase()}.
          </p>
        </div>
        {next.href && (
          <Link href={next.href} className={buttonVariants({ size: "sm" })}>
            {next.action}
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        )}
      </div>
      <div
        className="bg-border mt-4 h-1.5 overflow-hidden rounded-full"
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
      <ol className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((s, i) => {
          const current = s === next;
          const body = (
            <>
              <span
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-full border text-xs tabular-nums",
                  s.done
                    ? "border-success bg-success text-white"
                    : current
                      ? "border-primary text-primary"
                      : "border-border text-muted-foreground",
                )}
                aria-hidden
              >
                {s.done ? <Check className="size-3.5" /> : i + 1}
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-medium">{s.title}</span>
                <span className="text-muted-foreground block text-xs">{s.note}</span>
              </span>
            </>
          );
          const box = cn(
            "flex h-full items-start gap-3 rounded-xl border p-3",
            current
              ? "border-primary/50 bg-primary/5"
              : "border-transparent bg-surface-muted",
          );
          return (
            <li key={s.title}>
              {s.href ? (
                <Link
                  href={s.href}
                  className={cn(box, "hover:border-foreground/20 transition-colors")}
                >
                  {body}
                </Link>
              ) : (
                <div className={box}>{body}</div>
              )}
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
