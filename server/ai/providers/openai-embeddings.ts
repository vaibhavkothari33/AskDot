import "server-only";
import { LIMITS } from "@/lib/limits";
import { logger } from "@/lib/logger";
import { EmbeddingError, type EmbeddingProvider } from "@/server/ai/embeddings/types";

const ENDPOINT = "https://api.openai.com/v1/embeddings";
const TIMEOUT_MS = 30_000;
const MAX_ATTEMPTS = 3;

interface OpenAIEmbeddingResponse {
  data: { index: number; embedding: number[] }[];
  usage?: { total_tokens?: number };
}

function backoff(attempt: number) {
  return new Promise((r) => setTimeout(r, 500 * 2 ** attempt + Math.random() * 250));
}

/** OpenAI adapter. The only place that knows the HTTP shape or the API key. */
export class OpenAIEmbeddingProvider implements EmbeddingProvider {
  readonly model = LIMITS.embedding.model;
  readonly dimensions = LIMITS.embedding.dimensions;

  constructor(
    private readonly apiKey: string,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  async embedDocuments(texts: string[]) {
    if (texts.length === 0) return { embeddings: [], tokens: 0 };
    const res = await this.request(texts);
    const sorted = [...res.data].sort((a, b) => a.index - b.index);
    if (sorted.length !== texts.length) {
      throw new EmbeddingError(
        "The embedding service returned an unexpected result.",
        true,
      );
    }
    for (const d of sorted) {
      if (d.embedding.length !== this.dimensions) {
        throw new EmbeddingError(
          "The embedding service returned an unexpected size.",
          false,
        );
      }
    }
    return {
      embeddings: sorted.map((d) => d.embedding),
      tokens: res.usage?.total_tokens ?? 0,
    };
  }

  async embedQuery(text: string) {
    const { embeddings } = await this.embedDocuments([text]);
    return embeddings[0];
  }

  private async request(input: string[]): Promise<OpenAIEmbeddingResponse> {
    let lastError: EmbeddingError | undefined;
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      try {
        const res = await this.fetchImpl(ENDPOINT, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${this.apiKey}`,
          },
          body: JSON.stringify({
            model: this.model,
            input,
            encoding_format: "float",
          }),
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        if (res.ok) return (await res.json()) as OpenAIEmbeddingResponse;

        // Only the machine-readable code and type are read and logged: never the message,
        // which can echo part of the API key.
        const body = (await res.json().catch(() => null)) as {
          error?: { code?: string | null; type?: string | null };
        } | null;
        const code = body?.error?.code ?? body?.error?.type ?? null;
        logger.warn("openai_embeddings_error", { status: res.status, code, attempt });

        if (res.status === 401 || res.status === 403) {
          throw new EmbeddingError(
            "The AI service rejected our credentials. Please contact support.",
            false,
          );
        }
        // A 429 caused by an empty balance or spend cap will not fix itself: don't retry.
        if (res.status === 429 && code === "insufficient_quota") {
          throw new EmbeddingError(
            "The AI service has no remaining credit. Please contact support.",
            false,
          );
        }
        if (res.status === 404 || code === "model_not_found") {
          throw new EmbeddingError(
            "The embedding model isn't available for this account. Please contact support.",
            false,
          );
        }
        if (res.status === 400 || res.status === 413) {
          throw new EmbeddingError("This content could not be processed.", false);
        }
        // other 429s and 5xx: transient
        lastError = new EmbeddingError(
          "The AI service is busy. We'll retry automatically.",
          true,
        );
      } catch (err) {
        if (err instanceof EmbeddingError && !err.retryable) throw err;
        lastError =
          err instanceof EmbeddingError
            ? err
            : new EmbeddingError(
                "Could not reach the AI service. We'll retry automatically.",
                true,
              );
      }
      if (attempt < MAX_ATTEMPTS - 1) await backoff(attempt);
    }
    throw lastError ?? new EmbeddingError("The AI service is unavailable.", true);
  }
}
