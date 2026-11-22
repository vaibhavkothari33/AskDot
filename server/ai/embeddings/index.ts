import "server-only";
import { getAiEnv } from "@/lib/env/server";
import { OpenAIEmbeddingProvider } from "@/server/ai/providers/openai-embeddings";
import type { EmbeddingProvider } from "./types";

let provider: EmbeddingProvider | undefined;

/** The one place the active embedding provider is chosen. */
export function getEmbeddingProvider(): EmbeddingProvider {
  if (!provider) provider = new OpenAIEmbeddingProvider(getAiEnv().OPENAI_API_KEY);
  return provider;
}

export type { EmbeddingProvider } from "./types";
export { EmbeddingError } from "./types";
