import { AppError } from "@/lib/errors";

const TOO_LARGE = "Request body too large.";

/**
 * Reads a request body as text but stops as soon as it exceeds `maxBytes`.
 * Checking Content-Length alone is not enough: a chunked request declares nothing and a
 * client can lie, so the bytes are counted as they arrive and the stream is cancelled early.
 */
export async function readBodyText(req: Request, maxBytes: number): Promise<string> {
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (Number.isFinite(declared) && declared > maxBytes) {
    throw new AppError("bad_request", TOO_LARGE);
  }
  if (!req.body) return "";

  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {});
      throw new AppError("bad_request", TOO_LARGE);
    }
    chunks.push(value);
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    bytes.set(c, offset);
    offset += c.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

/** Size-limited JSON body. */
export async function readLimitedJson(req: Request, maxBytes: number): Promise<unknown> {
  const text = await readBodyText(req, maxBytes);
  try {
    return JSON.parse(text);
  } catch {
    throw new AppError("bad_request", "Body must be valid JSON.");
  }
}
