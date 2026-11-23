import { describe, expect, it } from "vitest";
import {
  DomainError,
  hostMatchesDomain,
  normalizeDomainInput,
  originAllowed,
} from "@/lib/domains";
import {
  addDomainSchema,
  updateWidgetSchema,
  widgetFieldsSchema,
} from "@/lib/validation/widget";

describe("normalizeDomainInput", () => {
  it.each([
    ["example.com", "example.com"],
    ["  Example.COM  ", "example.com"],
    ["https://www.example.com/", "example.com"],
    ["http://example.com:8443/shop?x=1#top", "example.com"],
    ["www.example.co.uk", "example.co.uk"],
    ["shop.example.com", "shop.example.com"],
    ["https://user:pass@example.com/path", "example.com"],
    ["example.com.", "example.com"],
    ["xn--bcher-kva.example", "xn--bcher-kva.example"],
  ])("%j becomes %j", (input, expected) => {
    expect(normalizeDomainInput(input)).toBe(expected);
  });

  it.each([
    "",
    "   ",
    "localhost",
    "http://localhost:3000",
    "foo.localhost",
    "127.0.0.1",
    "10.0.0.1",
    "[::1]",
    "192.168.1.1:8080",
    "intranet",
    "*.example.com",
    "exa mple.com",
    "-bad.example.com",
    "bad-.example.com",
    "under_score.example.com",
    "example.c",
    "example..com",
    "a".repeat(64) + ".com",
    "x".repeat(300),
    "javascript:alert(1)",
  ])("rejects %j", (input) => {
    expect(() => normalizeDomainInput(input)).toThrow(DomainError);
  });
});

describe("hostMatchesDomain", () => {
  it("matches the domain itself and its subdomains", () => {
    expect(hostMatchesDomain("example.com", "example.com")).toBe(true);
    expect(hostMatchesDomain("www.example.com", "example.com")).toBe(true);
    expect(hostMatchesDomain("a.b.example.com", "example.com")).toBe(true);
    expect(hostMatchesDomain("EXAMPLE.com.", "example.com")).toBe(true);
  });

  it("does NOT match look-alike or parent domains", () => {
    expect(hostMatchesDomain("evilexample.com", "example.com")).toBe(false);
    expect(hostMatchesDomain("example.com.evil.com", "example.com")).toBe(false);
    expect(hostMatchesDomain("notexample.com", "example.com")).toBe(false);
    expect(hostMatchesDomain("com", "example.com")).toBe(false);
    expect(hostMatchesDomain("example.com", "shop.example.com")).toBe(false);
  });
});

describe("originAllowed", () => {
  const domains = ["example.com", "shop.test"];

  it("allows listed domains and their subdomains over http or https", () => {
    expect(originAllowed("https://example.com", domains)).toBe(true);
    expect(originAllowed("https://www.example.com", domains)).toBe(true);
    expect(originAllowed("http://blog.example.com:8080", domains)).toBe(true);
    expect(originAllowed("https://shop.test", domains)).toBe(true);
  });

  it.each([
    "https://evilexample.com",
    "https://example.com.evil.com",
    "https://evil.com",
    "https://example.com@evil.com", // userinfo trick: the real host is evil.com
    "https://evil.com#.example.com",
    "https://evil.com/.example.com",
    "null",
    "",
    "not a url",
    "ftp://example.com",
    "javascript://example.com",
    "https://example.com/path", // a browser Origin never has a path
    "https://user:pw@example.com",
    "https://example.com?x=1",
  ])("rejects origin %j", (origin) => {
    expect(originAllowed(origin, domains)).toBe(false);
  });

  it("rejects a missing origin", () => {
    expect(originAllowed(null, domains)).toBe(false);
    expect(originAllowed(undefined, domains)).toBe(false);
  });

  it("rejects everything when the list is empty (the owner must add a domain first)", () => {
    expect(originAllowed("https://example.com", [])).toBe(false);
  });

  it("allows localhost only when explicitly enabled (local development)", () => {
    for (const o of [
      "http://localhost:3000",
      "http://127.0.0.1:4000",
      "http://[::1]:5000",
      "http://app.localhost:3000",
    ]) {
      expect(originAllowed(o, domains)).toBe(false);
      expect(originAllowed(o, domains, { allowLocalhost: true })).toBe(true);
    }
    // enabling localhost does not open up other hosts
    expect(originAllowed("https://evil.com", domains, { allowLocalhost: true })).toBe(
      false,
    );
  });
});

describe("widget validation", () => {
  const valid = {
    title: "Chat with us",
    accent_color: "#3978F6",
    position: "right" as const,
    welcome_message: "Hi!",
    input_placeholder: "Ask…",
    suggested_questions: ["Do you deliver?"],
  };

  it("accepts valid settings and trims text", () => {
    expect(widgetFieldsSchema.parse({ ...valid, title: "  Hello  " }).title).toBe(
      "Hello",
    );
  });

  it.each([
    { accent_color: "red" },
    { accent_color: "#12345" },
    { accent_color: "#GGGGGG" },
    { accent_color: "javascript:alert(1)" },
    { position: "top" },
    { title: "" },
    { title: "x".repeat(61) },
    { welcome_message: "x".repeat(301) },
    { suggested_questions: ["a", "b", "c", "d"] },
    { suggested_questions: [""] },
    { suggested_questions: ["x".repeat(101)] },
    { suggested_questions: "not an array" },
  ])("rejects %j", (bad) => {
    expect(widgetFieldsSchema.safeParse({ ...valid, ...bad }).success).toBe(false);
  });

  it("PATCH changes only what was sent and rejects an empty body", () => {
    expect(updateWidgetSchema.parse({ position: "left" })).toEqual({ position: "left" });
    expect(updateWidgetSchema.safeParse({}).success).toBe(false);
  });

  it("domain input needs a value", () => {
    expect(addDomainSchema.safeParse({ domain: "  " }).success).toBe(false);
    expect(addDomainSchema.parse({ domain: " example.com " }).domain).toBe("example.com");
  });
});
