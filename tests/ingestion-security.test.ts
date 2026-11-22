import { describe, expect, it } from "vitest";
import {
  BlockedUrlError,
  guardedLookup,
  isBlockedIp,
  parsePublicUrl,
} from "@/server/security/url-guard";
import { isAllowedByRobots, parseRobots } from "@/server/ingestion/crawler/robots";
import { extractHtml } from "@/server/ingestion/parsers/html";
import {
  FileValidationError,
  sanitizeFileName,
  validateUpload,
} from "@/server/security/file-validation";
import { safeFetch } from "@/server/ingestion/crawler/safe-fetch";

describe("isBlockedIp", () => {
  it.each([
    "127.0.0.1",
    "127.1.2.3",
    "10.0.0.5",
    "172.16.0.1",
    "172.31.255.255",
    "192.168.1.1",
    "169.254.169.254", // cloud metadata
    "100.64.0.1",
    "0.0.0.0",
    "224.0.0.1",
    "255.255.255.255",
    "::",
    "::1",
    "fe80::1",
    "fc00::1",
    "fd12:3456::1",
    "ff02::1",
    "::ffff:127.0.0.1", // IPv4-mapped loopback
    "::ffff:10.0.0.1",
    "::ffff:a9fe:a9fe", // 169.254.169.254, hex form
    "64:ff9b::7f00:1", // NAT64 to 127.0.0.1
    "2002:7f00:1::", // 6to4 to 127.0.0.1
    "2001:db8::1",
  ])("blocks %s", (ip) => {
    expect(isBlockedIp(ip)).toBe(true);
  });

  it.each([
    "8.8.8.8",
    "1.1.1.1",
    "93.184.216.34",
    "172.32.0.1",
    "2606:4700:4700::1111",
    "::ffff:8.8.8.8",
  ])("allows public %s", (ip) => {
    expect(isBlockedIp(ip)).toBe(false);
  });

  it("refuses anything it cannot parse", () => {
    expect(isBlockedIp("not-an-ip")).toBe(true);
    expect(isBlockedIp("1.2.3")).toBe(true);
  });
});

describe("parsePublicUrl", () => {
  it("accepts public http(s) URLs and adds https when missing", () => {
    expect(parsePublicUrl("example.com/menu#top").toString()).toBe(
      "https://example.com/menu",
    );
    expect(parsePublicUrl("http://example.com:80/x").hostname).toBe("example.com");
  });

  it.each([
    "http://localhost/",
    "http://localhost:3000/",
    "http://127.0.0.1/",
    "http://[::1]/",
    "http://169.254.169.254/latest/meta-data/",
    "http://2130706433/", // decimal form of 127.0.0.1
    "http://0x7f.0.0.1/", // hex form
    "http://017700000001/", // octal form
    "http://intranet/",
    "http://printer.local/",
    "http://db.internal/",
    "http://user:pass@example.com/",
    "http://example.com:8080/",
    "ftp://example.com/",
    "file:///etc/passwd",
    "javascript:alert(1)",
    "gopher://example.com/",
    "",
  ])("rejects %s", (url) => {
    expect(() => parsePublicUrl(url)).toThrow(BlockedUrlError);
  });
});

describe("safeFetch (blocked destinations)", () => {
  it("refuses a loopback address without connecting", async () => {
    await expect(safeFetch("http://127.0.0.1/")).rejects.toThrow(/can't be used/i);
  });
  it("refuses localhost by name", async () => {
    await expect(safeFetch("http://localhost/")).rejects.toThrow(/can't be used/i);
  });
});

describe("guardedLookup (connect-time DNS check)", () => {
  it("refuses names that resolve to loopback, which is what defeats DNS rebinding", async () => {
    const err = await new Promise<NodeJS.ErrnoException | null>((resolve) => {
      guardedLookup("localhost", {}, (e) => resolve(e));
    });
    expect(err).not.toBeNull();
    expect(err?.code).toBe("EBLOCKED");
  });
});

describe("robots.txt", () => {
  const txt = `
User-agent: *
Disallow: /private/
Allow: /private/public.html
Disallow: /*.pdf$

User-agent: PebbleBot
Disallow: /secret
`;
  it("prefers a group that names our token", () => {
    const rules = parseRobots(txt, "PebbleBot");
    expect(isAllowedByRobots(rules, "/secret/page")).toBe(false);
    expect(isAllowedByRobots(rules, "/private/x")).toBe(true); // the * group does not apply
  });

  it("applies the * group otherwise, longest match wins, wildcards and anchors work", () => {
    const rules = parseRobots(txt, "OtherBot");
    expect(isAllowedByRobots(rules, "/private/a")).toBe(false);
    expect(isAllowedByRobots(rules, "/private/public.html")).toBe(true);
    expect(isAllowedByRobots(rules, "/files/a.pdf")).toBe(false);
    expect(isAllowedByRobots(rules, "/files/a.pdf?x=1")).toBe(true); // $ anchors the end
    expect(isAllowedByRobots(rules, "/about")).toBe(true);
  });

  it("treats an empty Disallow as allow-all", () => {
    expect(
      isAllowedByRobots(parseRobots("User-agent: *\nDisallow:", "X"), "/anything"),
    ).toBe(true);
  });
});

describe("extractHtml", () => {
  const html = `<!doctype html><html><head>
    <title>Larkspur Bakery | Cakes</title>
    <link rel="canonical" href="/cakes">
    <script>alert('x')</script><style>.a{}</style></head>
    <body><nav>Home About Contact</nav>
    <main><h1>Cakes</h1><p>We bake gluten-free cakes. Order with three days' notice.</p>
    <ul><li>Chocolate</li><li>Lemon</li></ul>
    <p>${"Delivery is available within five miles of the shop. ".repeat(6)}</p></main>
    <footer>© Larkspur</footer></body></html>`;

  it("extracts title, canonical and readable text without chrome or scripts", () => {
    const page = extractHtml(html, "https://larkspur.example/cakes?utm=1");
    expect(page.title).toBe("Larkspur Bakery | Cakes");
    expect(page.canonicalUrl).toBe("https://larkspur.example/cakes");
    expect(page.text).toContain("gluten-free cakes");
    expect(page.text).toContain("- Chocolate");
    expect(page.text).not.toContain("alert");
    expect(page.text).not.toContain("Home About Contact");
    expect(page.text).not.toContain("© Larkspur");
    expect(page.noindex).toBe(false);
  });

  it("ignores a canonical URL on another host", () => {
    const page = extractHtml(
      `<html><head><link rel="canonical" href="https://evil.example/x"></head><body>hi</body></html>`,
      "https://larkspur.example/a",
    );
    expect(page.canonicalUrl).toBeNull();
  });

  it("detects noindex", () => {
    const page = extractHtml(
      `<html><head><meta name="robots" content="noindex, nofollow"></head><body>x</body></html>`,
      "https://a.example/",
    );
    expect(page.noindex).toBe(true);
  });
});

describe("validateUpload", () => {
  const pdfHead = new TextEncoder().encode("%PDF-1.7\n%âãÏÓ");
  const txtHead = new TextEncoder().encode("Opening hours: 9 to 5");

  it("accepts a real PDF and a plain text file", () => {
    expect(
      validateUpload({
        fileName: "menu.PDF",
        mimeType: "application/pdf",
        size: 1000,
        head: pdfHead,
      }).kind,
    ).toBe("pdf");
    expect(
      validateUpload({
        fileName: "faq.txt",
        mimeType: "text/plain; charset=utf-8",
        size: 20,
        head: txtHead,
      }).kind,
    ).toBe("txt");
  });

  it("rejects a renamed executable (extension and MIME lie, signature does not)", () => {
    const exe = new TextEncoder().encode("MZ\x90\x00\x03");
    expect(() =>
      validateUpload({
        fileName: "menu.pdf",
        mimeType: "application/pdf",
        size: 100,
        head: exe,
      }),
    ).toThrow(FileValidationError);
  });

  it("rejects binary and archive content named .txt", () => {
    expect(() =>
      validateUpload({
        fileName: "a.txt",
        mimeType: "text/plain",
        size: 10,
        head: new Uint8Array([65, 0, 66]),
      }),
    ).toThrow(/plain text/);
    expect(() =>
      validateUpload({
        fileName: "a.txt",
        mimeType: "text/plain",
        size: 10,
        head: pdfHead,
      }),
    ).toThrow(/plain text/);
  });

  it("rejects wrong extension, MIME mismatch, empty and oversized files", () => {
    expect(() =>
      validateUpload({
        fileName: "a.docx",
        mimeType: "application/pdf",
        size: 10,
        head: pdfHead,
      }),
    ).toThrow(/PDF and TXT/);
    expect(() =>
      validateUpload({
        fileName: "a.pdf",
        mimeType: "image/png",
        size: 10,
        head: pdfHead,
      }),
    ).toThrow(/doesn't match/);
    expect(() =>
      validateUpload({
        fileName: "a.pdf",
        mimeType: "application/pdf",
        size: 0,
        head: pdfHead,
      }),
    ).toThrow(/empty/);
    expect(() =>
      validateUpload({
        fileName: "a.pdf",
        mimeType: "application/pdf",
        size: 11 * 1024 * 1024,
        head: pdfHead,
      }),
    ).toThrow(/too large/);
  });

  it("sanitises display names", () => {
    expect(sanitizeFileName("../../etc/passwd\u0000.pdf")).toBe("passwd.pdf");
    expect(sanitizeFileName("C:\\Users\\me\\menu.pdf")).toBe("menu.pdf");
  });
});
