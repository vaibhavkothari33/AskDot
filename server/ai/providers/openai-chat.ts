import "server-only";
import { LIMITS } from "@/lib/limits";
import { logger } from "@/lib/logger";
import { createSseParser } from "@/lib/sse";
import {
  ChatModelError,
  type ChatModel,
  type ChatRequest,
  type ChatStreamEvent,
  type ChatUsage,
} from "@/server/ai/chat/types";

const ENDPOINT = "https://api.openai.com/v1/chat/completions";
const CONNECT_ATTEMPTS = 2;

interface OpenAIChunk {
  choices?: { delta?: { content?: string | null }; finish_reason?: string | null }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number } | null;
}

function classify(status: number, code: string | null): ChatModelError {
  if (status === 401 || status === 403) {
    return new ChatModelError("provider rejected credentials", "auth", false);
  }
  if (status === 429 && code === "insufficient_quota") {
    return new ChatModelError("provider has no remaining credit", "quota", false);
  }
  if (status === 429)
    return new ChatModelError("provider rate limited", "rate_limited", true);
  if (status >= 500) return new ChatModelError("provider error", "unavailable", true);
  return new ChatModelError("provider rejected the request", "bad_request", false);
}

/** OpenAI Chat Completions adapter (streaming). The only place that knows the API shape or key. */
export class OpenAIChatModel implements ChatModel {
  readonly model = LIMITS.chat.model;

  constructor(
    private readonly apiKey: string,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  async *stream(req: ChatRequest): AsyncGenerator<ChatStreamEvent> {
    const signal = AbortSignal.any([
      AbortSignal.timeout(LIMITS.chat.timeoutMs),
      ...(req.signal ? [req.signal] : []),
    ]);

    const res = await this.connect(req, signal);
    if (!res.body) throw new ChatModelError("empty response", "unavailable", true);

    const parser = createSseParser<OpenAIChunk>();
    const decoder = new TextDecoder();
    const reader = res.body.getReader();
    let usage: ChatUsage = { promptTokens: 0, completionTokens: 0 };
    let finishReason: string | null = null;

    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        for (const chunk of parser.push(decoder.decode(value, { stream: true }))) {
          const choice = chunk.choices?.[0];
          const text = choice?.delta?.content;
          if (text) yield { type: "delta", text };
          if (choice?.finish_reason) finishReason = choice.finish_reason;
          if (chunk.usage) {
            usage = {
              promptTokens: chunk.usage.prompt_tokens ?? 0,
              completionTokens: chunk.usage.completion_tokens ?? 0,
            };
          }
        }
      }
    } catch (err) {
      throw this.mapStreamError(err, req.signal);
    } finally {
      reader.releaseLock?.();
    }
    yield { type: "done", usage, finishReason };
  }

  async generate(req: ChatRequest) {
    let text = "";
    let usage: ChatUsage = { promptTokens: 0, completionTokens: 0 };
    for await (const e of this.stream(req)) {
      if (e.type === "delta") text += e.text;
      else usage = e.usage;
    }
    return { text, usage };
  }

  /** Opens the stream, retrying once on transient failures. Nothing has been emitted yet, so retrying is safe. */
  private async connect(req: ChatRequest, signal: AbortSignal): Promise<Response> {
    let last: ChatModelError | undefined;
    for (let attempt = 0; attempt < CONNECT_ATTEMPTS; attempt++) {
      try {
        const res = await this.fetchImpl(ENDPOINT, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${this.apiKey}`,
          },
          body: JSON.stringify({
            model: this.model,
            messages: req.messages,
            stream: true,
            stream_options: { include_usage: true },
            max_completion_tokens: req.maxOutputTokens,
            temperature: req.temperature,
          }),
          signal,
        });
        if (res.ok) return res;

        // Only the machine-readable code is read and logged: provider messages can echo key fragments.
        const body = (await res.json().catch(() => null)) as {
          error?: { code?: string | null; type?: string | null };
        } | null;
        const code = body?.error?.code ?? body?.error?.type ?? null;
        logger.warn("openai_chat_error", { status: res.status, code, attempt });
        last = classify(res.status, code);
        if (!last.retryable) throw last;
      } catch (err) {
        if (err instanceof ChatModelError) {
          if (!err.retryable) throw err;
          last = err;
        } else {
          const mapped = this.mapStreamError(err, req.signal);
          if (mapped.code === "aborted" || mapped.code === "timeout") throw mapped;
          last = mapped;
        }
      }
      if (attempt < CONNECT_ATTEMPTS - 1) {
        await new Promise((r) => setTimeout(r, 400 + Math.random() * 300));
      }
    }
    throw last ?? new ChatModelError("provider unavailable", "unavailable", true);
  }

  private mapStreamError(err: unknown, clientSignal?: AbortSignal): ChatModelError {
    if (err instanceof ChatModelError) return err;
    if (clientSignal?.aborted)
      return new ChatModelError("client aborted", "aborted", false);
    const name = (err as { name?: string })?.name;
    if (name === "TimeoutError")
      return new ChatModelError("provider timed out", "timeout", false);
    if (name === "AbortError")
      return new ChatModelError("request aborted", "aborted", false);
    return new ChatModelError("provider connection failed", "unavailable", true);
  }
}
