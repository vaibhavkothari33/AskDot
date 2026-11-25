import "server-only";
import { timingSafeEqual, createHash } from "node:crypto";
import { originAllowed } from "@/lib/domains";
import { AppError } from "@/lib/errors";
import { LIMITS } from "@/lib/limits";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ChatEvent } from "@/lib/chat-events";
import type { CorsState } from "@/lib/api/public-handler";
import { productConfig } from "@/lib/config";
import { DEFAULT_WIDGET } from "@/lib/validation/widget";
import type { PublicWidgetConfig } from "@/lib/widget-types";
import type { ChatRequest } from "@/lib/validation/chat";
import * as repo from "@/server/repositories/widget";
import {
  defaultChatDeps,
  type ChatDeps,
  type PreparedChat,
} from "@/server/services/chat";
import { PLANS } from "@/lib/plans";
import { isWorkspaceBanned } from "@/server/repositories/moderation";
import { getPlanFor } from "@/server/services/plans";
import type { Assistant } from "@/types/assistant";

// ---------- dependencies (injectable for tests) ----------

export interface PublicStore {
  getBotByPublicId(publicId: string): Promise<Assistant | null>;
  getBotById(id: string): Promise<Assistant | null>;
  domainNames(assistantId: string): Promise<string[]>;
  widgetConfig(
    workspaceId: string,
    assistantId: string,
  ): Promise<repo.WidgetConfigRow | null>;
  createConversation(
    scope: { workspaceId: string; assistantId: string },
    visitorId: string,
  ): Promise<string>;
  getConversation(id: string): Promise<repo.WidgetConversation | null>;
  rateLimit(
    key: string,
    limit: number,
    windowSeconds: number,
  ): Promise<repo.RateLimitResult>;
  /** Messages per day one assistant may answer on this workspace's plan. */
  dailyCapFor(workspaceId: string): Promise<number>;
  /** True when an admin has suspended the workspace: its widget stops everywhere. */
  isSuspended(workspaceId: string): Promise<boolean>;
}

export interface PublicDeps {
  store: PublicStore;
  chat: () => ChatDeps;
  /** True only during local development: lets a page on localhost use the widget. */
  allowLocalhost: boolean;
}

export function defaultPublicDeps(): PublicDeps {
  const admin = createAdminClient();
  return {
    store: {
      getBotByPublicId: (id) => repo.getBotByPublicId(admin, id),
      getBotById: (id) => repo.getBotById(admin, id),
      domainNames: (id) => repo.listDomainNames(admin, id),
      widgetConfig: (ws, a) => repo.getWidgetConfig(admin, ws, a),
      createConversation: (s, v) => repo.createWidgetConversation(admin, s, v),
      getConversation: (id) => repo.getWidgetConversation(admin, id),
      rateLimit: (k, l, w) => repo.checkRateLimit(admin, k, l, w),
      isSuspended: (workspaceId) => isWorkspaceBanned(admin, workspaceId),
      dailyCapFor: async (workspaceId) => {
        try {
          return (await getPlanFor(admin, workspaceId)).dailyPerAssistant;
        } catch (err) {
          // plan unreadable: fall back to the lowest cap rather than an unlimited one
          logger.error("daily_cap_lookup_failed", {
            message: err instanceof Error ? err.message : "unknown",
          });
          return PLANS.free.dailyPerAssistant;
        }
      },
    },
    chat: defaultChatDeps,
    allowLocalhost: process.env.NODE_ENV === "development",
  };
}

// ---------- shared checks ----------

const PUBLIC_ID = /^bot_[a-f0-9]{20}$/;
const NOT_ALLOWED = "This website isn't allowed to use this assistant.";
const UNAVAILABLE = "This assistant isn't available right now.";

const digest = (s: string) => createHash("sha256").update(s).digest();
/** Constant-time comparison so a wrong visitor id can't be guessed byte by byte. */
export function sameSecret(
  a: string | null | undefined,
  b: string | null | undefined,
): boolean {
  if (!a || !b) return false;
  return timingSafeEqual(digest(a), digest(b));
}

async function botByPublicId(deps: PublicDeps, publicId: string) {
  if (!PUBLIC_ID.test(publicId)) throw new AppError("not_found", "Assistant not found.");
  const bot = await deps.store.getBotByPublicId(publicId);
  if (!bot) throw new AppError("not_found", "Assistant not found.");
  return bot;
}

/** The browser's Origin must be on the assistant's list. Marks it allowed for CORS on success. */
async function requireAllowedOrigin(
  deps: PublicDeps,
  bot: Assistant,
  origin: string | null,
  cors: CorsState,
) {
  const domains = await deps.store.domainNames(bot.id);
  if (!originAllowed(origin, domains, { allowLocalhost: deps.allowLocalhost })) {
    throw new AppError("forbidden", NOT_ALLOWED);
  }
  cors.allowedOrigin = origin;
}

/** Published, and its account has not been suspended. */
async function requireLive(deps: PublicDeps, bot: Assistant) {
  if (bot.status !== "published" || (await deps.store.isSuspended(bot.workspace_id))) {
    throw new AppError("forbidden", UNAVAILABLE);
  }
}

async function enforce(
  deps: PublicDeps,
  key: string,
  rule: { limit: number; windowSeconds: number },
  message: string,
) {
  const r = await deps.store.rateLimit(key, rule.limit, rule.windowSeconds);
  if (!r.allowed) {
    throw new AppError("rate_limited", message, {
      retryAfterSeconds: r.retryAfterSeconds,
    });
  }
}

// ---------- config ----------

export type { PublicWidgetConfig };

/**
 * Only explicitly public fields. No ids beyond what the caller already sent, no prompts,
 * no domains, no counts. `available` is false until the assistant is published.
 */
export async function getPublicConfig(
  deps: PublicDeps,
  publicId: string,
  origin: string | null,
  cors: CorsState,
  ipHash?: string,
): Promise<PublicWidgetConfig> {
  // Unauthenticated and it reads the database, so it is limited per network address too.
  if (ipHash) {
    await enforce(
      deps,
      `config-ip:${ipHash}`,
      LIMITS.widget.configPerMinute,
      "Too many requests. Please wait a moment.",
    );
  }
  const bot = await botByPublicId(deps, publicId);
  // A browser always sends Origin on cross-origin requests, so a missing Origin means a
  // non-browser caller. The data is public, so serve it, but without CORS headers.
  if (origin !== null) await requireAllowedOrigin(deps, bot, origin, cors);

  const row = await deps.store.widgetConfig(bot.workspace_id, bot.id);
  const c = row ?? DEFAULT_WIDGET;
  return {
    available:
      bot.status === "published" && !(await deps.store.isSuspended(bot.workspace_id)),
    title: c.title,
    accentColor: c.accent_color,
    position: c.position,
    welcomeMessage: c.welcome_message,
    placeholder: c.input_placeholder,
    suggestedQuestions: c.suggested_questions ?? [],
    poweredBy: c.show_branding
      ? { name: productConfig.name, url: process.env.NEXT_PUBLIC_APP_URL || "/" }
      : null,
  };
}

// ---------- conversations ----------

export async function startPublicConversation(
  deps: PublicDeps,
  args: { publicId: string; origin: string | null; visitorId: string; ipHash: string },
  cors: CorsState,
): Promise<{ conversationId: string }> {
  const bot = await botByPublicId(deps, args.publicId);
  await requireAllowedOrigin(deps, bot, args.origin, cors);
  await requireLive(deps, bot);

  await enforce(
    deps,
    `ip:${args.ipHash}`,
    LIMITS.widget.ipPerHour,
    "Too many requests. Please wait a moment.",
  );
  // The visitor id is chosen by the browser, so a bot can mint endless ids: also cap how many
  // conversations one assistant can start in total.
  await enforce(
    deps,
    `start-visitor:${bot.id}:${args.visitorId}`,
    LIMITS.widget.startPerVisitorHour,
    "You have started too many chats. Please try again later.",
  );
  await enforce(
    deps,
    `start-assistant:${bot.id}`,
    LIMITS.widget.startPerAssistantHour,
    "This assistant is busy right now. Please try again shortly.",
  );
  const conversationId = await deps.store.createConversation(
    { workspaceId: bot.workspace_id, assistantId: bot.id },
    args.visitorId,
  );
  return { conversationId };
}

// ---------- messages ----------

export type PublicChatOutcome =
  | { kind: "chat"; prepared: PreparedChat; deps: ChatDeps }
  | { kind: "cap_reached"; conversationId: string; fallback: string };

/**
 * Everything that must be true before a visitor's message is answered, in this order:
 * conversation exists and belongs to this visitor, origin is allowed, assistant is published,
 * visitor and network limits, then the assistant's daily cap.
 * Throws AppError for normal HTTP failures BEFORE any streaming starts.
 */
export async function preparePublicMessage(
  deps: PublicDeps,
  args: {
    conversationId: string;
    origin: string | null;
    visitorId: string;
    ipHash: string;
    input: ChatRequest;
  },
  cors: CorsState,
): Promise<PublicChatOutcome> {
  const convo = await deps.store.getConversation(args.conversationId);
  // same answer for "no such conversation" and "someone else's conversation"
  if (
    !convo ||
    convo.channel !== "widget" ||
    !sameSecret(convo.visitor_id, args.visitorId)
  ) {
    throw new AppError("not_found", "Conversation not found.");
  }
  const bot = await deps.store.getBotById(convo.assistant_id);
  if (!bot || bot.workspace_id !== convo.workspace_id) {
    throw new AppError("not_found", "Conversation not found.");
  }

  await requireAllowedOrigin(deps, bot, args.origin, cors);
  await requireLive(deps, bot);

  const visitorKey = `visitor:${bot.id}:${args.visitorId}`;
  await enforce(
    deps,
    `ip:${args.ipHash}`,
    LIMITS.widget.ipPerHour,
    "Too many requests. Please wait a moment.",
  );
  await enforce(
    deps,
    `${visitorKey}:min`,
    LIMITS.widget.visitorPerMinute,
    "You're sending messages too quickly. Please wait a moment.",
  );
  await enforce(
    deps,
    `${visitorKey}:day`,
    LIMITS.widget.visitorPerDay,
    "You've reached today's message limit. Please come back tomorrow.",
  );

  // the assistant's own daily budget: when it is used up, visitors get the owner's fallback message
  const dailyCap = await deps.store.dailyCapFor(bot.workspace_id);
  const cap = await deps.store.rateLimit(
    `assistant-day:${bot.id}`,
    dailyCap,
    LIMITS.widget.assistantPerDay.windowSeconds,
  );
  if (!cap.allowed) {
    logger.warn("widget_daily_cap_reached", { assistantId: bot.id });
    return {
      kind: "cap_reached",
      conversationId: convo.id,
      fallback: bot.fallback_message,
    };
  }

  const chatDeps = deps.chat();
  const scope = { workspaceId: bot.workspace_id, assistantId: bot.id };
  const history = await chatDeps.store.recentMessages(
    scope,
    convo.id,
    LIMITS.chat.historyMessages,
  );
  const saved = await chatDeps.store.insertUserMessage(scope, convo.id, {
    content: args.input.message,
    clientMessageId: args.input.clientMessageId,
  });
  if (saved === "duplicate")
    throw new AppError("conflict", "That message was already sent.");

  return {
    kind: "chat",
    deps: chatDeps,
    prepared: {
      assistant: bot,
      scope,
      conversationId: convo.id,
      history,
      question: args.input.message,
    },
  };
}

/** Stream shown when the assistant's daily budget is spent: the owner's fallback, no model call. */
export async function* capReachedEvents(
  conversationId: string,
  fallback: string,
): AsyncGenerator<ChatEvent> {
  yield { type: "meta", conversationId };
  yield { type: "delta", text: fallback };
  yield {
    type: "done",
    messageId: crypto.randomUUID(),
    usedFallback: true,
    sources: [],
  };
}

/** CORS preflight: allowed only if the Origin is on the assistant's list. */
export async function allowedOriginForBot(
  deps: PublicDeps,
  publicId: string,
  origin: string | null,
): Promise<string | null> {
  if (!origin || !PUBLIC_ID.test(publicId)) return null;
  const bot = await deps.store.getBotByPublicId(publicId);
  if (!bot) return null;
  const domains = await deps.store.domainNames(bot.id);
  return originAllowed(origin, domains, { allowLocalhost: deps.allowLocalhost })
    ? origin
    : null;
}

export async function allowedOriginForConversation(
  deps: PublicDeps,
  conversationId: string,
  origin: string | null,
): Promise<string | null> {
  if (!origin) return null;
  const convo = await deps.store.getConversation(conversationId);
  if (!convo) return null;
  const bot = await deps.store.getBotById(convo.assistant_id);
  if (!bot) return null;
  const domains = await deps.store.domainNames(bot.id);
  return originAllowed(origin, domains, { allowLocalhost: deps.allowLocalhost })
    ? origin
    : null;
}
