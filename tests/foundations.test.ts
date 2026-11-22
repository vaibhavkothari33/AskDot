import { describe, expect, it } from "vitest";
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
  it("accepts empty client env", () => {
    expect(parseClientEnv({})).toEqual({});
  });
  it("rejects invalid client URL", () => {
    expect(() => parseClientEnv({ NEXT_PUBLIC_APP_URL: "not-a-url" })).toThrow(
      /NEXT_PUBLIC_APP_URL/,
    );
  });
  it("returns server env defaults", () => {
    expect(getServerEnv().NODE_ENV).toBeDefined();
  });
});
