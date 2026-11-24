import "server-only";
import { AppError } from "@/lib/errors";
import { LIMITS } from "@/lib/limits";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";
import type { WorkspaceContext } from "@/lib/auth/session";
import type { ChatErrorCode, ChatEvent, ChatSource } from "@/lib/chat-events";
import type { ChatRequest as ChatInput } from "@/lib/validation/chat";
import { getChatModel } from "@/server/ai/chat";
import { ChatModelError, type ChatModel, type ChatUsage } from "@/server/ai/chat/types";
import { EmbeddingError } from "@/server/ai/embeddings/types";
import {
  buildMessages,
  type HistoryTurn,
  type PromptSource,
} from "@/server/ai/prompts/assistant-prompt";
import { createNoAnswerGate } from "@/server/ai/prompts/no-answer-gate";
import { detectSmallTalk, SMALL_TALK_REPLIES } from "@/server/ai/prompts/small-talk";
import { VectorRetriever } from "@/server/ai/retrieval/retriever";
import type { RetrievedChunk, Retriever } from "@/server/ai/retrieval/types";
import { countTokens } from "@/server/ingestion/chunking/chunker";
import * as repo from "@/server/repositories/chat";
import * as usageRepo from "@/server/repositories/usage";
import { getAssistantOrThrow } from "@/server/services/assistants";
import { getPlanState } from "@/server/services/plans";
import type { Assistant } from "@/types/assistant";

// ---------- dependencies (injectable so the whole flow is testable without network) ----------

export interface ChatStore {
  conversationExists(scope: repo.Scope, id: string): Promise<boolean>;
  createConversation(
    scope: repo.Scope,
    input: { title: string; userId: string },
  ): Promise<string>;
  insertUserMessage(
    scope: repo.Scope,
    conversationId: string,
    input: { content: string; clientMessageId: string },
  ): Promise<"ok" | "duplicate">;
  recentMessages(
    scope: repo.Scope,
    conversationId: string,
    limit: number,
  ): Promise<HistoryTurn[]>;
  insertAssistantMessage(
    scope: repo.Scope,
    conversationId: string,
    row: repo.AssistantMessageRow,
  ): Promise<string>;
  /** One metering row per reply. Must never block or fail a chat. */
  recordUsage(event: usageRepo.UsageEventInput): Promise<void>;
  /** False once the workspace has used its plan's messages for this billing period. */
  withinMonthlyAllowance(workspaceId: string): Promise<boolean>;
}

export interface ChatDeps {
  model: ChatModel;
  retriever: Retriever;
  store: ChatStore;
  getAssistant: (
    ctx: Pick<WorkspaceContext, "db" | "workspace">,
    id: string,
  ) => Promise<Assistant>;
  now: () => number;
}

function defaultStore(): ChatStore {
  const admin = createAdminClient();
  return {
    conversationExists: (s, id) => repo.conversationExists(admin, s, id),
    createConversation: (s, i) => repo.createConversation(admin, s, i),
    insertUserMessage: (s, c, i) => repo.insertUserMessage(admin, s, c, i),
    recentMessages: (s, c, l) => repo.recentMessages(admin, s, c, l),
    insertAssistantMessage: (s, c, r) => repo.insertAssistantMessage(admin, s, c, r),
    recordUsage: (e) => usageRepo.insertUsageEvent(admin, e),
    withinMonthlyAllowance: async (workspaceId) =>
      (await getPlanState(admin, workspaceId)).messages.level !== "limit",
  };
}

export function defaultChatDeps(): ChatDeps {
  return {
    model: getChatModel(),
    retriever: new VectorRetriever(),
    store: defaultStore(),
    getAssistant: getAssistantOrThrow,
    now: () => Date.now(),
  };
}

// ---------- helpers ----------

type Ctx = Pick<WorkspaceContext, "db" | "workspace" | "user">;

const SAFE_MESSAGES: Record<ChatErrorCode, string> = {
  rate_limited: "The assistant is busy right now. Please try again in a moment.",
  timeout: "That took too long. Please try again.",
  unavailable: "The assistant is unavailable right now. Please try again later.",
  bad_request: "We couldn't process that message.",
  conflict: "That message was already sent.",
  internal: "Something went wrong. Please try again.",
};

function toErrorCode(err: unknown): ChatErrorCode {
  if (err instanceof ChatModelError) {
    if (err.code === "rate_limited") return "rate_limited";
    if (err.code === "timeout") return "timeout";
    if (err.code === "bad_request") return "bad_request";
    return "unavailable"; // auth, quota, provider errors: not the customer's problem to act on
  }
  if (err instanceof EmbeddingError) return "unavailable";
  return "internal";
}

/** Safe-to-log summary of any thrown value (Postgres/PostgREST errors are plain objects, not Errors). */
export function describeError(err: unknown): {
  errorName: string;
  errorCode?: string;
  errorMessage?: string;
} {
  const e = err as { code?: unknown; message?: unknown } | null;
  return {
    errorName: err instanceof Error ? err.name : typeof err,
    errorCode: typeof e?.code === "string" ? e.code : undefined,
    errorMessage: typeof e?.message === "string" ? e.message.slice(0, 300) : undefined,
  };
}

/** Short follow-ups ("and on Sundays?") are searched together with the previous question. */
export function retrievalQuery(question: string, history: HistoryTurn[]): string {
  const lastUser = [...history].reverse().find((h) => h.role === "user");
  const q =
    lastUser && question.length < 80 ? `${lastUser.content}\n${question}` : question;
  return q.slice(0, 1500);
}

/** Groups relevant chunks by source, numbers the sources, and keeps within the token budget. */
export function buildSources(
  chunks: RetrievedChunk[],
  maxTokens: number = LIMITS.chat.maxContextTokens,
): { promptSources: PromptSource[]; meta: Map<number, ChatSource> } {
  const promptSources: PromptSource[] = [];
  const meta = new Map<number, ChatSource>();
  const numberBySource = new Map<string, number>();
  let used = 0;

  for (const c of chunks) {
    const cost = countTokens(c.content);
    if (promptSources.length > 0 && used + cost > maxTokens) continue;
    used += cost;

    let n = numberBySource.get(c.sourceId);
    if (!n) {
      n = promptSources.length + 1;
      numberBySource.set(c.sourceId, n);
      promptSources.push({ n, title: c.sourceTitle, url: c.sourceUrl, excerpts: [] });
      meta.set(n, { n, title: c.sourceTitle, url: c.sourceUrl, kind: c.sourceType });
    }
    promptSources[n - 1].excerpts.push(c.content);
  }
  return { promptSources, meta };
}

/** The owner's "About your business" text, offered to the model as one more source. */
export const PROFILE_TITLE = "About the business";
const PROFILE_MIN_CHARS = 20;

export function profileText(a: Pick<Assistant, "business_description">): string | null {
  const text = a.business_description.trim();
  return text.length >= PROFILE_MIN_CHARS ? text : null;
}

/** Adds the profile as the last numbered source, so retrieved sources keep their numbers. */
export function withProfileSource(
  built: { promptSources: PromptSource[]; meta: Map<number, ChatSource> },
  profile: string | null,
) {
  if (!profile) return built;
  const n = built.promptSources.length + 1;
  built.promptSources.push({ n, title: PROFILE_TITLE, url: null, excerpts: [profile] });
  built.meta.set(n, { n, title: PROFILE_TITLE, url: null, kind: "profile" });
  return built;
}

/** Sources to show: those the answer cites; if it cites none, the best-matching one. */
export function citedSources(text: string, meta: Map<number, ChatSource>): ChatSource[] {
  const cited = new Set<number>();
  for (const m of text.matchAll(/\[(\d{1,2})\]/g)) {
    const n = Number(m[1]);
    if (meta.has(n)) cited.add(n);
  }
  const numbers = cited.size > 0 ? [...cited].sort((a, b) => a - b) : [1];
  return numbers.map((n) => meta.get(n)).filter((s): s is ChatSource => !!s);
}

export function estimateCostUsd(usage: ChatUsage): number {
  const { inputPerMTok, outputPerMTok } = LIMITS.chat.pricing;
  return (
    (usage.promptTokens * inputPerMTok + usage.completionTokens * outputPerMTok) /
    1_000_000
  );
}

// ---------- 1. prepare: everything that should fail with a normal HTTP error ----------

export interface PreparedChat {
  assistant: Assistant;
  scope: repo.Scope;
  conversationId: string;
  history: HistoryTurn[];
  question: string;
}

/**
 * Checks access, resolves or creates the conversation and records the customer's
 * message. Throws AppError (not_found, conflict) BEFORE any streaming starts.
 */
export async function prepareChat(
  ctx: Ctx,
  assistantId: string,
  input: ChatInput,
  deps: ChatDeps = defaultChatDeps(),
): Promise<PreparedChat> {
  const assistant = await deps.getAssistant(ctx, assistantId); // membership + workspace check
  const scope = { workspaceId: ctx.workspace.id, assistantId: assistant.id };

  let conversationId = input.conversationId;
  if (conversationId) {
    // the conversation must belong to THIS assistant in THIS workspace
    if (!(await deps.store.conversationExists(scope, conversationId))) {
      throw new AppError("not_found", "Conversation not found.");
    }
  } else {
    conversationId = await deps.store.createConversation(scope, {
      title: input.message.slice(0, 80),
      userId: ctx.user.id,
    });
  }

  const history = await deps.store.recentMessages(
    scope,
    conversationId,
    LIMITS.chat.historyMessages,
  );
  const saved = await deps.store.insertUserMessage(scope, conversationId, {
    content: input.message,
    clientMessageId: input.clientMessageId,
  });
  if (saved === "duplicate") throw new AppError("conflict", SAFE_MESSAGES.conflict);

  return { assistant, scope, conversationId, history, question: input.message };
}

// ---------- 2. run: retrieval, grounded generation, persistence ----------

export async function* runChat(
  p: PreparedChat,
  deps: ChatDeps = defaultChatDeps(),
  signal?: AbortSignal,
): AsyncGenerator<ChatEvent> {
  const started = deps.now();
  const { assistant, scope, conversationId } = p;
  const fallback = assistant.fallback_message;

  yield { type: "meta", conversationId };

  const save = async (
    row: Omit<repo.AssistantMessageRow, "latencyMs">,
  ): Promise<string> => {
    let messageId: string;
    try {
      messageId = await deps.store.insertAssistantMessage(scope, conversationId, {
        ...row,
        latencyMs: deps.now() - started,
      });
    } catch (err) {
      logger.error("chat_persist_failed", {
        message: err instanceof Error ? err.message : "unknown",
      });
      messageId = crypto.randomUUID();
    }
    // Metering is separate from the transcript: it must still be counted if saving the
    // message failed, and a metering failure must never break the chat.
    try {
      await deps.store.recordUsage({
        workspaceId: scope.workspaceId,
        assistantId: scope.assistantId,
        conversationId,
        // Only a completed model answer counts against a plan; greetings, "nothing found"
        // fallbacks and failures cost the customer nothing.
        counted: row.status === "completed" && row.model !== null,
        usedFallback: row.usedFallback,
        model: row.model,
        promptTokens: row.promptTokens ?? 0,
        completionTokens: row.completionTokens ?? 0,
        costUsd: row.costUsd ?? 0,
      });
    } catch (err) {
      logger.error("usage_record_failed", {
        message: err instanceof Error ? err.message : "unknown",
      });
    }
    return messageId;
  };

  // --- greetings, thanks and goodbyes: answer directly, no search and no model call ---
  const smallTalk = detectSmallTalk(p.question, assistant.language);
  if (smallTalk) {
    const reply = SMALL_TALK_REPLIES[smallTalk];
    yield { type: "delta", text: reply };
    const messageId = await save({
      content: reply,
      status: "completed",
      sources: [],
      retrieval: [],
      usedFallback: false,
      model: null,
      promptTokens: null,
      completionTokens: null,
      costUsd: null,
      errorCode: null,
    });
    yield { type: "done", messageId, usedFallback: false, sources: [] };
    return;
  }

  // --- plan limit: before any paid work (embedding, search, model). Over the monthly
  // allowance the owner's fallback message is shown, as docs/pricing.md promises. ---
  let withinPlan = true;
  try {
    withinPlan = await deps.store.withinMonthlyAllowance(scope.workspaceId);
  } catch (err) {
    // If the plan cannot be read, keep serving; the daily cap and rate limits still bound cost.
    logger.error("quota_check_failed", {
      message: err instanceof Error ? err.message : "unknown",
    });
  }
  if (!withinPlan) {
    logger.warn("monthly_allowance_reached", { assistantId: scope.assistantId });
    yield { type: "delta", text: fallback };
    const messageId = await save({
      content: fallback,
      status: "completed",
      sources: [],
      retrieval: [],
      usedFallback: true,
      model: null,
      promptTokens: null,
      completionTokens: null,
      costUsd: null,
      errorCode: "plan_limit",
    });
    yield { type: "done", messageId, usedFallback: true, sources: [] };
    return;
  }

  // --- retrieve ---
  let retrieved: RetrievedChunk[];
  try {
    retrieved = await deps.retriever.search({
      workspaceId: scope.workspaceId,
      assistantId: scope.assistantId,
      query: retrievalQuery(p.question, p.history),
      limit: LIMITS.chat.topK,
    });
  } catch (err) {
    const code = toErrorCode(err);
    // Database and provider errors carry a short code and message that contain no secrets;
    // without them an "internal" failure is impossible to diagnose.
    logger.error("chat_retrieval_failed", { code, ...describeError(err) });
    await save(failedRow(code));
    yield { type: "error", code, message: SAFE_MESSAGES[code] };
    return;
  }

  const relevant = retrieved.filter((c) => c.similarity >= LIMITS.chat.minSimilarity);
  // Trace for tuning: the closest matches, including ones the cutoff dropped, so a fallback
  // can be explained ("best chunk scored 0.17, cutoff 0.20") instead of guessed at.
  const trace = retrieved.slice(0, 5).map((c) => ({
    chunk_id: c.chunkId,
    source_id: c.sourceId,
    similarity: Math.round(c.similarity * 1000) / 1000,
    used: c.similarity >= LIMITS.chat.minSimilarity,
  }));

  // --- nothing relevant AND no owner description: fallback WITHOUT calling the model ---
  const profile = profileText(assistant);
  if (relevant.length === 0 && !profile) {
    yield { type: "delta", text: fallback };
    const messageId = await save({
      content: fallback,
      status: "completed",
      sources: [],
      retrieval: trace,
      usedFallback: true,
      model: null,
      promptTokens: null,
      completionTokens: null,
      costUsd: null,
      errorCode: null,
    });
    yield { type: "done", messageId, usedFallback: true, sources: [] };
    return;
  }

  // --- grounded generation ---
  const { promptSources, meta } = withProfileSource(buildSources(relevant), profile);
  const messages = buildMessages({
    assistant,
    sources: promptSources,
    history: p.history,
    question: p.question,
  });

  const gate = createNoAnswerGate();
  let shown = "";
  let usage: ChatUsage = { promptTokens: 0, completionTokens: 0 };

  try {
    for await (const e of deps.model.stream({
      messages,
      maxOutputTokens: LIMITS.chat.maxOutputTokens,
      temperature: LIMITS.chat.temperature,
      signal,
    })) {
      if (e.type === "delta") {
        const out = gate.push(e.text);
        if (out) {
          shown += out;
          yield { type: "delta", text: out };
        }
      } else {
        usage = e.usage;
      }
    }
    const tail = gate.end();
    if (tail) {
      shown += tail;
      yield { type: "delta", text: tail };
    }
  } catch (err) {
    if (err instanceof ChatModelError && err.code === "aborted") {
      // the customer left: record it, say nothing to a closed connection
      await save({ ...failedRow("aborted"), content: shown });
      return;
    }
    const code = toErrorCode(err);
    logger.error("chat_generation_failed", {
      code,
      provider: err instanceof ChatModelError ? err.code : "other",
    });
    await save({ ...failedRow(code), content: shown, retrieval: trace });
    yield { type: "error", code, message: SAFE_MESSAGES[code] };
    return;
  }

  // The model said it could not answer from the sources (or said nothing): use the owner's fallback.
  if (gate.isNoAnswer || shown.trim() === "") {
    yield { type: "delta", text: fallback };
    const messageId = await save({
      content: fallback,
      status: "completed",
      sources: [],
      retrieval: trace,
      usedFallback: true,
      model: deps.model.model,
      promptTokens: usage.promptTokens,
      completionTokens: usage.completionTokens,
      costUsd: estimateCostUsd(usage),
      errorCode: null,
    });
    yield { type: "done", messageId, usedFallback: true, sources: [] };
    return;
  }

  const content = shown.trim();
  const sources = citedSources(content, meta);
  const messageId = await save({
    content,
    status: "completed",
    sources,
    retrieval: trace,
    usedFallback: false,
    model: deps.model.model,
    promptTokens: usage.promptTokens,
    completionTokens: usage.completionTokens,
    costUsd: estimateCostUsd(usage),
    errorCode: null,
  });
  yield { type: "done", messageId, usedFallback: false, sources };
}

function failedRow(code: string): Omit<repo.AssistantMessageRow, "latencyMs"> {
  return {
    content: "",
    status: "failed",
    sources: [],
    retrieval: [],
    usedFallback: false,
    model: null,
    promptTokens: null,
    completionTokens: null,
    costUsd: null,
    errorCode: code,
  };
}
