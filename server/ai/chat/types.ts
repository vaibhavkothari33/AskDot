/** Provider-neutral chat contract. HTTP/SDK details live in adapters only. */
export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ChatRequest {
  messages: ChatMessage[];
  maxOutputTokens: number;
  temperature: number;
  /** Abort when the customer leaves. */
  signal?: AbortSignal;
}

export interface ChatUsage {
  promptTokens: number;
  completionTokens: number;
}

export type ChatStreamEvent =
  | { type: "delta"; text: string }
  | { type: "done"; usage: ChatUsage; finishReason: string | null };

export interface ChatModel {
  readonly model: string;
  stream(req: ChatRequest): AsyncGenerator<ChatStreamEvent>;
  generate(req: ChatRequest): Promise<{ text: string; usage: ChatUsage }>;
}

export type ChatModelErrorCode =
  | "rate_limited"
  | "timeout"
  | "unavailable"
  | "auth"
  | "quota"
  | "bad_request"
  | "aborted";

/** Provider failure. `code` drives behaviour; the message is never shown to customers verbatim. */
export class ChatModelError extends Error {
  constructor(
    message: string,
    readonly code: ChatModelErrorCode,
    readonly retryable: boolean,
  ) {
    super(message);
    this.name = "ChatModelError";
  }
}
