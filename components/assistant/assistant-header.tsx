import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { StatusBadge } from "@/components/assistant/status-badge";
import { Dot } from "@/components/brand/dot";
import type { Assistant } from "@/types/assistant";

interface Props {
  assistant: Pick<Assistant, "name" | "status">;
  description: string;
  actions?: React.ReactNode;
}

/** The same card at the top of every assistant tab, so switching tabs doesn't jump. */
export function AssistantHeader({ assistant, description, actions }: Props) {
  return (
    <>
      <Link
        href="/dashboard/assistants"
        className="text-muted-foreground hover:text-foreground mb-4 inline-flex items-center gap-1 text-sm transition-colors"
      >
        <ChevronLeft className="size-4" aria-hidden />
        Assistants
      </Link>

      <header className="border-border bg-surface mb-6 flex flex-col gap-5 rounded-[22px] border p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex min-w-0 items-center gap-4">
          <span className="bg-surface-muted flex size-16 shrink-0 items-center justify-center rounded-2xl">
            <Dot blink className="size-12" />
          </span>
          <div className="min-w-0">
            <h1 className="flex flex-wrap items-center gap-2.5 text-2xl font-semibold tracking-tight">
              <span className="max-w-full break-words">{assistant.name}</span>
              <StatusBadge status={assistant.status} />
            </h1>
            <p className="text-muted-foreground mt-1 text-sm">{description}</p>
          </div>
        </div>
        {actions && (
          <div className="flex shrink-0 flex-wrap items-start gap-2">{actions}</div>
        )}
      </header>
    </>
  );
}
