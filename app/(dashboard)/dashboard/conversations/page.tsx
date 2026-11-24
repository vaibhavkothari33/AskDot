import Link from "next/link";
import type { Metadata } from "next";
import { z } from "zod";
import { ConversationList } from "@/components/conversations/conversation-list";
import { PageHeader } from "@/components/dashboard/page-header";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { requireWorkspaceContext } from "@/lib/auth/session";
import { cn } from "@/lib/utils";
import { listAssistantsForWorkspace } from "@/server/services/assistants";
import { listConversationsForWorkspace } from "@/server/services/conversations";

export const metadata: Metadata = { title: "Conversations" };

const PAGE_SIZE = 20;
const searchSchema = z.object({
  assistant: z.string().uuid().optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(10_000).catch(1).default(1),
});

export default async function ConversationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;
  const q = searchSchema.parse({
    assistant: typeof raw.assistant === "string" ? raw.assistant : undefined,
    page: typeof raw.page === "string" ? raw.page : undefined,
  });

  const ctx = await requireWorkspaceContext();
  const [assistants, convos] = await Promise.all([
    listAssistantsForWorkspace(ctx, { page: 1, limit: 100 }),
    listConversationsForWorkspace(ctx, {
      assistantId: q.assistant,
      page: q.page,
      limit: PAGE_SIZE,
    }),
  ]);
  const names = Object.fromEntries(assistants.items.map((a) => [a.id, a.name]));
  const pages = Math.max(1, Math.ceil(convos.total / PAGE_SIZE));

  const href = (page: number, assistant = q.assistant) => {
    const p = new URLSearchParams();
    if (assistant) p.set("assistant", assistant);
    if (page > 1) p.set("page", String(page));
    const s = p.toString();
    return `/dashboard/conversations${s ? `?${s}` : ""}`;
  };

  return (
    <>
      <PageHeader
        title="Conversations"
        description={
          convos.total === 0
            ? "Chats between visitors and your assistants appear here."
            : `${convos.total} ${convos.total === 1 ? "conversation" : "conversations"}`
        }
      />

      {assistants.items.length > 1 && (
        <nav aria-label="Filter by assistant" className="mb-4 flex flex-wrap gap-2">
          {[
            { id: undefined as string | undefined, name: "All" },
            ...assistants.items,
          ].map((a) => {
            const active = a.id === q.assistant;
            return (
              <Link
                key={a.id ?? "all"}
                href={href(1, a.id)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-full border px-3 py-1 text-sm transition-colors",
                  active
                    ? "bg-foreground text-background border-transparent"
                    : "border-border bg-surface hover:bg-surface-muted",
                )}
              >
                {a.name}
              </Link>
            );
          })}
        </nav>
      )}

      {convos.total === 0 ? (
        <EmptyState
          title="No conversations yet"
          description="Once visitors chat with your assistant on your website, or you try the preview, the conversations show up here."
          action={
            <Link href="/dashboard/assistants" className={buttonVariants()}>
              Go to assistants
            </Link>
          }
        />
      ) : (
        <>
          <ConversationList items={convos.items} assistantNames={names} />
          {pages > 1 && (
            <nav
              aria-label="Pagination"
              className="mt-6 flex items-center justify-between text-sm"
            >
              {q.page > 1 ? (
                <Link
                  href={href(q.page - 1)}
                  className={buttonVariants({ variant: "outline" })}
                >
                  Previous
                </Link>
              ) : (
                <span />
              )}
              <span className="text-muted-foreground">
                Page {q.page} of {pages}
              </span>
              {q.page < pages ? (
                <Link
                  href={href(q.page + 1)}
                  className={buttonVariants({ variant: "outline" })}
                >
                  Next
                </Link>
              ) : (
                <span />
              )}
            </nav>
          )}
        </>
      )}
    </>
  );
}
