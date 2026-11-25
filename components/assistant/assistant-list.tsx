import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Dot } from "@/components/brand/dot";
import { StatusBadge } from "@/components/assistant/status-badge";
import type { Assistant } from "@/types/assistant";

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** Scannable list: one row per assistant, whole row is the link. */
export function AssistantList({ items }: { items: Assistant[] }) {
  return (
    <ul className="border-border bg-surface divide-border divide-y overflow-hidden rounded-[14px] border">
      {items.map((a) => (
        <li key={a.id}>
          <Link
            href={`/dashboard/assistants/${a.id}`}
            className="hover:bg-surface-muted group flex items-center gap-4 px-4 py-4 transition-colors focus-visible:outline-offset-[-2px] sm:px-5"
          >
            <span className="bg-surface-muted text-muted-foreground flex size-10 shrink-0 items-center justify-center rounded-lg">
              <Dot className="size-7" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium sm:text-base">{a.name}</p>
              <p className="text-muted-foreground mt-0.5 line-clamp-1 text-sm">
                {a.business_description || "No description yet"}
              </p>
            </div>
            <span className="text-muted-foreground hidden text-xs tabular-nums md:block">
              Updated {formatDate(a.updated_at)}
            </span>
            <StatusBadge status={a.status} />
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
