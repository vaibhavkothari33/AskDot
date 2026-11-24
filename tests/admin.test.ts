import { describe, expect, it } from "vitest";
import { isAdminUser, parseAdminEmails } from "@/lib/auth/admin-emails";
import { isPlanId } from "@/server/services/admin";

const verified = "2026-01-01T00:00:00Z";

describe("parseAdminEmails", () => {
  it("is empty (nobody) when unset or blank", () => {
    for (const v of [undefined, null, "", "   ", ",,"]) {
      expect(parseAdminEmails(v).size).toBe(0);
    }
  });

  it("splits, trims and lower-cases, ignoring things that are not emails", () => {
    const s = parseAdminEmails(" A@Example.com , b@example.com,not-an-email,, ");
    expect([...s].sort()).toEqual(["a@example.com", "b@example.com"]);
  });
});

describe("isAdminUser", () => {
  const allowed = parseAdminEmails("owner@example.com");

  it("accepts a verified, listed email in any letter case", () => {
    expect(
      isAdminUser({ email: "Owner@Example.com", email_confirmed_at: verified }, allowed),
    ).toBe(true);
  });

  it("rejects an unverified email, even if listed", () => {
    expect(
      isAdminUser({ email: "owner@example.com", email_confirmed_at: null }, allowed),
    ).toBe(false);
    expect(isAdminUser({ email: "owner@example.com" }, allowed)).toBe(false);
  });

  it("rejects everyone when the list is empty", () => {
    expect(
      isAdminUser(
        { email: "owner@example.com", email_confirmed_at: verified },
        new Set(),
      ),
    ).toBe(false);
  });

  it("matches exactly: no sub-addresses, no look-alike domains, no partial matches", () => {
    for (const email of [
      "owner+x@example.com",
      "owner@example.com.evil.example",
      "xowner@example.com",
      "owner@example.co",
      "owner@sub.example.com",
    ]) {
      expect(isAdminUser({ email, email_confirmed_at: verified }, allowed)).toBe(false);
    }
  });

  it("rejects missing users and users without an email", () => {
    expect(isAdminUser(null, allowed)).toBe(false);
    expect(isAdminUser(undefined, allowed)).toBe(false);
    expect(isAdminUser({ email: null, email_confirmed_at: verified }, allowed)).toBe(
      false,
    );
  });
});

describe("isPlanId", () => {
  it("accepts only real plans", () => {
    for (const p of ["free", "starter", "growth", "scale"])
      expect(isPlanId(p)).toBe(true);
    for (const p of ["", "enterprise", "FREE", "__proto__", "free "]) {
      expect(isPlanId(p)).toBe(false);
    }
  });
});
