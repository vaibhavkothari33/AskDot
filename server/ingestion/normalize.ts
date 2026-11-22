import { createHash } from "node:crypto";

// Built from strings so the invisible characters stay readable in source.
const CONTROL_CHARS = new RegExp(
  "[\\u0000-\\u0008\\u000B\\u000C\\u000E-\\u001F\\u007F]",
  "g",
);
const ODD_SPACES = new RegExp("[\\u00A0\\u2000-\\u200B\\u202F\\u205F\\u3000]", "g");

/**
 * Splits any unbroken run of non-space characters longer than `maxRun` into
 * pieces. Such runs (base64 blobs, minified data) make tokenisation quadratic,
 * which would let one page stall a worker.
 */
export function breakLongRuns(text: string, maxRun = 200): string {
  const long = new RegExp(`\\S{${maxRun + 1},}`, "g");
  return text.replace(long, (run) => {
    const parts: string[] = [];
    for (let i = 0; i < run.length; i += maxRun) parts.push(run.slice(i, i + maxRun));
    return parts.join(" ");
  });
}

/**
 * Cleans extracted text: consistent newlines, no control characters, collapsed
 * whitespace, and at most one blank line between paragraphs.
 */
export function normalizeText(raw: string): string {
  return breakLongRuns(
    raw
      .normalize("NFC")
      .replace(/\r\n?/g, "\n")
      .replace(CONTROL_CHARS, "")
      .replace(ODD_SPACES, " ")
      .replace(/[ \t]+/g, " ")
      .split("\n")
      .map((l) => l.trim())
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim(),
  );
}

/** Removes repeated paragraphs (menus, cookie notices, footers repeated per page). */
export function dedupeParagraphs(text: string): string {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const p of text.split(/\n{2,}/)) {
    const key = p.toLowerCase().replace(/\s+/g, " ").trim();
    if (!key) continue;
    // very short lines (headings like "Contact") may legitimately repeat; only dedupe real paragraphs
    if (key.length >= 40) {
      if (seen.has(key)) continue;
      seen.add(key);
    }
    out.push(p);
  }
  return out.join("\n\n");
}

export function hashText(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}
