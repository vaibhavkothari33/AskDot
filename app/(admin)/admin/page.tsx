import Link from "next/link";
import { z } from "zod";
import { PlanForm } from "@/components/admin/plan-form";
import { Dot } from "@/components/brand/dot";
import { PageHeader } from "@/components/dashboard/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { requireAdmin } from "@/lib/auth/admin";
import { formatNumber, formatUsd } from "@/lib/format";
import { effectivePlan } from "@/lib/plans";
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

  const now = new Date();
  const data = await getAdminOverview(page, now);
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
        <h2 id="ws-heading" className="mb-3 text-base font-semibold">
          Workspaces
        </h2>
        {data.rows.length === 0 ? (
          <Card>
            <p className="text-muted-foreground text-sm">No workspaces yet.</p>
          </Card>
        ) : (
          <div className="border-border bg-surface overflow-x-auto rounded-[14px] border">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="text-muted-foreground border-border border-b text-xs">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Workspace
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Owner
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Plan
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">
                    Assistants
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">
                    Sources
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">
                    Answers
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">
                    AI cost
                  </th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {data.rows.map((r) => {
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
                  return (
                    <tr key={r.workspaceId} className="align-top">
                      <td className="px-4 py-3">
                        <p className="font-medium">{r.name}</p>
                        <p className="text-muted-foreground text-xs">
                          Created{" "}
                          {new Date(r.createdAt).toLocaleDateString("en-GB", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                        </p>
                      </td>
                      <td className="px-4 py-3 break-all">{r.ownerEmail ?? "Unknown"}</td>
                      <td className="px-4 py-3">
                        <PlanForm
                          workspaceId={r.workspaceId}
                          current={plan.id}
                          label={r.name}
                        />
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {r.assistants} / {plan.assistants}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">{r.sources}</td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatNumber(r.answersMonth)} /{" "}
                        {formatNumber(plan.monthlyMessages)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatUsd(r.costMonth)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-muted-foreground mt-3 text-xs">
          Answers are counted per calendar month (UTC) here. A paid plan&apos;s own
          billing period can differ.
        </p>

        {pages > 1 && (
          <nav
            aria-label="Pagination"
            className="mt-6 flex items-center justify-between text-sm"
          >
            {page > 1 ? (
              <Link
                href={`/admin${page - 1 > 1 ? `?page=${page - 1}` : ""}`}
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
                href={`/admin?page=${page + 1}`}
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
