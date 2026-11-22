import { Tiktoken } from "js-tiktoken/lite";
import cl100k from "js-tiktoken/ranks/cl100k_base";
import { LIMITS } from "@/lib/limits";
import { breakLongRuns } from "@/server/ingestion/normalize";

// cl100k_base is the tokenizer used by OpenAI's text-embedding-3 models.
let encoder: Tiktoken | undefined;
function enc(): Tiktoken {
  return (encoder ??= new Tiktoken(cl100k));
}

/** Counts tokens, treating special-token look-alikes (e.g. "<|endoftext|>") as plain text. */
export function countTokens(text: string): number {
  return enc().encode(text, [], []).length;
}

export interface ChunkOptions {
  targetTokens: number;
  overlapTokens: number;
  maxTokens: number;
}

export interface TextChunk {
  index: number;
  content: string;
  tokenCount: number;
}

interface Unit {
  text: string;
  tokens: number;
}

const DEFAULTS: ChunkOptions = {
  targetTokens: LIMITS.chunk.targetTokens,
  overlapTokens: LIMITS.chunk.overlapTokens,
  maxTokens: LIMITS.chunk.maxTokens,
};

function splitSentences(paragraph: string): string[] {
  return paragraph
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"'(\[])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Last resort for a single run of text with no good boundary. */
function hardSplit(text: string, maxTokens: number): string[] {
  const e = enc();
  const tokens = e.encode(text, [], []);
  const parts: string[] = [];
  for (let i = 0; i < tokens.length; i += maxTokens) {
    parts.push(e.decode(tokens.slice(i, i + maxTokens)));
  }
  return parts;
}

/** Paragraphs first, then sentences, then raw token windows, so no unit exceeds maxTokens. */
function toUnits(text: string, maxTokens: number): Unit[] {
  const units: Unit[] = [];
  for (const paragraph of text.split(/\n{2,}/)) {
    const p = paragraph.trim();
    if (!p) continue;
    const pt = countTokens(p);
    if (pt <= maxTokens) {
      units.push({ text: p, tokens: pt });
      continue;
    }
    for (const sentence of splitSentences(p)) {
      const st = countTokens(sentence);
      if (st <= maxTokens) {
        units.push({ text: sentence, tokens: st });
      } else {
        for (const piece of hardSplit(sentence, maxTokens)) {
          units.push({ text: piece, tokens: countTokens(piece) });
        }
      }
    }
  }
  return units;
}

/**
 * Splits normalised text into overlapping chunks near `targetTokens`, never
 * above `maxTokens`, preferring paragraph then sentence boundaries.
 */
export function chunkText(
  text: string,
  options: Partial<ChunkOptions> = {},
): TextChunk[] {
  const opt = { ...DEFAULTS, ...options };
  if (opt.targetTokens > opt.maxTokens || opt.overlapTokens >= opt.targetTokens) {
    throw new Error("Invalid chunk options");
  }
  const units = toUnits(breakLongRuns(text), opt.maxTokens);
  const chunks: TextChunk[] = [];

  let current: Unit[] = [];
  let currentTokens = 0;
  let hasNew = false; // current holds something beyond carried-over overlap

  const flush = () => {
    if (!hasNew) return;
    const content = current.map((u) => u.text).join("\n\n");
    chunks.push({ index: chunks.length, content, tokenCount: countTokens(content) });

    // carry the tail of this chunk into the next one as overlap
    const carry: Unit[] = [];
    let carried = 0;
    for (let i = current.length - 1; i > 0; i--) {
      if (carried + current[i].tokens > opt.overlapTokens) break;
      carry.unshift(current[i]);
      carried += current[i].tokens;
    }
    if (carry.length === 0 && current.length > 0) {
      // no whole unit fits: overlap with the last sentences of the final unit instead
      const sentences = splitSentences(current[current.length - 1].text);
      const tail: string[] = [];
      let t = 0;
      for (let i = sentences.length - 1; i >= 0; i--) {
        const st = countTokens(sentences[i]);
        if (t + st > opt.overlapTokens) break;
        tail.unshift(sentences[i]);
        t += st;
      }
      if (tail.length > 0 && tail.length < sentences.length) {
        carry.push({ text: tail.join(" "), tokens: t });
        carried = t;
      }
    }
    current = carry;
    currentTokens = carried;
    hasNew = false;
  };

  for (const unit of units) {
    if (hasNew && currentTokens + unit.tokens > opt.targetTokens) flush();
    if (currentTokens + unit.tokens > opt.maxTokens) {
      // carried overlap would push us over the hard limit: drop it
      current = [];
      currentTokens = 0;
    }
    current.push(unit);
    currentTokens += unit.tokens;
    hasNew = true;
  }
  flush();
  return chunks;
}

/**
 * Starts every chunk with its source title. A passage such as "X: @handle, Instagram:
 * @handle" says little on its own; with "Sythra: links and accounts" above it, a question
 * about social media matches it far better. Token counts are recomputed with the header.
 */
export function addContextHeader(
  chunks: TextChunk[],
  header: string | null,
): TextChunk[] {
  const h = header?.replace(/\s+/g, " ").trim().slice(0, 120);
  if (!h) return chunks;
  return chunks.map((c) => {
    const content = `${h}\n\n${c.content}`;
    return { ...c, content, tokenCount: countTokens(content) };
  });
}
