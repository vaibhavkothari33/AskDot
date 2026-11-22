import Image from "next/image";
import { SourceRow } from "@/components/knowledge/source-row";
import { EmptyState } from "@/components/ui/empty-state";
import type { KnowledgeSource } from "@/types/knowledge";

/** Presentational list of sources (status, progress, errors, actions on each row). */
export function SourceList({ items }: { items: KnowledgeSource[] }) {
  if (items.length === 0) {
    return (
      <EmptyState
        illustration={
          // Decorative: the heading below carries the meaning. Dark mode inverts the ink.
          <Image
            src="/illustrations/knowledge-ink.png"
            alt=""
            width={900}
            height={584}
            sizes="224px"
            className="mx-auto h-auto w-44 sm:w-56 dark:invert"
          />
        }
        title="No knowledge yet"
        description="Add a web page, upload a PDF or text file, or write an answer above. Your assistant only knows what you add here."
      />
    );
  }
  return (
    <ul className="border-border bg-surface divide-border divide-y overflow-hidden rounded-[14px] border">
      {items.map((s) => (
        <SourceRow key={s.id} source={s} />
      ))}
    </ul>
  );
}
