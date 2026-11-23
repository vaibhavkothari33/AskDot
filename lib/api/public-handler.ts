import "server-only";
import { connection, NextResponse } from "next/server";
import { z } from "zod";
import { AppError, toApiError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { corsHeaders } from "@/server/security/cors";

/** Passed to handlers so they can mark the request's Origin as allowed once it has been checked. */
export interface CorsState {
  allowedOrigin: string | null;
}

/**
 * Wrapper for UNAUTHENTICATED public endpoints (the embeddable widget).
 * Adds a request id, uniform errors, and CORS headers, but only after the handler has
 * verified the Origin. Errors for an allowed origin carry CORS headers too, so the widget can read them.
 */
export function publicRoute<P = Record<string, never>>(
  handler: (args: { req: Request; params: P; cors: CorsState }) => Promise<Response>,
) {
  return async (req: Request, { params }: { params: Promise<P> }) => {
    await connection(); // always per-request
    const requestId = crypto.randomUUID();
    const cors: CorsState = { allowedOrigin: null };

    const finish = (res: Response) => {
      res.headers.set("x-request-id", requestId);
      if (cors.allowedOrigin) {
        for (const [k, v] of Object.entries(corsHeaders(cors.allowedOrigin)))
          res.headers.set(k, v);
      }
      return res;
    };

    try {
      return finish(await handler({ req, params: await params, cors }));
    } catch (err) {
      const e =
        err instanceof z.ZodError
          ? new AppError("bad_request", "Invalid input.", z.flattenError(err).fieldErrors)
          : err;
      if (!(e instanceof AppError)) {
        logger.error("public_api_error", {
          requestId,
          message: e instanceof Error ? e.message : "unknown",
        });
      }
      const { status, body } = toApiError(e, requestId);
      const headers: Record<string, string> = {};
      if (e instanceof AppError && e.code === "rate_limited") {
        const retry = (e.details as { retryAfterSeconds?: number } | undefined)
          ?.retryAfterSeconds;
        if (retry) headers["retry-after"] = String(retry);
      }
      return finish(NextResponse.json(body, { status, headers }));
    }
  };
}

/** CORS preflight answer: 204 with headers when the Origin was approved, otherwise a bare 403. */
export function preflight(allowedOrigin: string | null): Response {
  if (!allowedOrigin) return new Response(null, { status: 403 });
  return new Response(null, { status: 204, headers: corsHeaders(allowedOrigin) });
}

const MAX_PUBLIC_BODY = 16 * 1024;

/** Small, size-limited JSON body reader for public endpoints. */
export async function readPublicJson(req: Request): Promise<unknown> {
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > MAX_PUBLIC_BODY)
    throw new AppError("bad_request", "Request body too large.");
  const text = await req.text();
  if (text.length > MAX_PUBLIC_BODY)
    throw new AppError("bad_request", "Request body too large.");
  try {
    return JSON.parse(text);
  } catch {
    throw new AppError("bad_request", "Body must be valid JSON.");
  }
}

/** The visitor's random id, kept in their own browser. Must be a UUID. */
export function visitorIdFrom(req: Request): string {
  return z.string().uuid().parse(req.headers.get("x-visitor-id"));
}
