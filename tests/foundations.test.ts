import { describe, expect, it, vi } from "vitest";
import { cn } from "@/lib/utils";
import { AppError, toApiError } from "@/lib/errors";
import { parseClientEnv } from "@/lib/env/client";
import { getServerEnv } from "@/lib/env/server";

describe("cn", () => {
  it("merges and dedupes tailwind classes", () => {
    expect(cn("px-2", false, "px-4")).toBe("px-4");
  });
});

describe("errors", () => {
  it("maps AppError to status and body", () => {
    const { status, body } = toApiError(new AppError("not_found", "Nope"), "req1");
    expect(status).toBe(404);
    expect(body.error).toMatchObject({ code: "not_found", requestId: "req1" });
  });
  it("hides unknown error details", () => {
    const { status, body } = toApiError(new Error("db password leaked"));
    expect(status).toBe(500);
    expect(JSON.stringify(body)).not.toContain("password");
  });
});

describe("env", () => {
  const base = {
    NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon",
  };
  it("accepts minimal client env", () => {
    expect(parseClientEnv(base).NEXT_PUBLIC_SUPABASE_URL).toBe(
      base.NEXT_PUBLIC_SUPABASE_URL,
    );
  });
  it("rejects missing Supabase vars", () => {
    expect(() => parseClientEnv({})).toThrow(/NEXT_PUBLIC_SUPABASE_URL/);
  });
  it("rejects Supabase URL with a path", () => {
    expect(() =>
      parseClientEnv({
        ...base,
        NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co/rest/v1/",
      }),
    ).toThrow(/NEXT_PUBLIC_SUPABASE_URL/);
  });
  it("rejects invalid client URL", () => {
    expect(() => parseClientEnv({ ...base, NEXT_PUBLIC_APP_URL: "not-a-url" })).toThrow(
      /NEXT_PUBLIC_APP_URL/,
    );
  });
  it("fails fast on missing server secrets", () => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    expect(() => getServerEnv()).toThrow(/SUPABASE_SERVICE_ROLE_KEY/);
    vi.unstubAllEnvs();
  });
});
