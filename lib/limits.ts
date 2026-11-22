/** Central limits. Change here, not at call sites. */
export const LIMITS = {
  /** Sources per assistant (MVP cost control). */
  maxSourcesPerAssistant: 50,
  file: {
    maxBytes: 8 * 1024 * 1024,
    allowed: [
      { ext: ".pdf", mime: "application/pdf", kind: "pdf" },
      { ext: ".txt", mime: "text/plain", kind: "txt" },
    ],
  },
  faq: { maxQuestionChars: 300, maxAnswerChars: 8000 },
  /** Extracted text above this is truncated (and the source notes it). */
  maxExtractedChars: 500_000,
  maxPdfPages: 200,
  crawl: {
    timeoutMs: 15_000,
    maxRedirects: 3,
    maxBytes: 3 * 1024 * 1024,
    userAgentToken: "PebbleBot",
  },
  chunk: { targetTokens: 500, overlapTokens: 50, maxTokens: 800 },
  embedding: {
    model: "text-embedding-3-small",
    dimensions: 1536,
    /** Chunks embedded per job step. */
    batchSize: 32,
    maxInputTokens: 8191,
  },
} as const;
