import "server-only";
import { connection, NextResponse } from "next/server";
import { z } from "zod";
import { AppError, toApiError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { getWorkspaceContext, type WorkspaceContext } from "@/lib/auth/session";
import { readLimitedJson } from "@/lib/api/body";
import { isSameOriginRequest, WRITE_METHODS } from "@/lib/api/origin";
import { LIMITS } from "@/lib/limits";
import { rateLimit } from "@/lib/rate-limit";
import { isSuspended } from "@/server/services/suspension";

const MAX_BODY_BYTES = 64 * 1024;

/** Authenticated JSON route wrapper: auth, request id, uniform errors. */
export function apiRoute<P = Record<string, never>>(
  handler: (args: {
    req: Request;
    ctx: WorkspaceContext;
    params: P;
  }) => Promise<Response>,
) {
  return async (req: Request, { params }: { params: Promise<P> }) => {
    // These routes are always per-request (auth, cookies). Say so up front, outside the
    // try block, so build-time prerendering stops here instead of tripping the error handler.
    await connection();
    const requestId = crypto.randomUUID();
    try {
      // A write that came from another website is refused before anything else happens.
      if (WRITE_METHODS.has(req.method) && !isSameOriginRequest(req, appUrl())) {
        throw new AppError("forbidden", "This request was not allowed.");
      }
      const ctx = await getWorkspaceContext();
      if (!ctx) throw new AppError("unauthorized", "Sign in required.");
      if (await isSuspended(ctx.workspace.id)) {
        throw new AppError("forbidden", "This account is suspended.");
      }
      if (WRITE_METHODS.has(req.method)) {
        // Per server instance, so a defence in depth rather than the main limit. Expensive
        // actions (chat, sources) have their own, shared limits.
        const r = rateLimit(`api-write:${ctx.user.id}`, LIMITS.api.mutations);
        if (!r.ok) {
          throw new AppError("rate_limited", "Too many requests. Please slow down.", {
            retryAfterSeconds: Math.ceil(r.retryAfterMs / 1000),
          });
        }
      }
      const res = await handler({ req, ctx, params: await params });
      res.headers.set("x-request-id", requestId);
      return res;
    } catch (err) {
      const e =
        err instanceof z.ZodError
          ? new AppError("bad_request", "Invalid input.", z.flattenError(err).fieldErrors)
          : err;
      if (!(e instanceof AppError)) {
        logger.error("api_error", {
          requestId,
          message: e instanceof Error ? e.message : "unknown",
        });
      }
      const { status, body } = toApiError(e, requestId);
      const headers: Record<string, string> = { "x-request-id": requestId };
      if (e instanceof AppError && e.code === "rate_limited") {
        const retry = (e.details as { retryAfterSeconds?: number } | undefined)
          ?.retryAfterSeconds;
        if (retry) headers["retry-after"] = String(retry);
      }
      return NextResponse.json(body, { status, headers });
    }
  };
}

const appUrl = () => process.env.NEXT_PUBLIC_APP_URL ?? null;

/** Size-limited JSON body (counted as it streams in, not just from the declared length). */
export async function readJson(req: Request): Promise<unknown> {
  return readLimitedJson(req, MAX_BODY_BYTES);
}
