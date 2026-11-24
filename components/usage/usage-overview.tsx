import { Card } from "@/components/ui/card";
import { formatNumber, formatPercent, formatUsd } from "@/lib/format";
import type { UsageOverview } from "@/server/services/usage";

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card className="p-4 sm:p-5">
      <p className="text-muted-foreground text-sm">{label}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
      {hint && <p className="text-muted-foreground mt-1 text-xs">{hint}</p>}
    </Card>
  );
}

/** Totals plus a simple per-day bar chart. The table below the chart is the accessible version of it. */
export function UsageOverviewView({ usage }: { usage: UsageOverview }) {
  const { totals, daily } = usage;
  const max = Math.max(1, ...daily.map((d) => d.answers));

  return (
    <div className="space-y-8">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label="Answers"
          value={formatNumber(totals.answers)}
          hint={`${formatNumber(totals.countedAnswers)} used the AI model`}
        />
        <Stat
          label="Fallback rate"
          value={formatPercent(totals.fallbackRate)}
          hint={`${formatNumber(totals.fallbacks)} could not be answered`}
        />
        <Stat
          label="Tokens"
          value={formatNumber(totals.promptTokens + totals.completionTokens)}
          hint={`${formatNumber(totals.promptTokens)} in, ${formatNumber(totals.completionTokens)} out`}
        />
        <Stat label="Estimated AI cost" value={formatUsd(totals.costUsd)} />
      </div>

      <section aria-labelledby="daily-heading">
        <h2 id="daily-heading" className="mb-3 text-base font-semibold">
          Answers per day
        </h2>
        <Card className="p-4 sm:p-5">
          <div
            className="flex h-40 items-end gap-1"
            role="img"
            aria-label={`Bar chart of answers per day over the last ${usage.days} days`}
          >
            {daily.map((d) => (
              <div
                key={d.day}
                title={`${d.day}: ${d.answers} answers`}
                className="bg-primary/80 min-h-px flex-1 rounded-t-sm"
                style={{ height: `${(d.answers / max) * 100}%` }}
              />
            ))}
          </div>
          <div className="text-muted-foreground mt-2 flex justify-between text-xs">
            <span>{daily[0]?.day}</span>
            <span>{daily.at(-1)?.day}</span>
          </div>
        </Card>
      </section>

      <details className="border-border bg-surface rounded-[14px] border">
        <summary className="cursor-pointer px-4 py-3 text-sm font-medium sm:px-5">
          Daily numbers
        </summary>
        <div className="overflow-x-auto px-4 pb-4 sm:px-5">
          <table className="w-full text-left text-sm">
            <thead className="text-muted-foreground text-xs">
              <tr>
                <th className="py-2 pr-4 font-medium">Day (UTC)</th>
                <th className="py-2 pr-4 font-medium">Answers</th>
                <th className="py-2 pr-4 font-medium">Fallbacks</th>
                <th className="py-2 font-medium">Cost</th>
              </tr>
            </thead>
            <tbody className="divide-border divide-y tabular-nums">
              {[...daily].reverse().map((d) => (
                <tr key={d.day}>
                  <td className="py-2 pr-4">{d.day}</td>
                  <td className="py-2 pr-4">{d.answers}</td>
                  <td className="py-2 pr-4">{d.fallbacks}</td>
                  <td className="py-2">{formatUsd(d.costUsd)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
