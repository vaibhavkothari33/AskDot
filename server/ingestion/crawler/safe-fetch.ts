import "server-only";
import http from "node:http";
import https from "node:https";
import zlib from "node:zlib";
import type { IncomingHttpHeaders, IncomingMessage } from "node:http";
import type { Readable } from "node:stream";
import { LIMITS } from "@/lib/limits";
import {
  BlockedUrlError,
  guardedLookup,
  parsePublicUrl,
} from "@/server/security/url-guard";
import { productConfig } from "@/lib/config";

/** Crawl failure with a customer-safe message. `retryable` failures are worth retrying. */
export class CrawlError extends Error {
  constructor(
    message: string,
    readonly retryable = false,
  ) {
    super(message);
    this.name = "CrawlError";
  }
}

export interface FetchedPage {
  /** Final URL after redirects. */
  url: string;
  status: number;
  contentType: string;
  headers: IncomingHttpHeaders;
  body: string;
}

export interface SafeFetchOptions {
  maxBytes?: number;
  timeoutMs?: number;
  maxRedirects?: number;
  /** Allowed response content types (prefix match). */
  accept?: string[];
}

const REDIRECT_STATUS = new Set([301, 302, 303, 307, 308]);

export const USER_AGENT = `${LIMITS.crawl.userAgentToken}/1.0 (assistant knowledge crawler; ${productConfig.name})`;

function mapNetworkError(err: unknown): CrawlError {
  if (err instanceof CrawlError) return err;
  if (err instanceof BlockedUrlError) return new CrawlError(err.message);
  const code = (err as NodeJS.ErrnoException)?.code;
  if (code === "EBLOCKED") return new CrawlError(new BlockedUrlError().message);
  if (code === "ENOTFOUND" || code === "EAI_AGAIN") {
    return new CrawlError("We couldn't find that website. Check the address.");
  }
  if (code && /CERT|SSL|TLS|SELF_SIGNED|UNABLE_TO_VERIFY/i.test(code)) {
    return new CrawlError("The site's security certificate isn't valid.");
  }
  if (
    code === "ECONNREFUSED" ||
    code === "ECONNRESET" ||
    code === "ETIMEDOUT" ||
    code === "EPIPE"
  ) {
    return new CrawlError("The site didn't respond. We'll retry automatically.", true);
  }
  return new CrawlError("We couldn't load that page. We'll retry automatically.", true);
}

function decodeBody(buf: Buffer, contentType: string): string {
  const charset =
    /charset=([^;\s]+)/i.exec(contentType)?.[1]?.replace(/["']/g, "") ?? "utf-8";
  try {
    return new TextDecoder(charset, { fatal: false }).decode(buf);
  } catch {
    return new TextDecoder("utf-8").decode(buf);
  }
}

function requestOnce(
  url: URL,
  opts: Required<SafeFetchOptions>,
): Promise<{ res: IncomingMessage }> {
  return new Promise((resolve, reject) => {
    const lib = url.protocol === "https:" ? https : http;
    const req = lib.request(
      url,
      {
        method: "GET",
        agent: false, // no connection reuse: every request is validated
        lookup: guardedLookup as never,
        headers: {
          "user-agent": USER_AGENT,
          accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.1",
          "accept-encoding": "gzip, deflate, br",
          "accept-language": "en",
        },
      },
      (res) => resolve({ res }),
    );
    // hard overall deadline (socket idle timeouts alone can be stretched by a slow server)
    const deadline = setTimeout(() => {
      req.destroy(Object.assign(new Error("timeout"), { code: "ETIMEDOUT" }));
    }, opts.timeoutMs);
    req.on("close", () => clearTimeout(deadline));
    req.on("error", reject);
    req.end();
  });
}

function readCapped(res: IncomingMessage, maxBytes: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const encoding = String(res.headers["content-encoding"] ?? "")
      .toLowerCase()
      .trim();
    let stream: Readable = res;
    if (encoding === "gzip" || encoding === "x-gzip")
      stream = res.pipe(zlib.createGunzip());
    else if (encoding === "deflate") stream = res.pipe(zlib.createInflate());
    else if (encoding === "br") stream = res.pipe(zlib.createBrotliDecompress());
    else if (encoding && encoding !== "identity") {
      res.destroy();
      return reject(new CrawlError("The page uses an unsupported encoding."));
    }

    const chunks: Buffer[] = [];
    let size = 0;
    const fail = (err: unknown) => {
      res.destroy();
      stream.destroy();
      reject(err);
    };
    stream.on("data", (c: Buffer) => {
      size += c.length;
      if (size > maxBytes) return fail(new CrawlError("That page is too large to read."));
      chunks.push(c);
    });
    stream.on("end", () => resolve(Buffer.concat(chunks)));
    stream.on("error", (e) => fail(mapNetworkError(e)));
    res.on("error", (e) => fail(mapNetworkError(e)));
  });
}

/**
 * Fetches a public web page safely:
 * - http(s) only, standard ports, no credentials
 * - destination IP is validated at connect time (private/metadata ranges refused)
 * - every redirect is re-validated; limited count
 * - capped size (before and after decompression), hard time limit
 * - only text content types are read; no scripts are executed
 */
export async function safeFetch(
  rawUrl: string,
  options: SafeFetchOptions = {},
): Promise<FetchedPage> {
  const opts: Required<SafeFetchOptions> = {
    maxBytes: options.maxBytes ?? LIMITS.crawl.maxBytes,
    timeoutMs: options.timeoutMs ?? LIMITS.crawl.timeoutMs,
    maxRedirects: options.maxRedirects ?? LIMITS.crawl.maxRedirects,
    accept: options.accept ?? ["text/html", "application/xhtml+xml", "text/plain"],
  };

  let current: URL;
  try {
    current = parsePublicUrl(rawUrl);
  } catch (err) {
    throw mapNetworkError(err);
  }

  try {
    for (let hop = 0; hop <= opts.maxRedirects; hop++) {
      const { res } = await requestOnce(current, opts);
      const status = res.statusCode ?? 0;

      if (REDIRECT_STATUS.has(status)) {
        const location = res.headers.location;
        res.resume();
        if (!location) throw new CrawlError("The site sent an invalid redirect.");
        current = parsePublicUrl(new URL(location, current).toString()); // re-validate
        continue;
      }

      const contentType = String(res.headers["content-type"] ?? "").toLowerCase();
      const declared = Number(res.headers["content-length"] ?? 0);
      if (declared > opts.maxBytes) {
        res.destroy();
        throw new CrawlError("That page is too large to read.");
      }
      if (status >= 400 || status < 200) {
        res.resume();
        return {
          url: current.toString(),
          status,
          contentType,
          headers: res.headers,
          body: "",
        };
      }
      if (!opts.accept.some((t) => contentType.startsWith(t))) {
        res.destroy();
        throw new CrawlError(
          "That address isn't a web page we can read (HTML or text only).",
        );
      }

      const buf = await readCapped(res, opts.maxBytes);
      return {
        url: current.toString(),
        status,
        contentType,
        headers: res.headers,
        body: decodeBody(buf, contentType),
      };
    }
    throw new CrawlError("The site redirected too many times.");
  } catch (err) {
    throw mapNetworkError(err);
  }
}

/** Turns a non-2xx response into a customer-safe error. */
export function assertOk(page: FetchedPage): void {
  const { status } = page;
  if (status >= 200 && status < 300) return;
  if (status === 404 || status === 410)
    throw new CrawlError("That page wasn't found (404).");
  if (status === 401 || status === 403) {
    throw new CrawlError("The page needs a sign-in or blocks automated access.");
  }
  if (status === 429 || status >= 500) {
    throw new CrawlError(
      `The site returned an error (${status}). We'll retry automatically.`,
      true,
    );
  }
  throw new CrawlError(`The site returned an unexpected response (${status}).`);
}
