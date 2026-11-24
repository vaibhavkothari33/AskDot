import { describe, expect, it } from "vitest";
import { summarizeUsage } from "@/server/services/usage";
import type { DailyUsageRow } from "@/server/repositories/usage";

const row = (day: string, o: Partial<DailyUsageRow> = {}): DailyUsageRow => ({
  day,
  answers: 0,
  counted_answers: 0,
  fallbacks: 0,
  prompt_tokens: 0,
  completion_tokens: 0,
  cost_usd: 0,
  ...o,
});

describe("summarizeUsage", () => {
  const from = new Date("2026-03-01T00:00:00Z");

  it("fills days with no activity with zeros, in order", () => {
    const r = summarizeUsage([row("2026-03-03", { answers: 2 })], from, 4);
    expect(r.daily.map((d) => d.day)).toEqual([
      "2026-03-01",
      "2026-03-02",
      "2026-03-03",
      "2026-03-04",
    ]);
    expect(r.daily.map((d) => d.answers)).toEqual([0, 0, 2, 0]);
  });

  it("totals tokens, cost and the fallback rate", () => {
    const r = summarizeUsage(
      [
        row("2026-03-01", {
          answers: 6,
          counted_answers: 5,
          fallbacks: 1,
          prompt_tokens: 1000,
          completion_tokens: 100,
          cost_usd: 0.001,
        }),
        row("2026-03-02", {
          answers: 4,
          counted_answers: 4,
          fallbacks: 1,
          prompt_tokens: 500,
          completion_tokens: 50,
          cost_usd: 0.0005,
        }),
      ],
      from,
      2,
    );
    expect(r.totals).toMatchObject({
      answers: 10,
      countedAnswers: 9,
      fallbacks: 2,
      fallbackRate: 0.2,
      promptTokens: 1500,
      completionTokens: 150,
      costUsd: 0.0015,
    });
  });

  it("has no fallback rate when there are no answers", () => {
    expect(summarizeUsage([], from, 3).totals.fallbackRate).toBeNull();
  });
});
