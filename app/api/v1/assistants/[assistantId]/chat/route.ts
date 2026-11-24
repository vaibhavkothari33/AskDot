import { apiRoute, readJson } from "@/lib/api/handler";
import { AppError } from "@/lib/errors";
import { LIMITS } from "@/lib/limits";
import { logger } from "@/lib/logger";
import { rateLimit } from "@/lib/rate-limit";
import { encodeSse } from "@/lib/sse";
import { uuidSchema } from "@/lib/validation/assistants";
import { chatRequestSchema } from "@/lib/validation/chat";
import { defaultChatDeps, prepareChat, runChat } from "@/server/services/chat";

/** Answers stream for up to ~45 seconds, so the host must not stop the function earlier. */
export const maxDuration = 60;

type Params = { assistantId: string };

/**
 * Streams an answer as Server-Sent Events.
 * Everything that can fail with a normal HTTP error (auth, validation, rate limit,
 * unknown assistant, duplicate message) happens BEFORE the stream starts.
 */
export const POST = apiRoute<Params>(async ({ req, ctx, params }) => {
  const assistantId = uuidSchema.parse(params.assistantId);
  const input = chatRequestSchema.parse(await readJson(req));

  const limit = rateLimit(`chat:${ctx.user.id}`, LIMITS.chat.rateLimit);
  if (!limit.ok) {
    throw new AppError(
      "rate_limited",
      "You're sending messages too quickly. Please wait a moment.",
      {
        retryAfterSeconds: Math.ceil(limit.retryAfterMs / 1000),
      },
    );
  }

  const deps = defaultChatDeps();
  const prepared = await prepareChat(ctx, assistantId, input, deps);

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const event of runChat(prepared, deps, req.signal)) {
          controller.enqueue(encoder.encode(encodeSse(event)));
        }
      } catch (err) {
        logger.error("chat_stream_failed", {
          message: err instanceof Error ? err.message : "unknown",
        });
        try {
          controller.enqueue(
            encoder.encode(
              encodeSse({
                type: "error",
                code: "internal",
                message: "Something went wrong. Please try again.",
              }),
            ),
          );
        } catch {
          // the client has already gone
        }
      } finally {
        try {
          controller.close();
        } catch {
          // already closed
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-cache, no-transform",
      "x-accel-buffering": "no",
    },
  });
});
