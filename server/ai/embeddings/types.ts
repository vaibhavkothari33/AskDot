/** Provider-neutral embedding contract. SDK/HTTP details live in adapters only. */
export interface EmbeddingProvider {
  readonly model: string;
  readonly dimensions: number;
  embedDocuments(texts: string[]): Promise<{ embeddings: number[][]; tokens: number }>;
  embedQuery(text: string): Promise<number[]>;
}

/** Error with a message that is safe to show to customers. */
export class EmbeddingError extends Error {
  constructor(
    message: string,
    readonly retryable: boolean,
  ) {
    super(message);
    this.name = "EmbeddingError";
  }
}
