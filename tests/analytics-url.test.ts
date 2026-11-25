import { describe, expect, it } from "vitest";
import { publicUrl } from "@/lib/analytics-url";

describe("publicUrl", () => {
  it("drops sign-in codes, searches and fragments", () => {
    expect(publicUrl("https://a.example/auth/callback?code=secret#x")).toBe(
      "https://a.example/auth/callback",
    );
    expect(publicUrl("https://a.example/admin?q=someone@mail.example")).toBe(
      "https://a.example/admin",
    );
  });

  it("replaces record ids in the path", () => {
    expect(
      publicUrl(
        "https://a.example/dashboard/assistants/fb379bc2-f5e9-4ffc-bc4a-52cce6c13304/install",
      ),
    ).toBe("https://a.example/dashboard/assistants/[id]/install");
  });

  it("sends nothing for something that is not an address", () => {
    expect(publicUrl("not a url")).toBe("");
  });
});
