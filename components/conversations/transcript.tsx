import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { StoredMessage } from "@/server/repositories/chat";

/** Plain-text transcript. Content is visitor- and model-supplied, so it is never rendered as HTML. */
export function Transcript({ messages }: { messages: StoredMessage[] }) {
  return (
    <ol className="space-y-4" aria-label="Messages">
      {messages.map((m) => {
        const isUser = m.role === "user";
        return (
          <li key={m.id} className={cn("flex", isUser ? "justify-end" : "justify-start")}>
            <div className="max-w-[85%] sm:max-w-[75%]">
              <p className="text-muted-foreground mb-1 flex flex-wrap items-center gap-2 text-xs">
                <span className="font-medium">{isUser ? "Visitor" : "Assistant"}</span>
                <time dateTime={m.created_at}>{formatDateTime(m.created_at)}</time>
                {m.used_fallback && <Badge tone="neutral">Used fallback message</Badge>}
                {m.status === "failed" && <Badge tone="danger">Failed</Badge>}
              </p>
              <div
                className={cn(
                  "rounded-card border px-4 py-3 text-sm leading-relaxed break-words whitespace-pre-wrap",
                  isUser
                    ? "bg-foreground text-background border-transparent"
                    : "bg-surface border-border",
                )}
              >
                {m.content || "(no text)"}
              </div>
              {m.sources.length > 0 && (
                <ul className="text-muted-foreground mt-2 flex flex-wrap gap-2 text-xs">
                  {m.sources.map((s) => (
                    <li
                      key={s.n}
                      className="border-border bg-surface-muted rounded-full border px-2.5 py-0.5"
                    >
                      {s.n}. {s.title}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
