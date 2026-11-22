import Link from "next/link";
import type { Metadata } from "next";
import { StatusBadge } from "@/components/assistant/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { requireWorkspaceContext } from "@/lib/auth/session";
import { listAssistantsForWorkspace } from "@/server/services/assistants";

export const metadata: Metadata = { title: "Assistants" };

export default async function AssistantsPage() {
  const ctx = await requireWorkspaceContext();
  const { items, total } = await listAssistantsForWorkspace(ctx, { page: 1, limit: 50 });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Assistants</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            {total === 0 ? "Create your first assistant." : `${total} in this workspace`}
          </p>
        </div>
        {total > 0 && (
          <Link href="/dashboard/assistants/new" className={buttonVariants()}>
            New assistant
          </Link>
        )}
      </div>

      {total === 0 ? (
        <EmptyState
          title="No assistants yet"
          description="An assistant answers your customers' questions on your website. Create one to get started."
          action={
            <Link href="/dashboard/assistants/new" className={buttonVariants()}>
              Create assistant
            </Link>
          }
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {items.map((a) => (
            <li key={a.id}>
              <Link
                href={`/dashboard/assistants/${a.id}`}
                className="rounded-card block focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                <Card className="hover:bg-surface-muted h-full transition-colors">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="truncate text-base font-semibold">{a.name}</h2>
                    <StatusBadge status={a.status} />
                  </div>
                  <p className="text-muted-foreground mt-2 line-clamp-2 text-sm">
                    {a.business_description || "No description yet."}
                  </p>
                  <p className="text-muted-foreground mt-4 text-xs">
                    Updated {new Date(a.updated_at).toLocaleDateString("en-GB")}
                  </p>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
