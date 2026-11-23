import type { ChatEvent } from "../../lib/chat-events";
import { createSseParser } from "../../lib/sse";
import type { PublicWidgetConfig } from "../../lib/widget-types";
import { randomUuid } from "./uuid";

/** Network failure with the HTTP status, so the UI can react (limits, unknown conversation, ...). */
export class WidgetHttpError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
    this.name = "WidgetHttpError";
  }
}

export interface WidgetApi {
  startConversation(): Promise<string>;
  send(
    conversationId: string,
    message: string,
    onEvent: (e: ChatEvent) => void,
    signal: AbortSignal,
  ): Promise<void>;
}

async function failure(res: Response): Promise<WidgetHttpError> {
  const body = (await res.json().catch(() => null)) as {
    error?: { message?: string; code?: string };
  } | null;
  return new WidgetHttpError(
    body?.error?.message ?? "Something went wrong. Please try again.",
    res.status,
    body?.error?.code,
  );
}

export async function fetchConfig(
  base: string,
  botId: string,
  fetchImpl: typeof fetch = fetch,
): Promise<PublicWidgetConfig> {
  const res = await fetchImpl(
    `${base}/api/v1/public/bots/${encodeURIComponent(botId)}/config`,
    {
      method: "GET",
      credentials: "omit", // nothing about the host page's session is ever sent
    },
  );
  if (!res.ok) throw await failure(res);
  return ((await res.json()) as { data: PublicWidgetConfig }).data;
}

/** Real API client. The visitor id is random, lives in the visitor's browser, and is not a secret. */
export function createApi(
  base: string,
  botId: string,
  visitorId: string,
  fetchImpl: typeof fetch = fetch,
): WidgetApi {
  const headers = { "content-type": "application/json", "x-visitor-id": visitorId };

  return {
    async startConversation() {
      const res = await fetchImpl(
        `${base}/api/v1/public/bots/${encodeURIComponent(botId)}/conversations`,
        { method: "POST", headers, credentials: "omit" },
      );
      if (!res.ok) throw await failure(res);
      return ((await res.json()) as { data: { conversationId: string } }).data
        .conversationId;
    },

    async send(conversationId, message, onEvent, signal) {
      const res = await fetchImpl(
        `${base}/api/v1/public/conversations/${encodeURIComponent(conversationId)}/messages`,
        {
          method: "POST",
          headers,
          credentials: "omit",
          signal,
          body: JSON.stringify({ message, clientMessageId: randomUuid() }),
        },
      );
      if (!res.ok) throw await failure(res);
      if (!res.body) throw new WidgetHttpError("Empty response", 502);

      const parser = createSseParser<ChatEvent>();
      const decoder = new TextDecoder();
      const reader = res.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        for (const event of parser.push(decoder.decode(value, { stream: true })))
          onEvent(event);
      }
    },
  };
}
