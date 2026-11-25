import { AlertTriangle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { WorkspacePlanState } from "@/server/services/plans";

function formatDate(d: Date) {
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

/** Shown on the Assistants and Usage pages once 80% of the monthly answers are used. */
export function AllowanceBanner({ state }: { state: WorkspacePlanState }) {
  const { level, used, limit } = state.messages;
  if (level === "ok") return null;
  const reached = level === "limit";
  return (
    <div
      role={reached ? "alert" : "status"}
      className={cn(
        "rounded-card mb-6 flex gap-3 border p-4 text-sm",
        reached ? "border-danger/40" : "border-border bg-surface-muted",
      )}
    >
      <AlertTriangle
        className={cn("mt-0.5 size-4 shrink-0", reached && "text-danger")}
        aria-hidden
      />
      <div>
        <p className="font-medium">
          {reached
            ? "You have used all your answers for this period"
            : `You have used ${formatNumber(used)} of ${formatNumber(limit)} answers`}
        </p>
        <p className="text-muted-foreground mt-1">
          {reached
            ? `Visitors now see your fallback message instead of an AI answer until ${formatDate(state.period.end)}. `
            : `Your allowance renews on ${formatDate(state.period.end)}. `}
          Paid plans with higher limits are coming soon.
        </p>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium tabular-nums">{value}</dd>
    </div>
  );
}

/** The current plan, this period's allowance as a labelled bar, and what the plan includes. */
export function PlanSummary({
  state,
  assistantsUsed,
  assistantsLimit,
}: {
  state: WorkspacePlanState;
  assistantsUsed: number;
  /** Infinity for admins. */
  assistantsLimit: number;
}) {
  const { plan, messages, period } = state;
  const pct = Math.min(
    100,
    Math.round((messages.used / Math.max(1, messages.limit)) * 100),
  );

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">Your plan</h2>
        <Badge tone="primary">{plan.name}</Badge>
      </div>

      <div className="mt-4">
        <div className="flex items-baseline justify-between gap-4 text-sm">
          <span className="font-medium">Answers this period</span>
          <span className="text-muted-foreground tabular-nums">
            {formatNumber(messages.used)} of {formatNumber(messages.limit)} ({pct}%)
          </span>
        </div>
        <div
          role="progressbar"
          aria-label="Answers used this period"
          aria-valuemin={0}
          aria-valuemax={messages.limit}
          aria-valuenow={Math.min(messages.used, messages.limit)}
          className="bg-surface-muted mt-2 h-2 overflow-hidden rounded-full"
        >
          <div
            className={cn(
              "h-full rounded-full",
              messages.level === "limit"
                ? "bg-danger"
                : messages.level === "warn"
                  ? "bg-foreground"
                  : "bg-primary",
            )}
            style={{ width: `${pct}%` }}
          />
        </div>
        <p className="text-muted-foreground mt-2 text-xs">
          {formatDate(period.start)} to {formatDate(new Date(period.end.getTime() - 1))}.
          Only replies that used the AI model count; greetings and replies where nothing
          was found are free.
        </p>
      </div>

      <dl className="divide-border mt-4 divide-y border-t">
        <Row
          label="Assistants"
          value={
            Number.isFinite(assistantsLimit)
              ? `${assistantsUsed} of ${assistantsLimit}`
              : `${assistantsUsed} (no limit)`
          }
        />
        <Row label="Sources per assistant" value={String(plan.sourcesPerAssistant)} />
        <Row label="Websites per assistant" value={String(plan.domainsPerAssistant)} />
        <Row
          label="Answers per assistant per day"
          value={formatNumber(plan.dailyPerAssistant)}
        />
      </dl>
    </Card>
  );
}
