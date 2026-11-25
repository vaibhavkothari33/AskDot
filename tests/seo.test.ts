import { describe, expect, it } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { FAQ_ITEMS } from "@/components/marketing/faq";
import { PRIVATE_ROBOTS, SEO, jsonLdScript, landingJsonLd, siteUrl } from "@/lib/seo";

describe("siteUrl", () => {
  it("is the origin only: no path, no trailing slash", () => {
    expect(siteUrl("https://askdot.example/")).toBe("https://askdot.example");
    expect(siteUrl("https://askdot.example/some/path?x=1")).toBe(
      "https://askdot.example",
    );
    expect(siteUrl("  https://askdot.example  ")).toBe("https://askdot.example");
  });

  it("falls back to localhost when unset or invalid, instead of crashing the build", () => {
    expect(siteUrl("")).toBe("http://localhost:3000");
    expect(siteUrl(undefined)).toBe("http://localhost:3000");
    expect(siteUrl("not a url")).toBe("http://localhost:3000");
  });
});

describe("search result copy", () => {
  it("has a title and description that fit in a search result", () => {
    expect(SEO.title.length).toBeLessThanOrEqual(62);
    expect(SEO.title.length).toBeGreaterThanOrEqual(30);
    expect(SEO.description.length).toBeLessThanOrEqual(160);
    expect(SEO.description.length).toBeGreaterThanOrEqual(110);
  });
});

describe("jsonLdScript", () => {
  it("cannot be broken out of its script tag", () => {
    const out = jsonLdScript({ text: "</script><script>alert(1)</script>" });
    expect(out).not.toContain("<");
    expect(JSON.parse(out).text).toBe("</script><script>alert(1)</script>");
  });

  it("escapes the line separators that break JavaScript parsers", () => {
    const sep = String.fromCharCode(0x2028, 0x2029);
    const out = jsonLdScript({ text: `a${sep}b` });
    expect(out).not.toContain(String.fromCharCode(0x2028));
    expect(out).not.toContain(String.fromCharCode(0x2029));
    expect(JSON.parse(out).text).toBe(`a${sep}b`);
  });
});

describe("landing structured data", () => {
  const qa = FAQ_ITEMS.map(({ q, a }) => ({ q, a }));
  const data = landingJsonLd(qa, "https://askdot.example");
  const byType = (t: string) =>
    data["@graph"].find((n) => n["@type"] === t) as Record<string, unknown>;

  it("describes the site, the software and the FAQ", () => {
    expect(data["@context"]).toBe("https://schema.org");
    expect(data["@graph"].map((n) => n["@type"])).toEqual([
      "WebSite",
      "SoftwareApplication",
      "FAQPage",
    ]);
  });

  it("uses the public address for its ids and urls", () => {
    expect(byType("WebSite").url).toBe("https://askdot.example/");
    expect(byType("SoftwareApplication")["@id"]).toBe("https://askdot.example/#software");
  });

  it("lists exactly the questions that are visible on the page", () => {
    const entities = (byType("FAQPage").mainEntity as { name: string }[]).map(
      (e) => e.name,
    );
    expect(entities).toEqual(FAQ_ITEMS.map((i) => i.q));
    expect(entities.length).toBeGreaterThan(0);
  });

  it("does not invent claims it cannot back up: no price, no ratings", () => {
    const text = JSON.stringify(data);
    expect(text).not.toMatch(/aggregateRating|ratingValue|"offers"|"price"/);
  });

  it("survives serialisation", () => {
    expect(() => JSON.parse(jsonLdScript(data))).not.toThrow();
  });
});

describe("robots.txt", () => {
  const r = robots();
  const rule = (Array.isArray(r.rules) ? r.rules[0] : r.rules) as {
    allow: string;
    disallow: string[];
  };

  it("keeps the signed-in app and the APIs away from crawlers", () => {
    for (const p of ["/api/", "/auth/", "/dashboard", "/admin", "/onboarding"]) {
      expect(rule.disallow).toContain(p);
    }
  });

  it("leaves the public pages open and points at the sitemap", () => {
    expect(rule.allow).toBe("/");
    expect(rule.disallow).not.toContain("/");
    expect(String(r.sitemap)).toMatch(/\/sitemap\.xml$/);
  });
});

describe("sitemap.xml", () => {
  const entries = sitemap();

  it("lists the public pages and not the private or sign-in pages", () => {
    expect(entries.map((e) => new URL(e.url).pathname)).toEqual([
      "/",
      "/docs",
      "/privacy",
      "/terms",
    ]);
    for (const e of entries)
      expect(e.url).not.toMatch(/dashboard|admin|onboarding|login|api/);
  });

  it("does not fake a modification date", () => {
    for (const e of entries) expect(e.lastModified).toBeUndefined();
  });
});

describe("private pages", () => {
  it("are marked noindex and nofollow", () => {
    expect(PRIVATE_ROBOTS.index).toBe(false);
    expect(PRIVATE_ROBOTS.follow).toBe(false);
  });
});
