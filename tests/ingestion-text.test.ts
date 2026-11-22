import { describe, expect, it } from "vitest";
import { chunkText, countTokens } from "@/server/ingestion/chunking/chunker";
import { dedupeParagraphs, hashText, normalizeText } from "@/server/ingestion/normalize";

describe("normalizeText", () => {
  it("normalises newlines, spaces and control characters", () => {
    const out = normalizeText("Hello\r\n\r\n\r\n\r\nWorld\u0000  \t foo bar ");
    expect(out).toBe("Hello\n\nWorld foo bar");
  });
});

describe("dedupeParagraphs", () => {
  it("drops repeated long paragraphs but keeps repeated short headings", () => {
    const long = "This is a long cookie notice paragraph that repeats on every page.";
    const out = dedupeParagraphs(`Menu\n\n${long}\n\nMenu\n\n${long.toUpperCase()}`);
    expect(out.split("\n\n")).toEqual(["Menu", long, "Menu"]);
  });
});

describe("hashText", () => {
  it("is stable and content-sensitive", () => {
    expect(hashText("a")).toBe(hashText("a"));
    expect(hashText("a")).not.toBe(hashText("b"));
    expect(hashText("a")).toHaveLength(64);
  });
});

describe("chunkText", () => {
  const sentence = "The shop opens at nine and closes at five every weekday. ";
  const paragraph = sentence.repeat(12).trim();
  const doc = Array.from({ length: 30 }, (_, i) => `Section ${i}. ${paragraph}`).join(
    "\n\n",
  );

  it("returns nothing for empty text", () => {
    expect(chunkText("")).toEqual([]);
    expect(chunkText("   \n\n  ")).toEqual([]);
  });

  it("keeps short text as one chunk", () => {
    const c = chunkText("Opening hours are 9 to 5.");
    expect(c).toHaveLength(1);
    expect(c[0].content).toBe("Opening hours are 9 to 5.");
  });

  it("respects the token limits and numbers chunks in order", () => {
    const chunks = chunkText(doc, {
      targetTokens: 200,
      overlapTokens: 30,
      maxTokens: 300,
    });
    expect(chunks.length).toBeGreaterThan(5);
    chunks.forEach((c, i) => {
      expect(c.index).toBe(i);
      expect(c.tokenCount).toBeLessThanOrEqual(300);
      expect(c.tokenCount).toBe(countTokens(c.content));
    });
  });

  it("overlaps neighbouring chunks", () => {
    const chunks = chunkText(doc, {
      targetTokens: 200,
      overlapTokens: 60,
      maxTokens: 300,
    });
    // paragraphs are larger than the overlap, so the overlap is the last sentence
    const lastSentence = sentence.trim();
    expect(chunks[0].content.endsWith(lastSentence)).toBe(true);
    expect(chunks[1].content.startsWith(lastSentence)).toBe(true);
  });

  it("does not lose any section", () => {
    const chunks = chunkText(doc, {
      targetTokens: 200,
      overlapTokens: 30,
      maxTokens: 300,
    });
    const all = chunks.map((c) => c.content).join("\n");
    for (let i = 0; i < 30; i++) expect(all).toContain(`Section ${i}.`);
  });

  it("handles a huge unbroken run quickly and within limits", () => {
    const blob = "word".repeat(5000);
    const chunks = chunkText(blob, {
      targetTokens: 100,
      overlapTokens: 10,
      maxTokens: 120,
    });
    expect(chunks.length).toBeGreaterThan(1);
    chunks.forEach((c) => expect(c.tokenCount).toBeLessThanOrEqual(120));
  });

  it("treats special-token look-alikes as plain text", () => {
    expect(() => chunkText("Hello <|endoftext|> world")).not.toThrow();
  });

  it("rejects invalid options", () => {
    expect(() => chunkText("x", { targetTokens: 100, overlapTokens: 100 })).toThrow();
    expect(() => chunkText("x", { targetTokens: 500, maxTokens: 100 })).toThrow();
  });
});

import { addContextHeader } from "@/server/ingestion/chunking/chunker";
import { LIMITS } from "@/lib/limits";

describe("addContextHeader", () => {
  it("starts every chunk with the source title and recomputes token counts", () => {
    const chunks = chunkText("Links: X @a, Instagram @b.\n\nCourses: Python.", {
      targetTokens: 8,
      overlapTokens: 2,
      maxTokens: 20,
    });
    const out = addContextHeader(chunks, "  Sythra   links\nand accounts ");
    expect(out.length).toBe(chunks.length);
    for (const c of out) {
      expect(c.content.startsWith("Sythra links and accounts\n\n")).toBe(true);
      expect(c.tokenCount).toBe(countTokens(c.content));
    }
  });
  it("leaves chunks alone without a header, and caps very long headers", () => {
    const chunks = chunkText("Hello there.");
    expect(addContextHeader(chunks, null)).toEqual(chunks);
    expect(addContextHeader(chunks, "   ")).toEqual(chunks);
    expect(
      addContextHeader(chunks, "x".repeat(500))[0].content.split("\n\n")[0],
    ).toHaveLength(120);
  });
});

describe("indexing settings", () => {
  it("uses smaller, topic-focused chunks and a lower similarity cutoff, with a versioned index", () => {
    expect(LIMITS.chunk.targetTokens).toBeLessThanOrEqual(300);
    expect(LIMITS.chunk.maxTokens).toBeLessThanOrEqual(500);
    expect(LIMITS.chat.minSimilarity).toBeLessThanOrEqual(0.2);
    expect(LIMITS.index.version).toBeGreaterThanOrEqual(2);
  });
});
