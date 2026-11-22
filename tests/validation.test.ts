import { describe, expect, it } from "vitest";
import {
  createAssistantSchema,
  listQuerySchema,
  updateAssistantSchema,
} from "@/lib/validation/assistants";
import { createWorkspaceSchema } from "@/lib/validation/workspaces";

describe("assistant schemas", () => {
  it("applies defaults on create", () => {
    const v = createAssistantSchema.parse({ name: "  Bot " });
    expect(v).toMatchObject({ name: "Bot", language: "en", business_description: "" });
  });
  it("rejects empty name", () => {
    expect(createAssistantSchema.safeParse({ name: "  " }).success).toBe(false);
  });
  it("PATCH does not inject defaults", () => {
    expect(updateAssistantSchema.parse({ status: "paused" })).toEqual({
      status: "paused",
    });
  });
  it("PATCH rejects empty body and bad status", () => {
    expect(updateAssistantSchema.safeParse({}).success).toBe(false);
    expect(updateAssistantSchema.safeParse({ status: "deleted" }).success).toBe(false);
  });
  it("list query is bounded", () => {
    expect(listQuerySchema.parse({}).limit).toBe(20);
    expect(listQuerySchema.safeParse({ limit: 1000 }).success).toBe(false);
  });
});

describe("workspace schema", () => {
  it("normalises website and allows empty", () => {
    expect(
      createWorkspaceSchema.parse({ name: "A", website_url: "example.com" }).website_url,
    ).toBe("https://example.com");
    expect(
      createWorkspaceSchema.parse({ name: "A", website_url: "" }).website_url,
    ).toBeNull();
  });
  it("rejects non-http schemes and junk", () => {
    expect(
      createWorkspaceSchema.safeParse({ name: "A", website_url: "javascript:alert(1)" })
        .success,
    ).toBe(false);
    expect(
      createWorkspaceSchema.safeParse({ name: "A", website_url: "ftp://x.com" }).success,
    ).toBe(false);
  });
});
