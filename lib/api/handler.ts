import "server-only";
import { connection, NextResponse } from "next/server";
import { z } from "zod";
import { AppError, toApiError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { getWorkspaceContext, type WorkspaceContext } from "@/lib/auth/session";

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
      const ctx = await getWorkspaceContext();
      if (!ctx) throw new AppError("unauthorized", "Sign in required.");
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
      return NextResponse.json(body, { status, headers: { "x-request-id": requestId } });
    }
  };
}

export async function readJson(req: Request): Promise<unknown> {
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > MAX_BODY_BYTES) throw new AppError("bad_request", "Request body too large.");
  try {
    return await req.json();
  } catch {
    throw new AppError("bad_request", "Body must be valid JSON.");
  }
}
