import { describe, expect, it } from "vitest";
import { accountFlags } from "@/lib/admin-flags";
import { PLANS } from "@/lib/plans";
import { isMissingMigration, isWorkspaceBanned } from "@/server/repositories/moderation";

const quiet = {
  assistants: 1,
  sources: 2,
  answersMonth: 3,
  answersDay: 1,
  conversationsDay: 2,
};
const labels = (u: Partial<typeof quiet>) =>
  accountFlags({ ...quiet, ...u }, PLANS.free).map((f) => f.label);

describe("accountFlags", () => {
  it("says nothing about a quiet account", () => {
    expect(labels({})).toEqual([]);
  });

  it("flags monthly and daily limits", () => {
    expect(labels({ answersMonth: 120 })).toEqual(["Near monthly limit"]);
    expect(labels({ answersMonth: 150 })).toEqual(["Monthly limit reached"]);
    expect(labels({ answersDay: 20 })).toEqual(["Daily cap hit"]);
  });

  it("flags automated-looking traffic and over-quota resources", () => {
    expect(labels({ conversationsDay: 61 })).toEqual(["Unusual traffic"]);
    expect(labels({ assistants: 2 })).toContain("Too many assistants");
    expect(labels({ sources: 6 })).toEqual(["Too many sources"]);
  });
});

/** Just enough of the Supabase query chain for the ban lookup. */
const db = (result: { data: unknown; error: { code: string } | null }) =>
  ({
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => result }) }),
    }),
  }) as never;

describe("isWorkspaceBanned", () => {
  it("reads the ban row", async () => {
    expect(
      await isWorkspaceBanned(db({ data: { workspace_id: "w" }, error: null }), "w"),
    ).toBe(true);
    expect(await isWorkspaceBanned(db({ data: null, error: null }), "w")).toBe(false);
  });

  it("keeps the app working before the migration is run", async () => {
    const missing = db({ data: null, error: { code: "PGRST205" } });
    expect(await isWorkspaceBanned(missing, "w")).toBe(false);
    expect(isMissingMigration({ code: "42P01" })).toBe(true);
  });

  it("never treats another database error as not banned", async () => {
    const broken = db({ data: null, error: { code: "57014" } });
    await expect(isWorkspaceBanned(broken, "w")).rejects.toBeTruthy();
  });
});
