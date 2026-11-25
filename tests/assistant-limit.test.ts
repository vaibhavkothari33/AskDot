import { describe, expect, it } from "vitest";
import { assistantLimit, MAX_ASSISTANTS_PER_ACCOUNT, PLANS } from "@/lib/plans";

describe("assistantLimit", () => {
  it("never gives an ordinary account more than two, whatever its plan", () => {
    expect(MAX_ASSISTANTS_PER_ACCOUNT).toBe(2);
    for (const plan of Object.values(PLANS)) {
      expect(assistantLimit(plan, false)).toBeLessThanOrEqual(2);
    }
    expect(assistantLimit(PLANS.scale, false)).toBe(2);
  });

  it("keeps a smaller plan limit", () => {
    expect(assistantLimit(PLANS.free, false)).toBe(PLANS.free.assistants);
  });

  it("does not limit admins", () => {
    expect(assistantLimit(PLANS.free, true)).toBe(Number.POSITIVE_INFINITY);
  });
});
