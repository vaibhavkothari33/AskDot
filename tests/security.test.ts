import { describe, expect, it } from "vitest";
import { readBodyText, readLimitedJson } from "@/lib/api/body";
import { isSameOriginRequest } from "@/lib/api/origin";
import { clientIp } from "@/server/security/cors";

const req = (headers: Record<string, string>, body?: BodyInit) =>
  new Request("https://app.example/api/v1/assistants", {
    method: "POST",
    headers,
    body,
  });

describe("isSameOriginRequest (CSRF guard)", () => {
  const app = "https://app.example";

  it("allows a same-origin browser write", () => {
    expect(
      isSameOriginRequest(
        req({
          origin: "https://app.example",
          host: "app.example",
          "sec-fetch-site": "same-origin",
        }),
        app,
      ),
    ).toBe(true);
  });

  it("blocks a write that came from another website", () => {
    expect(
      isSameOriginRequest(
        req({
          origin: "https://evil.example",
          host: "app.example",
          "sec-fetch-site": "cross-site",
        }),
        app,
      ),
    ).toBe(false);
    // Origin alone is enough, for browsers that do not send Sec-Fetch-Site
    expect(
      isSameOriginRequest(
        req({ origin: "https://evil.example", host: "app.example" }),
        app,
      ),
    ).toBe(false);
  });

  it("blocks Sec-Fetch-Site cross-site and same-site even with a matching-looking origin", () => {
    for (const site of ["cross-site", "same-site"]) {
      expect(
        isSameOriginRequest(
          req({
            origin: "https://app.example",
            host: "app.example",
            "sec-fetch-site": site,
          }),
          app,
        ),
      ).toBe(false);
    }
  });

  it("blocks the opaque 'null' origin and malformed origins", () => {
    expect(isSameOriginRequest(req({ origin: "null", host: "app.example" }), app)).toBe(
      false,
    );
    expect(
      isSameOriginRequest(req({ origin: "not a url", host: "app.example" }), app),
    ).toBe(false);
  });

  it("blocks look-alike hosts", () => {
    for (const o of [
      "https://app.example.evil.example",
      "https://evilapp.example",
      "https://app.example:8443",
    ]) {
      expect(isSameOriginRequest(req({ origin: o, host: "app.example" }), app)).toBe(
        false,
      );
    }
  });

  it("allows non-browser clients (no Origin, no Fetch Metadata): they cannot ride on cookies", () => {
    expect(isSameOriginRequest(req({ host: "app.example" }), app)).toBe(true);
  });

  it("accepts the configured app URL when a proxy rewrites the Host header", () => {
    expect(
      isSameOriginRequest(
        req({ origin: "https://app.example", host: "internal:3000" }),
        app,
      ),
    ).toBe(true);
  });
});

describe("readBodyText / readLimitedJson", () => {
  it("reads a body within the limit", async () => {
    expect(await readLimitedJson(req({}, JSON.stringify({ a: 1 })), 100)).toEqual({
      a: 1,
    });
  });

  it("refuses a declared length over the limit without reading", async () => {
    await expect(
      readBodyText(req({ "content-length": "5000" }, "x"), 100),
    ).rejects.toMatchObject({ code: "bad_request" });
  });

  it("stops a chunked body that has no declared length once it exceeds the limit", async () => {
    let pulled = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulled += 1;
        controller.enqueue(new Uint8Array(1024)); // 1 KB per chunk, never ends
        if (pulled > 10_000) controller.close();
      },
    });
    const r = new Request("https://app.example/x", {
      method: "POST",
      body: stream,
      // @ts-expect-error duplex is required by Node for streamed bodies
      duplex: "half",
    });
    await expect(readBodyText(r, 4096)).rejects.toMatchObject({ code: "bad_request" });
    expect(pulled).toBeLessThan(50); // it gave up early instead of buffering everything
  });

  it("rejects invalid JSON with a clear error", async () => {
    await expect(readLimitedJson(req({}, "{nope"), 100)).rejects.toMatchObject({
      code: "bad_request",
    });
  });

  it("counts bytes, not characters", async () => {
    const emoji = "😀".repeat(10); // 40 bytes
    await expect(readBodyText(req({}, emoji), 30)).rejects.toMatchObject({
      code: "bad_request",
    });
  });
});

describe("clientIp", () => {
  const h = (o: Record<string, string>) => new Headers(o);

  it("uses the first x-forwarded-for entry by default", () => {
    expect(clientIp(h({ "x-forwarded-for": "1.1.1.1, 2.2.2.2" }), undefined)).toBe(
      "1.1.1.1",
    );
  });

  it("falls back to x-real-ip, then unknown", () => {
    expect(clientIp(h({ "x-real-ip": "3.3.3.3" }), undefined)).toBe("3.3.3.3");
    expect(clientIp(h({}), undefined)).toBe("unknown");
  });

  it("with a trusted header configured, ignores a spoofable x-forwarded-for", () => {
    const headers = h({ "x-forwarded-for": "6.6.6.6", "cf-connecting-ip": "9.9.9.9" });
    expect(clientIp(headers, "cf-connecting-ip")).toBe("9.9.9.9");
    // trusted header missing: shared bucket, NOT the attacker-controlled value
    expect(clientIp(h({ "x-forwarded-for": "6.6.6.6" }), "cf-connecting-ip")).toBe(
      "unknown",
    );
  });
});
