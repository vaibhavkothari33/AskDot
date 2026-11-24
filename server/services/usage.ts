import "server-only";
import type { WorkspaceContext } from "@/lib/auth/session";
import { usageDaily, type DailyUsageRow } from "@/server/repositories/usage";

type Ctx = Pick<WorkspaceContext, "db" | "workspace">;

export interface UsageOverview {
  days: number;
  from: string;
  to: string;
  totals: {
    answers: number;
    countedAnswers: number;
    fallbacks: number;
    /** Share of answers that used the owner's fallback message (0 to 1). null when there are none. */
    fallbackRate: number | null;
    promptTokens: number;
    completionTokens: number;
    costUsd: number;
  };
  daily: {
    day: string;
    answers: number;
    countedAnswers: number;
    fallbacks: number;
    costUsd: number;
  }[];
}

/** Pure: fills missing days with zeros and totals the rest. Days are UTC. */
export function summarizeUsage(rows: DailyUsageRow[], from: Date, days: number) {
  const byDay = new Map(rows.map((r) => [r.day, r]));
  const daily: UsageOverview["daily"] = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(
      Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate() + i),
    );
    const key = d.toISOString().slice(0, 10);
    const r = byDay.get(key);
    daily.push({
      day: key,
      answers: r?.answers ?? 0,
      countedAnswers: r?.counted_answers ?? 0,
      fallbacks: r?.fallbacks ?? 0,
      costUsd: r?.cost_usd ?? 0,
    });
  }
  const sum = (f: (r: DailyUsageRow) => number) => rows.reduce((a, r) => a + f(r), 0);
  const answers = sum((r) => r.answers);
  const fallbacks = sum((r) => r.fallbacks);
  return {
    totals: {
      answers,
      countedAnswers: sum((r) => r.counted_answers),
      fallbacks,
      fallbackRate: answers === 0 ? null : fallbacks / answers,
      promptTokens: sum((r) => r.prompt_tokens),
      completionTokens: sum((r) => r.completion_tokens),
      costUsd: Math.round(sum((r) => r.cost_usd) * 1e6) / 1e6,
    },
    daily,
  };
}

/** Usage for the signed-in user's workspace over the last `days` UTC days, including today. */
export async function getUsageOverview(
  ctx: Ctx,
  days = 30,
  now: Date = new Date(),
): Promise<UsageOverview> {
  const end = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1),
  );
  const from = new Date(end.getTime() - days * 86_400_000);
  const rows = await usageDaily(ctx.db, ctx.workspace.id, from, end);
  return {
    days,
    from: from.toISOString(),
    to: end.toISOString(),
    ...summarizeUsage(rows, from, days),
  };
}
