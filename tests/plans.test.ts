import { describe, expect, it } from "vitest";
import {
  PLANS,
  PLAN_IDS,
  billingPeriod,
  effectivePlan,
  planById,
  usageLevel,
  type SubscriptionLike,
} from "@/lib/plans";

const NOW = new Date("2026-03-15T12:00:00Z");
const sub = (o: Partial<SubscriptionLike> = {}): SubscriptionLike => ({
  plan: "starter",
  status: "active",
  current_period_start: "2026-03-10T00:00:00Z",
  current_period_end: "2026-04-10T00:00:00Z",
  ...o,
});

describe("plan table", () => {
  it("matches the proposed pricing and grows with every tier", () => {
    expect(PLANS.free).toMatchObject({ monthlyMessages: 150, dailyPerAssistant: 20 });
    expect(PLANS.starter).toMatchObject({
      monthlyMessages: 1000,
      dailyPerAssistant: 100,
    });
    const ids = PLAN_IDS;
    for (let i = 1; i < ids.length; i++) {
      const lo = PLANS[ids[i - 1]!];
      const hi = PLANS[ids[i]!];
      expect(hi.monthlyMessages).toBeGreaterThan(lo.monthlyMessages);
      expect(hi.assistants).toBeGreaterThan(lo.assistants);
      expect(hi.sourcesPerAssistant).toBeGreaterThan(lo.sourcesPerAssistant);
      expect(hi.domainsPerAssistant).toBeGreaterThanOrEqual(lo.domainsPerAssistant);
    }
  });

  it("annual price is ten months of the monthly price", () => {
    for (const p of Object.values(PLANS))
      expect(p.priceAnnualUsd).toBe(p.priceMonthlyUsd * 10);
  });
});

describe("planById", () => {
  it("falls back to Free for anything unknown, never to a paid plan", () => {
    for (const bad of [null, undefined, "", "enterprise", "__proto__", "constructor"]) {
      expect(planById(bad).id).toBe("free");
    }
    expect(planById("growth").id).toBe("growth");
  });
});

describe("effectivePlan", () => {
  it("is Free with no subscription", () => {
    expect(effectivePlan(null, NOW).id).toBe("free");
  });
  it("grants the paid plan while active or trialing and inside the period", () => {
    expect(effectivePlan(sub(), NOW).id).toBe("starter");
    expect(effectivePlan(sub({ status: "trialing" }), NOW).id).toBe("starter");
  });
  it("is Free when past due, canceled, or the period has ended", () => {
    expect(effectivePlan(sub({ status: "past_due" }), NOW).id).toBe("free");
    expect(effectivePlan(sub({ status: "canceled" }), NOW).id).toBe("free");
    expect(
      effectivePlan(sub({ current_period_end: "2026-03-15T12:00:00Z" }), NOW).id,
    ).toBe("free");
  });
  it("treats a manually granted plan with no period end as active", () => {
    expect(
      effectivePlan(sub({ current_period_start: null, current_period_end: null }), NOW)
        .id,
    ).toBe("starter");
  });
});

describe("billingPeriod", () => {
  it("uses the UTC calendar month on Free", () => {
    const p = billingPeriod(null, NOW);
    expect(p.start.toISOString()).toBe("2026-03-01T00:00:00.000Z");
    expect(p.end.toISOString()).toBe("2026-04-01T00:00:00.000Z");
  });
  it("rolls over the year", () => {
    const p = billingPeriod(null, new Date("2026-12-31T23:59:59Z"));
    expect(p.end.toISOString()).toBe("2027-01-01T00:00:00.000Z");
  });
  it("uses the subscription period on a paid plan", () => {
    const p = billingPeriod(sub(), NOW);
    expect(p.start.toISOString()).toBe("2026-03-10T00:00:00.000Z");
    expect(p.end.toISOString()).toBe("2026-04-10T00:00:00.000Z");
  });
  it("falls back to the calendar month for a lapsed subscription", () => {
    const p = billingPeriod(sub({ status: "canceled" }), NOW);
    expect(p.start.toISOString()).toBe("2026-03-01T00:00:00.000Z");
  });
});

describe("usageLevel", () => {
  it("is ok below 80%, warns from 80%, blocks at 100%", () => {
    expect(usageLevel(119, 150)).toBe("ok");
    expect(usageLevel(120, 150)).toBe("warn");
    expect(usageLevel(149, 150)).toBe("warn");
    expect(usageLevel(150, 150)).toBe("limit");
    expect(usageLevel(500, 150)).toBe("limit");
  });
  it("blocks when the limit is zero", () => {
    expect(usageLevel(0, 0)).toBe("limit");
  });
});
