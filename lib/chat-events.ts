import type { SourceType } from "@/types/knowledge";

/** `profile` is the owner's "About your business" text; the others are Knowledge sources. */
export type ChatSourceKind = SourceType | "profile";

/** A source shown under an answer. `n` matches the [n] citation markers in the text. */
export interface ChatSource {
  n: number;
  title: string;
  url: string | null;
  kind: ChatSourceKind;
}

/** Events streamed from the chat endpoint (server) to the chat UI (client). */
export type ChatEvent =
  | { type: "meta"; conversationId: string }
  | { type: "delta"; text: string }
  | {
      type: "done";
      messageId: string;
      usedFallback: boolean;
      sources: ChatSource[];
    }
  | { type: "error"; code: ChatErrorCode; message: string };

export type ChatErrorCode =
  "rate_limited" | "timeout" | "unavailable" | "bad_request" | "conflict" | "internal";
