import Link from "next/link";
import { ChevronRight, MessageSquare } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/format";
import type { ConversationSummary } from "@/server/repositories/chat";

interface Props {
  items: ConversationSummary[];
  assistantNames: Record<string, string>;
}

/** One row per conversation; the whole row is the link. */
export function ConversationList({ items, assistantNames }: Props) {
  return (
    <ul className="border-border bg-surface divide-border divide-y overflow-hidden rounded-[14px] border">
      {items.map((c) => (
        <li key={c.id}>
          <Link
            href={`/dashboard/conversations/${c.id}`}
            className="hover:bg-surface-muted group flex items-center gap-4 px-4 py-4 transition-colors focus-visible:outline-offset-[-2px] sm:px-5"
          >
            <span className="bg-surface-muted text-muted-foreground flex size-10 shrink-0 items-center justify-center rounded-lg">
              <MessageSquare className="size-5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium sm:text-base">
                {c.title || "Untitled conversation"}
              </p>
              <p className="text-muted-foreground mt-0.5 truncate text-sm">
                {assistantNames[c.assistant_id] ?? "Deleted assistant"}
              </p>
            </div>
            <Badge className="hidden sm:inline-flex">
              {c.channel === "widget" ? "Website" : "Preview"}
            </Badge>
            <time
              dateTime={c.last_message_at}
              className="text-muted-foreground hidden text-xs tabular-nums md:block"
            >
              {formatDateTime(c.last_message_at)}
            </time>
            <ChevronRight
              className="text-muted-foreground size-4 shrink-0 transition-transform group-hover:translate-x-0.5"
              aria-hidden
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}
