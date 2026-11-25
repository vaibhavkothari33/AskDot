/**
 * Plans and their limits. Numbers come from docs/pricing.md (a proposal: change them here,
 * not at call sites). Pure and client-safe: no database access, no secrets.
 */

export type PlanId = "free" | "starter" | "growth" | "scale";

export interface Plan {
  id: PlanId;
  name: string;
  priceMonthlyUsd: number;
  priceAnnualUsd: number;
  /** Answers per billing period. Only replies that called the AI model count. */
  monthlyMessages: number;
  /** Per assistant, per UTC day. Protects the owner from a single noisy website. */
  dailyPerAssistant: number;
  assistants: number;
  sourcesPerAssistant: number;
  domainsPerAssistant: number;
  /** "Powered by" line in the widget. Not yet switchable by owners. */
  brandingRequired: boolean;
}

export const PLANS: Record<PlanId, Plan> = {
  free: {
    id: "free",
    name: "Free",
    priceMonthlyUsd: 0,
    priceAnnualUsd: 0,
    monthlyMessages: 150,
    dailyPerAssistant: 20,
    assistants: 1,
    sourcesPerAssistant: 5,
    domainsPerAssistant: 1,
    brandingRequired: true,
  },
  starter: {
    id: "starter",
    name: "Starter",
    priceMonthlyUsd: 19,
    priceAnnualUsd: 190,
    monthlyMessages: 1_000,
    dailyPerAssistant: 100,
    assistants: 3,
    sourcesPerAssistant: 25,
    domainsPerAssistant: 3,
    brandingRequired: true,
  },
  growth: {
    id: "growth",
    name: "Growth",
    priceMonthlyUsd: 49,
    priceAnnualUsd: 490,
    monthlyMessages: 5_000,
    dailyPerAssistant: 400,
    assistants: 10,
    sourcesPerAssistant: 50,
    domainsPerAssistant: 10,
    brandingRequired: false,
  },
  scale: {
    id: "scale",
    name: "Scale",
    priceMonthlyUsd: 129,
    priceAnnualUsd: 1_290,
    monthlyMessages: 15_000,
    dailyPerAssistant: 1_200,
    assistants: 25,
    sourcesPerAssistant: 100,
    domainsPerAssistant: 25,
    brandingRequired: false,
  },
};

export const PLAN_IDS = Object.keys(PLANS) as PlanId[];

/** Anything unknown or missing is the free plan, never an error and never an unlimited one. */
export function planById(id: string | null | undefined): Plan {
  return id && Object.prototype.hasOwnProperty.call(PLANS, id)
    ? PLANS[id as PlanId]
    : PLANS.free;
}

/** No account except an admin's may have more assistants than this, whatever its plan says. */
export const MAX_ASSISTANTS_PER_ACCOUNT = 2;

/** How many assistants this account may have. Admins (ADMIN_EMAILS) are not limited. */
export function assistantLimit(plan: Plan, isAdmin: boolean): number {
  return isAdmin
    ? Number.POSITIVE_INFINITY
    : Math.min(plan.assistants, MAX_ASSISTANTS_PER_ACCOUNT);
}

export interface SubscriptionLike {
  plan: string;
  status: string;
  current_period_start: string | null;
  current_period_end: string | null;
}

/**
 * A subscription grants its plan only while it is active (or trialing) and not past its end.
 * Everything else, including a missing row, is Free.
 */
export function effectivePlan(sub: SubscriptionLike | null, now: Date): Plan {
  if (!sub) return PLANS.free;
  if (sub.status !== "active" && sub.status !== "trialing") return PLANS.free;
  if (sub.current_period_end && new Date(sub.current_period_end) <= now)
    return PLANS.free;
  return planById(sub.plan);
}

export interface BillingPeriod {
  start: Date;
  end: Date;
}

/** Free workspaces use the UTC calendar month; paid ones use their subscription period. */
export function billingPeriod(sub: SubscriptionLike | null, now: Date): BillingPeriod {
  if (
    sub &&
    effectivePlan(sub, now).id !== "free" &&
    sub.current_period_start &&
    sub.current_period_end
  ) {
    const start = new Date(sub.current_period_start);
    const end = new Date(sub.current_period_end);
    if (start <= now && now < end) return { start, end };
  }
  return {
    start: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)),
    end: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)),
  };
}

export type UsageLevel = "ok" | "warn" | "limit";

/** 80% of the limit warns, 100% blocks (docs/pricing.md section 4). */
export function usageLevel(used: number, limit: number): UsageLevel {
  if (limit <= 0 || used >= limit) return "limit";
  return used >= limit * 0.8 ? "warn" : "ok";
}
