import { describe, expect, it, vi } from "vitest";
import { OpenAIEmbeddingProvider } from "@/server/ai/providers/openai-embeddings";
import { EmbeddingError } from "@/server/ai/embeddings/types";
import { prepareText } from "@/server/ingestion/pipeline";

const vec = (n = 1536, v = 0.1) => Array.from({ length: n }, () => v);

function ok(items: number, tokens = 7) {
  return new Response(
    JSON.stringify({
      // deliberately out of order: the adapter must sort by index
      data: Array.from({ length: items }, (_, i) => ({
        index: items - 1 - i,
        embedding: vec(1536, items - 1 - i),
      })),
      usage: { total_tokens: tokens },
    }),
    { status: 200 },
  );
}

describe("OpenAIEmbeddingProvider", () => {
  it("returns embeddings in input order with token usage, and never leaks the key in the body", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(ok(3));
    const p = new OpenAIEmbeddingProvider(
      "sk-test",
      fetchImpl as unknown as typeof fetch,
    );
    const out = await p.embedDocuments(["a", "b", "c"]);
    expect(out.embeddings.map((e) => e[0])).toEqual([0, 1, 2]);
    expect(out.tokens).toBe(7);
    const [, init] = fetchImpl.mock.calls[0];
    expect(JSON.parse(init.body as string)).toMatchObject({
      model: "text-embedding-3-small",
      input: ["a", "b", "c"],
    });
    expect(init.body as string).not.toContain("sk-test");
    expect((init.headers as Record<string, string>).authorization).toBe("Bearer sk-test");
  });

  it("does nothing for an empty batch", async () => {
    const fetchImpl = vi.fn();
    const p = new OpenAIEmbeddingProvider("k", fetchImpl as unknown as typeof fetch);
    expect(await p.embedDocuments([])).toEqual({ embeddings: [], tokens: 0 });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("retries a rate limit and then succeeds", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(new Response("{}", { status: 429 }))
      .mockResolvedValueOnce(ok(1));
    const p = new OpenAIEmbeddingProvider("k", fetchImpl as unknown as typeof fetch);
    const out = await p.embedDocuments(["x"]);
    expect(out.embeddings).toHaveLength(1);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("gives up after repeated server errors with a retryable, customer-safe error", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValue(new Response("boom: secret internals", { status: 503 }));
    const p = new OpenAIEmbeddingProvider("k", fetchImpl as unknown as typeof fetch);
    const err = await p.embedDocuments(["x"]).catch((e) => e);
    expect(err).toBeInstanceOf(EmbeddingError);
    expect(err.retryable).toBe(true);
    expect(err.message).not.toMatch(/secret|boom/);
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  }, 15_000);

  it("does not retry bad credentials or bad input", async () => {
    for (const status of [401, 403, 400]) {
      const fetchImpl = vi.fn().mockResolvedValue(new Response("{}", { status }));
      const p = new OpenAIEmbeddingProvider("k", fetchImpl as unknown as typeof fetch);
      const err = await p.embedDocuments(["x"]).catch((e) => e);
      expect(err.retryable).toBe(false);
      expect(fetchImpl).toHaveBeenCalledTimes(1);
    }
  });

  it("rejects a response with the wrong vector size", async () => {
    const bad = new Response(
      JSON.stringify({ data: [{ index: 0, embedding: vec(10) }] }),
      { status: 200 },
    );
    const p = new OpenAIEmbeddingProvider(
      "k",
      vi.fn().mockResolvedValue(bad) as unknown as typeof fetch,
    );
    await expect(p.embedDocuments(["x"])).rejects.toThrow(/unexpected size/);
  });
});

describe("OpenAIEmbeddingProvider: 429 and model errors", () => {
  const errBody = (code: string, message = "msg") =>
    new Response(JSON.stringify({ error: { code, type: code, message } }), {
      status: 429,
    });

  it("does not retry an empty balance (insufficient_quota) and says so", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(errBody("insufficient_quota"));
    const p = new OpenAIEmbeddingProvider("k", fetchImpl as unknown as typeof fetch);
    const err = await p.embedDocuments(["x"]).catch((e) => e);
    expect(err).toBeInstanceOf(EmbeddingError);
    expect(err.retryable).toBe(false);
    expect(err.message).toMatch(/no remaining credit/);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("still retries an ordinary rate limit", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(errBody("rate_limit_exceeded"))
      .mockResolvedValueOnce(ok(1));
    const p = new OpenAIEmbeddingProvider("k", fetchImpl as unknown as typeof fetch);
    await expect(p.embedDocuments(["x"])).resolves.toBeTruthy();
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("does not retry a model the account cannot use", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: { code: "model_not_found" } }), {
        status: 404,
      }),
    );
    const p = new OpenAIEmbeddingProvider("k", fetchImpl as unknown as typeof fetch);
    const err = await p.embedDocuments(["x"]).catch((e) => e);
    expect(err.retryable).toBe(false);
    expect(err.message).toMatch(/isn't available/);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("logs only status and code, never the key or the provider's message", async () => {
    const spy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const key = "sk-secret-abcdef";
    const fetchImpl = vi
      .fn()
      .mockResolvedValue(
        errBody(
          "insufficient_quota",
          `Incorrect API key provided: ${key.slice(0, 8)}...`,
        ),
      );
    const p = new OpenAIEmbeddingProvider(key, fetchImpl as unknown as typeof fetch);
    await p.embedDocuments(["x"]).catch(() => undefined);
    const logged = spy.mock.calls.map((c) => String(c[0])).join("\n");
    spy.mockRestore();
    expect(logged).toContain("insufficient_quota");
    expect(logged).not.toContain("sk-secret");
    expect(logged).not.toContain("Incorrect API key");
  });
});

describe("prepareText", () => {
  it("normalises, dedupes and truncates oversized text", () => {
    const para =
      "A repeated footer paragraph that is long enough to be treated as boilerplate.";
    const out = prepareText(`Intro\n\n${para}\n\n${para}\n\nOutro`);
    expect(out.text).toBe(`Intro\n\n${para}\n\nOutro`);
    expect(out.truncated).toBe(false);

    // unique paragraphs (identical ones would be de-duplicated, not truncated)
    const huge = prepareText(
      Array.from(
        { length: 5000 },
        (_, i) => `Paragraph ${i}: ${"word ".repeat(40)}`,
      ).join("\n\n"),
    );
    expect(huge.truncated).toBe(true);
    expect(huge.text.length).toBeLessThanOrEqual(500_000);
  });
});
