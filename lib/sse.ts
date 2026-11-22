/** Server-Sent Events helpers shared by the chat endpoint and the chat UI. */

export function encodeSse(event: unknown): string {
  return `data: ${JSON.stringify(event)}\n\n`;
}

/**
 * Incremental SSE parser. Feed it text chunks as they arrive; it returns the
 * complete `data:` payloads parsed as JSON and keeps any partial event buffered.
 * Malformed payloads are skipped rather than throwing.
 */
export function createSseParser<T = unknown>() {
  let buffer = "";
  return {
    push(chunk: string): T[] {
      buffer += chunk.replace(/\r\n/g, "\n");
      const out: T[] = [];
      let idx: number;
      while ((idx = buffer.indexOf("\n\n")) >= 0) {
        const raw = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 2);
        const data = raw
          .split("\n")
          .filter((l) => l.startsWith("data:"))
          .map((l) => l.slice(5).replace(/^ /, ""))
          .join("\n");
        if (!data) continue;
        try {
          out.push(JSON.parse(data) as T);
        } catch {
          // ignore a malformed event
        }
      }
      return out;
    },
  };
}
