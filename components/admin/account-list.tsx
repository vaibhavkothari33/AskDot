import { PlanForm } from "@/components/admin/plan-form";
import { SuspendForm } from "@/components/admin/suspend-form";
import { Badge } from "@/components/ui/badge";
import type { Flag } from "@/lib/admin-flags";
import { formatNumber, formatUsd } from "@/lib/format";
import type { Plan } from "@/lib/plans";
import type { AdminWorkspaceRow } from "@/server/repositories/admin";

export type AccountRow = AdminWorkspaceRow & { planInfo: Plan; flags: Flag[] };

const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-muted-foreground text-xs">{label}</dt>
      <dd className="mt-0.5 text-sm font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

/** One card per account: who they are, what they use, and the actions on them. */
export function AccountList({ rows }: { rows: AccountRow[] }) {
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li
          key={r.workspaceId}
          className={`bg-surface rounded-[14px] border p-4 sm:p-5 ${
            r.bannedAt ? "border-danger/50" : "border-border"
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-semibold break-all">{r.ownerEmail ?? "Unknown email"}</p>
              <p className="text-muted-foreground text-sm">
                {r.ownerName ? `${r.ownerName} · ` : ""}
                {r.name}
              </p>
              <p className="text-muted-foreground mt-1 text-xs">
                Joined {day(r.createdAt)} · Last sign-in{" "}
                {r.lastSignInAt ? day(r.lastSignInAt) : "never"}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {r.bannedAt && <Badge tone="danger">Suspended</Badge>}
              {r.flags.map((f) => (
                <Badge key={f.label} tone={f.tone === "danger" ? "danger" : "neutral"}>
                  {f.label}
                </Badge>
              ))}
            </div>
          </div>

          <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <Metric
              label="Answers this month"
              value={`${formatNumber(r.answersMonth)} / ${formatNumber(r.planInfo.monthlyMessages)}`}
            />
            <Metric label="Answers, 24h" value={formatNumber(r.answersDay)} />
            <Metric label="Chats, 24h" value={formatNumber(r.conversationsDay)} />
            <Metric
              label="Assistants"
              value={`${r.assistants} / ${r.planInfo.assistants}`}
            />
            <Metric label="Sources" value={formatNumber(r.sources)} />
            <Metric label="AI cost" value={formatUsd(r.costMonth)} />
          </dl>

          <div className="border-border mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
            <PlanForm
              workspaceId={r.workspaceId}
              current={r.planInfo.id}
              label={r.name}
            />
            <div className="flex flex-wrap items-center gap-3">
              {r.bannedAt && (
                <p className="text-muted-foreground text-xs">
                  Since {day(r.bannedAt)}: {r.banReason}
                </p>
              )}
              <SuspendForm
                key={r.bannedAt ?? "live"}
                workspaceId={r.workspaceId}
                suspended={!!r.bannedAt}
                label={r.ownerEmail ?? r.name}
              />
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
