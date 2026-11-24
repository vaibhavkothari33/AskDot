import { connection } from "next/server";
import { z } from "zod";
import {
  preflight,
  publicRoute,
  readPublicJson,
  visitorIdFrom,
} from "@/lib/api/public-handler";
import { logger } from "@/lib/logger";
import { encodeSse } from "@/lib/sse";
import { chatRequestSchema } from "@/lib/validation/chat";
import { clientIp, hashIp } from "@/server/security/cors";
import { runChat } from "@/server/services/chat";
import {
  allowedOriginForConversation,
  capReachedEvents,
  defaultPublicDeps,
  preparePublicMessage,
} from "@/server/services/public-widget";
import type { ChatEvent } from "@/lib/chat-events";

/** Answers stream for up to ~45 seconds, so the host must not stop the function earlier. */
export const maxDuration = 60;

type Params = { conversationId: string };

/**
 * A visitor's message. Same grounded pipeline as the dashboard preview, behind the public
 * checks (conversation ownership, allowed website, published, rate limits, daily cap).
 */
export const POST = publicRoute<Params>(async ({ req, params, cors }) => {
  const conversationId = z.string().uuid().parse(params.conversationId);
  const input = chatRequestSchema
    .pick({ message: true, clientMessageId: true })
    .parse(await readPublicJson(req));

  const deps = defaultPublicDeps();
  const outcome = await preparePublicMessage(
    deps,
    {
      conversationId,
      origin: req.headers.get("origin"),
      visitorId: visitorIdFrom(req),
      ipHash: hashIp(clientIp(req.headers)),
      input,
    },
    cors,
  );

  const events: AsyncGenerator<ChatEvent> =
    outcome.kind === "cap_reached"
      ? capReachedEvents(outcome.conversationId, outcome.fallback)
      : runChat(outcome.prepared, outcome.deps, req.signal);

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const event of events)
          controller.enqueue(encoder.encode(encodeSse(event)));
      } catch (err) {
        logger.error("widget_stream_failed", {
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
          // the visitor has already left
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

export async function OPTIONS(req: Request, { params }: { params: Promise<Params> }) {
  await connection();
  const { conversationId } = await params;
  const parsed = z.string().uuid().safeParse(conversationId);
  if (!parsed.success) return preflight(null);
  return preflight(
    await allowedOriginForConversation(
      defaultPublicDeps(),
      parsed.data,
      req.headers.get("origin"),
    ),
  );
}
