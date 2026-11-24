/** Central limits. Change here, not at call sites. */
export const LIMITS = {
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
  /**
   * Smaller chunks keep one topic each, which makes short questions match them better.
   * Every chunk also starts with its source title (see the ingest job).
   */
  chunk: { targetTokens: 300, overlapTokens: 40, maxTokens: 500 },
  /**
   * Bump when chunking or embedding input changes. It is mixed into the content hash, so a
   * source re-synced after a bump is re-indexed instead of being skipped as "unchanged".
   */
  index: { version: 2 },
  embedding: {
    model: "text-embedding-3-small",
    dimensions: 1536,
    /** Chunks embedded per job step. */
    batchSize: 32,
    maxInputTokens: 8191,
  },
  chat: {
    model: "gpt-4.1-mini",
    maxQuestionChars: 2000,
    /** Previous messages sent to the model for follow-up questions. */
    historyMessages: 6,
    /** Chunks fetched per question. */
    topK: 8,
    /**
     * Below this cosine similarity a chunk is treated as unrelated. Kept low on purpose:
     * short questions score low even against the right passage, and the model's own
     * "no answer" rule is the real safety net, so over-filtering only hides good answers.
     */
    minSimilarity: 0.2,
    /** Tokens of source text placed in the prompt. */
    maxContextTokens: 3500,
    maxOutputTokens: 600,
    temperature: 0.2,
    timeoutMs: 45_000,
    /** Preview chat requests per user per window. */
    rateLimit: { limit: 20, windowMs: 60_000 },
    /** USD per 1M tokens, used for ESTIMATED cost only. Update when pricing changes. */
    pricing: { inputPerMTok: 0.4, outputPerMTok: 1.6 },
  },
  /** Signed-in dashboard API: writes per user per minute (per server instance, defence in depth). */
  api: { mutations: { limit: 120, windowMs: 60_000 } },
  /** New knowledge sources per workspace per hour. Each one costs a crawl or an embedding run. */
  sourcesPerHour: { limit: 30, windowSeconds: 3_600 },
  /**
   * Public widget limits. Anonymous visitors spend the owner's AI credit, so these are
   * deliberately tight. Windows are fixed (UTC) and counted in Postgres.
   */
  widget: {
    /** Per visitor (random id kept in their browser). */
    visitorPerMinute: { limit: 10, windowSeconds: 60 },
    visitorPerDay: { limit: 40, windowSeconds: 86_400 },
    /** Per assistant, all visitors together. Plan-based caps arrive with metering (docs/pricing.md). */
    assistantPerDay: { limit: 100, windowSeconds: 86_400 },
    /** Per network address (stored only as a keyed hash). */
    ipPerHour: { limit: 60, windowSeconds: 3_600 },
    /** Widget settings loads per network address. Browsers also cache them for 30 seconds. */
    configPerMinute: { limit: 120, windowSeconds: 60 },
    /** New conversations, so one visitor or one site cannot flood the database with empty chats. */
    startPerVisitorHour: { limit: 10, windowSeconds: 3_600 },
    startPerAssistantHour: { limit: 300, windowSeconds: 3_600 },
    /** Visitor chats are deleted after this many days. */
    retentionDays: 30,
  },
} as const;
