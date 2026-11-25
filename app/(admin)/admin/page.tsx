import type { Route } from "next";
import Link from "next/link";
import { z } from "zod";
import { AccountList } from "@/components/admin/account-list";
import { Dot } from "@/components/brand/dot";
import { PageHeader } from "@/components/dashboard/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { accountFlags } from "@/lib/admin-flags";
import { requireAdmin } from "@/lib/auth/admin";
import { formatNumber, formatUsd } from "@/lib/format";
import { effectivePlan } from "@/lib/plans";
import { isMissingMigration } from "@/server/repositories/moderation";
import { getAdminOverview } from "@/server/services/admin";

const pageSchema = z.coerce.number().int().min(1).max(10_000).catch(1);

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card className="p-4">
      <p className="text-muted-foreground text-sm">{label}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
    </Card>
  );
}

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // Authorisation first, before any data is read.
  await requireAdmin();
  const raw = await searchParams;
  const page = pageSchema.parse(typeof raw.page === "string" ? raw.page : undefined);
  const search = (typeof raw.q === "string" ? raw.q.trim().slice(0, 100) : "") || null;
  const href = (n: number) => {
    const q = new URLSearchParams();
    if (search) q.set("q", search);
    if (n > 1) q.set("page", String(n));
    return q.size ? `/admin?${q}` : "/admin";
  };

  const now = new Date();
  let data;
  try {
    data = await getAdminOverview(page, search, now);
  } catch (err) {
    if (!isMissingMigration(err as { code?: string })) throw err;
    return (
      <Card>
        <h1 className="text-lg font-semibold">One database step is missing</h1>
        <p className="text-muted-foreground mt-2 text-sm">
          Run <code>supabase/migrations/0011_moderation.sql</code> in the Supabase SQL
          editor, then reload this page.
        </p>
      </Card>
    );
  }
  const rows = data.rows.map((r) => {
    const plan = effectivePlan(
      r.plan
        ? {
            plan: r.plan,
            status: r.status ?? "active",
            current_period_start: null,
            current_period_end: r.periodEnd,
          }
        : null,
      now,
    );
    return { ...r, planInfo: plan, flags: accountFlags(r, plan) };
  });
  const flagged = rows.filter((r) => r.flags.length > 0).length;
  const suspended = rows.filter((r) => r.bannedAt).length;
  const pages = Math.max(1, Math.ceil(data.total / data.pageSize));
  const { totals } = data;
  const month = now.toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

  return (
    <>
      <Dot pose="wave" className="mb-3 w-20" />
      <PageHeader
        title="Admin"
        description="Internal view across all workspaces. It shows customer email addresses, so do not share screenshots."
      />

      <div className="mb-8 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Workspaces" value={formatNumber(totals.workspaces)} />
        <Stat label="Assistants" value={formatNumber(totals.assistants)} />
        <Stat label="Sources" value={formatNumber(totals.sources)} />
        <Stat label="Conversations" value={formatNumber(totals.conversations)} />
        <Stat label={`Answers, ${month}`} value={formatNumber(totals.answersMonth)} />
        <Stat label={`AI cost, ${month}`} value={formatUsd(totals.costMonth)} />
      </div>

      <section aria-labelledby="ws-heading">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="ws-heading" className="text-base font-semibold">
              Accounts
            </h2>
            <p className="text-muted-foreground text-sm">
              Busiest in the last 24 hours first. On this page: {flagged} need a look,{" "}
              {suspended} suspended.
            </p>
          </div>
          <form method="get" role="search" className="flex gap-2">
            <label className="sr-only" htmlFor="admin-q">
              Search by email or workspace name
            </label>
            <input
              id="admin-q"
              name="q"
              type="search"
              defaultValue={search ?? ""}
              placeholder="Email or workspace"
              className="border-border bg-surface h-11 w-56 rounded-[10px] border px-3 text-sm"
            />
            <button type="submit" className={buttonVariants({ variant: "outline" })}>
              Search
            </button>
          </form>
        </div>
        {rows.length === 0 ? (
          <Card>
            <p className="text-muted-foreground text-sm">
              {search ? "No account matches that." : "No accounts yet."}
            </p>
          </Card>
        ) : (
          <AccountList rows={rows} />
        )}
        <p className="text-muted-foreground mt-3 text-xs">
          Answers are counted per calendar month (UTC) here. A paid plan&apos;s own
          billing period can differ. Suspending takes the dashboard and every widget of
          that account offline; nothing is deleted. The same person can still sign up with
          another Google account.
        </p>

        {pages > 1 && (
          <nav
            aria-label="Pagination"
            className="mt-6 flex items-center justify-between text-sm"
          >
            {page > 1 ? (
              <Link
                href={href(page - 1) as Route}
                className={buttonVariants({ variant: "outline" })}
              >
                Previous
              </Link>
            ) : (
              <span />
            )}
            <span className="text-muted-foreground">
              Page {page} of {pages}
            </span>
            {page < pages ? (
              <Link
                href={href(page + 1) as Route}
                className={buttonVariants({ variant: "outline" })}
              >
                Next
              </Link>
            ) : (
              <span />
            )}
          </nav>
        )}
      </section>
    </>
  );
}
