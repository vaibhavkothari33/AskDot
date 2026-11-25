import { describe, expect, it, vi } from "vitest";
import type { CorsState } from "@/lib/api/public-handler";
import { AppError } from "@/lib/errors";
import { corsHeaders, hashIp } from "@/server/security/cors";
import type { ChatDeps } from "@/server/services/chat";
import {
  allowedOriginForBot,
  allowedOriginForConversation,
  capReachedEvents,
  getPublicConfig,
  preparePublicMessage,
  sameSecret,
  startPublicConversation,
  type PublicDeps,
  type PublicStore,
} from "@/server/services/public-widget";
import type { Assistant } from "@/types/assistant";

// ---------- fixtures ----------

const WS = "00000000-0000-4000-8000-000000000001";
const AS = "00000000-0000-4000-8000-000000000011";
const AS_OTHER = "00000000-0000-4000-8000-000000000022";
const WS_OTHER = "00000000-0000-4000-8000-000000000002";
const PUBLIC_ID = "bot_0123456789abcdef0123";
const OTHER_PUBLIC_ID = "bot_fedcba9876543210fedc";
const VISITOR = "11111111-1111-4111-8111-111111111111";
const OTHER_VISITOR = "22222222-2222-4222-8222-222222222222";
const CONVO = "33333333-3333-4333-8333-333333333333";
const ORIGIN = "https://www.larkspur.example";

function bot(over: Partial<Assistant> = {}): Assistant {
  return {
    id: AS,
    workspace_id: WS,
    public_id: PUBLIC_ID,
    name: "Larkspur Bakery assistant",
    business_description: "A bakery with a long enough description.",
    instructions: "",
    language: "en",
    fallback_message: "Sorry, call us on 020 7946 0000.",
    status: "published",
    created_at: "",
    updated_at: "",
    ...over,
  };
}

interface Harness {
  deps: PublicDeps;
  store: PublicStore;
  chatStore: {
    recentMessages: ReturnType<typeof vi.fn>;
    insertUserMessage: ReturnType<typeof vi.fn>;
  };
  rateCalls: { key: string; limit: number; windowSeconds: number }[];
  created: { scope: { workspaceId: string; assistantId: string }; visitorId: string }[];
  /** Keys that should be denied by the rate limiter. */
  deny: Set<string>;
}

function harness(
  opts: {
    status?: Assistant["status"];
    domains?: string[];
    allowLocalhost?: boolean;
    dailyCap?: number;
    suspended?: boolean;
    convoVisitor?: string;
    config?: Awaited<ReturnType<PublicStore["widgetConfig"]>>;
  } = {},
): Harness {
  const deny = new Set<string>();
  const rateCalls: Harness["rateCalls"] = [];
  const created: Harness["created"] = [];
  const bots: Record<string, Assistant> = {
    [PUBLIC_ID]: bot({ status: opts.status ?? "published" }),
    [OTHER_PUBLIC_ID]: bot({
      id: AS_OTHER,
      workspace_id: WS_OTHER,
      public_id: OTHER_PUBLIC_ID,
      name: "Other",
    }),
  };
  const domains: Record<string, string[]> = {
    [AS]: opts.domains ?? ["larkspur.example"],
    [AS_OTHER]: ["other.example"],
  };

  const store: PublicStore = {
    getBotByPublicId: async (id) => bots[id] ?? null,
    getBotById: async (id) => Object.values(bots).find((b) => b.id === id) ?? null,
    domainNames: async (id) => domains[id] ?? [],
    widgetConfig: async () => opts.config ?? null,
    createConversation: async (scope, visitorId) => {
      created.push({ scope, visitorId });
      return CONVO;
    },
    getConversation: async (id) =>
      id === CONVO
        ? {
            id: CONVO,
            workspace_id: WS,
            assistant_id: AS,
            visitor_id: opts.convoVisitor ?? VISITOR,
            channel: "widget",
          }
        : id === "preview-convo"
          ? {
              id,
              workspace_id: WS,
              assistant_id: AS,
              visitor_id: null,
              channel: "preview",
            }
          : null,
    rateLimit: async (key, limit, windowSeconds) => {
      rateCalls.push({ key, limit, windowSeconds });
      return deny.has(key)
        ? { allowed: false, hits: limit + 1, retryAfterSeconds: 17 }
        : { allowed: true, hits: 1, retryAfterSeconds: 0 };
    },
    dailyCapFor: async () => opts.dailyCap ?? 100,
    isSuspended: async () => opts.suspended ?? false,
  };

  const chatStore = {
    recentMessages: vi.fn().mockResolvedValue([{ role: "user", content: "earlier" }]),
    insertUserMessage: vi.fn().mockResolvedValue("ok"),
  };
  const deps: PublicDeps = {
    store,
    chat: () => ({ store: chatStore }) as unknown as ChatDeps,
    allowLocalhost: opts.allowLocalhost ?? false,
  };
  return { deps, store, chatStore, rateCalls, created, deny };
}

const cors = (): CorsState => ({ allowedOrigin: null });
const input = {
  message: "hours?",
  clientMessageId: "44444444-4444-4444-8444-444444444444",
};
const args = (over: Record<string, unknown> = {}) => ({
  conversationId: CONVO,
  origin: ORIGIN,
  visitorId: VISITOR,
  ipHash: "iphash",
  input,
  ...over,
});
const reject = (p: Promise<unknown>) =>
  p.then(
    () => null,
    (e) => e as AppError,
  );

// ---------- public config ----------

describe("getPublicConfig", () => {
  it("returns only public fields for an allowed origin, and enables CORS for it", async () => {
    const h = harness();
    const c = cors();
    const config = await getPublicConfig(h.deps, PUBLIC_ID, ORIGIN, c);
    expect(c.allowedOrigin).toBe(ORIGIN);
    expect(Object.keys(config).sort()).toEqual([
      "accentColor",
      "available",
      "placeholder",
      "position",
      "poweredBy",
      "suggestedQuestions",
      "title",
      "welcomeMessage",
    ]);
    // nothing internal: no ids, prompts, domains, counts, fallback text
    const json = JSON.stringify(config);
    for (const secret of [
      AS,
      WS,
      PUBLIC_ID,
      "larkspur.example",
      "020 7946",
      "instructions",
    ]) {
      expect(json).not.toContain(secret);
    }
    expect(config.available).toBe(true);
    expect(config.poweredBy).not.toBeNull();
  });

  it("uses saved settings and can hide the branding", async () => {
    const h = harness({
      config: {
        title: "Ask Larkspur",
        accent_color: "#ff0000",
        position: "left",
        welcome_message: "Welcome!",
        input_placeholder: "Question…",
        suggested_questions: ["Do you deliver?"],
        show_branding: false,
      },
    });
    const config = await getPublicConfig(h.deps, PUBLIC_ID, ORIGIN, cors());
    expect(config).toMatchObject({
      title: "Ask Larkspur",
      accentColor: "#ff0000",
      position: "left",
      suggestedQuestions: ["Do you deliver?"],
      poweredBy: null,
    });
  });

  it("reports an unpublished assistant as unavailable instead of an error", async () => {
    const h = harness({ status: "draft" });
    expect((await getPublicConfig(h.deps, PUBLIC_ID, ORIGIN, cors())).available).toBe(
      false,
    );
  });

  it.each([
    "https://evil.example",
    "https://larkspur.example.evil.com",
    "https://evillarkspur.example",
    "null",
  ])("refuses origin %s without enabling CORS", async (origin) => {
    const c = cors();
    const err = await reject(getPublicConfig(harness().deps, PUBLIC_ID, origin, c));
    expect(err).toMatchObject({ code: "forbidden" });
    expect(c.allowedOrigin).toBeNull();
  });

  it("serves non-browser callers (no Origin) but never with CORS headers", async () => {
    const c = cors();
    const config = await getPublicConfig(harness().deps, PUBLIC_ID, null, c);
    expect(config.title).toBeTruthy();
    expect(c.allowedOrigin).toBeNull();
  });

  it("returns not found for malformed or unknown ids (and does not query for malformed ones)", async () => {
    const h = harness();
    const spy = vi.spyOn(h.store, "getBotByPublicId");
    for (const id of [
      "nope",
      "bot_short",
      "BOT_0123456789ABCDEF0123",
      "bot_0123456789abcdef012g",
      "'; drop table",
    ]) {
      expect(await reject(getPublicConfig(h.deps, id, ORIGIN, cors()))).toMatchObject({
        code: "not_found",
      });
    }
    expect(spy).not.toHaveBeenCalled();
    expect(
      await reject(getPublicConfig(h.deps, "bot_aaaaaaaaaaaaaaaaaaaa", ORIGIN, cors())),
    ).toMatchObject({ code: "not_found" });
  });

  it("a website allowed for one assistant cannot use another", async () => {
    const err = await reject(
      getPublicConfig(harness().deps, OTHER_PUBLIC_ID, ORIGIN, cors()),
    );
    expect(err).toMatchObject({ code: "forbidden" });
  });

  it("allows localhost only when development mode is on", async () => {
    expect(
      await reject(
        getPublicConfig(harness().deps, PUBLIC_ID, "http://localhost:4000", cors()),
      ),
    ).toMatchObject({ code: "forbidden" });
    const dev = harness({ allowLocalhost: true });
    const c = cors();
    await getPublicConfig(dev.deps, PUBLIC_ID, "http://localhost:4000", c);
    expect(c.allowedOrigin).toBe("http://localhost:4000");
  });

  it("refuses everyone until the owner adds a domain", async () => {
    const err = await reject(
      getPublicConfig(harness({ domains: [] }).deps, PUBLIC_ID, ORIGIN, cors()),
    );
    expect(err).toMatchObject({ code: "forbidden" });
  });
});

describe("a suspended account", () => {
  it("reports the widget as unavailable", async () => {
    const h = harness({ suspended: true });
    const config = await getPublicConfig(h.deps, PUBLIC_ID, ORIGIN, cors());
    expect(config.available).toBe(false);
  });

  it("answers no visitor messages", async () => {
    const err = await reject(
      preparePublicMessage(harness({ suspended: true }).deps, args(), cors()),
    );
    expect(err).toMatchObject({ code: "forbidden" });
  });
});

// ---------- starting a conversation ----------

describe("abuse limits on the public endpoints", () => {
  it("limits settings loads per network address, before touching the database", async () => {
    const h = harness();
    h.deny.add("config-ip:iphash");
    const err = await reject(
      getPublicConfig(h.deps, PUBLIC_ID, ORIGIN, cors(), "iphash"),
    );
    expect(err).toMatchObject({ code: "rate_limited" });
    // it stopped at the limiter: nothing else was checked
    expect(h.rateCalls.map((c) => c.key)).toEqual(["config-ip:iphash"]);
  });

  it("does not rate limit settings loads when no address is given (server-side callers)", async () => {
    const h = harness();
    await getPublicConfig(h.deps, PUBLIC_ID, ORIGIN, cors());
    expect(h.rateCalls.some((c) => c.key.startsWith("config-ip:"))).toBe(false);
  });

  it("caps new conversations per visitor id and per assistant", async () => {
    for (const key of [`start-visitor:${AS}:${VISITOR}`, `start-assistant:${AS}`]) {
      const h = harness();
      h.deny.add(key);
      const err = await reject(
        startPublicConversation(
          h.deps,
          { publicId: PUBLIC_ID, origin: ORIGIN, visitorId: VISITOR, ipHash: "iphash" },
          cors(),
        ),
      );
      expect(err).toMatchObject({ code: "rate_limited" });
      expect(h.created).toHaveLength(0);
    }
  });
});

describe("startPublicConversation", () => {
  const start = (h: Harness, over: Record<string, unknown> = {}) =>
    startPublicConversation(
      h.deps,
      {
        publicId: PUBLIC_ID,
        origin: ORIGIN,
        visitorId: VISITOR,
        ipHash: "iphash",
        ...over,
      },
      cors(),
    );

  it("creates a widget conversation owned by the visitor, scoped to the right assistant", async () => {
    const h = harness();
    expect(await start(h)).toEqual({ conversationId: CONVO });
    expect(h.created).toEqual([
      { scope: { workspaceId: WS, assistantId: AS }, visitorId: VISITOR },
    ]);
  });

  it("requires an allowed Origin (a missing one is refused) and a published assistant", async () => {
    expect(await reject(start(harness(), { origin: null }))).toMatchObject({
      code: "forbidden",
    });
    expect(
      await reject(start(harness(), { origin: "https://evil.example" })),
    ).toMatchObject({ code: "forbidden" });
    const draft = harness({ status: "paused" });
    expect(await reject(start(draft))).toMatchObject({ code: "forbidden" });
    expect(draft.created).toHaveLength(0);
  });

  it("limits conversations per network address, using only the hash", async () => {
    const h = harness();
    h.deny.add("ip:iphash");
    const err = await reject(start(h));
    expect(err).toMatchObject({
      code: "rate_limited",
      details: { retryAfterSeconds: 17 },
    });
    expect(h.created).toHaveLength(0);
  });
});

// ---------- messages ----------

describe("preparePublicMessage", () => {
  it("accepts a valid message and prepares the chat for the right assistant, scope and history", async () => {
    const h = harness();
    const c = cors();
    const out = await preparePublicMessage(h.deps, args(), c);
    expect(out.kind).toBe("chat");
    if (out.kind !== "chat") return;
    expect(c.allowedOrigin).toBe(ORIGIN);
    expect(out.prepared).toMatchObject({
      conversationId: CONVO,
      scope: { workspaceId: WS, assistantId: AS },
      question: "hours?",
      history: [{ role: "user", content: "earlier" }],
    });
    expect(out.prepared.assistant.id).toBe(AS);
    expect(h.chatStore.insertUserMessage).toHaveBeenCalledWith(
      { workspaceId: WS, assistantId: AS },
      CONVO,
      { content: "hours?", clientMessageId: input.clientMessageId },
    );
  });

  it("treats unknown, preview and someone else's conversations identically (not found)", async () => {
    const h = harness();
    const errs = await Promise.all([
      reject(
        preparePublicMessage(
          h.deps,
          args({ conversationId: "99999999-9999-4999-8999-999999999999" }),
          cors(),
        ),
      ),
      reject(
        preparePublicMessage(h.deps, args({ conversationId: "preview-convo" }), cors()),
      ),
      reject(preparePublicMessage(h.deps, args({ visitorId: OTHER_VISITOR }), cors())),
    ]);
    for (const e of errs)
      expect(e).toMatchObject({ code: "not_found", message: "Conversation not found." });
    expect(h.chatStore.insertUserMessage).not.toHaveBeenCalled();
  });

  it("refuses a message from a website that is not allowed, even with a valid conversation and visitor", async () => {
    const h = harness();
    const c = cors();
    expect(
      await reject(
        preparePublicMessage(h.deps, args({ origin: "https://evil.example" }), c),
      ),
    ).toMatchObject({ code: "forbidden" });
    expect(
      await reject(preparePublicMessage(h.deps, args({ origin: null }), c)),
    ).toMatchObject({ code: "forbidden" });
    expect(c.allowedOrigin).toBeNull();
    expect(h.chatStore.insertUserMessage).not.toHaveBeenCalled();
  });

  it("refuses when the assistant is not published", async () => {
    for (const status of ["draft", "paused"] as const) {
      const h = harness({ status });
      expect(await reject(preparePublicMessage(h.deps, args(), cors()))).toMatchObject({
        code: "forbidden",
      });
      expect(h.chatStore.insertUserMessage).not.toHaveBeenCalled();
    }
  });

  it("enforces per-visitor minute and day limits with a retry time, and stops before saving anything", async () => {
    const minute = harness();
    minute.deny.add(`visitor:${AS}:${VISITOR}:min`);
    const e1 = await reject(preparePublicMessage(minute.deps, args(), cors()));
    expect(e1).toMatchObject({
      code: "rate_limited",
      details: { retryAfterSeconds: 17 },
    });
    expect(e1?.message).toMatch(/too quickly/);

    const day = harness();
    day.deny.add(`visitor:${AS}:${VISITOR}:day`);
    expect(
      (await reject(preparePublicMessage(day.deps, args(), cors())))?.message,
    ).toMatch(/today's message limit/);

    const ip = harness();
    ip.deny.add("ip:iphash");
    expect(await reject(preparePublicMessage(ip.deps, args(), cors()))).toMatchObject({
      code: "rate_limited",
    });

    for (const h of [minute, day, ip])
      expect(h.chatStore.insertUserMessage).not.toHaveBeenCalled();
  });

  it("uses the configured limits and keys them by assistant and visitor; the raw IP never reaches the limiter", async () => {
    const h = harness();
    await preparePublicMessage(h.deps, args({ ipHash: "HASHED" }), cors());
    expect(h.rateCalls).toEqual([
      { key: "ip:HASHED", limit: 60, windowSeconds: 3600 },
      { key: `visitor:${AS}:${VISITOR}:min`, limit: 10, windowSeconds: 60 },
      { key: `visitor:${AS}:${VISITOR}:day`, limit: 40, windowSeconds: 86400 },
      { key: `assistant-day:${AS}`, limit: 100, windowSeconds: 86400 },
    ]);
  });

  it("when the assistant's daily budget is spent, answers with the owner's fallback and does no model work", async () => {
    const h = harness();
    h.deny.add(`assistant-day:${AS}`);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const out = await preparePublicMessage(h.deps, args(), cors());
    warn.mockRestore();
    expect(out).toEqual({
      kind: "cap_reached",
      conversationId: CONVO,
      fallback: "Sorry, call us on 020 7946 0000.",
    });
    expect(h.chatStore.insertUserMessage).not.toHaveBeenCalled();
  });

  it("uses the daily cap of the workspace plan", async () => {
    const h = harness({ dailyCap: 20 });
    await preparePublicMessage(h.deps, args(), cors());
    expect(h.rateCalls.find((c) => c.key === `assistant-day:${AS}`)?.limit).toBe(20);
  });

  it("rejects a duplicate client message id", async () => {
    const h = harness();
    h.chatStore.insertUserMessage.mockResolvedValue("duplicate");
    expect(await reject(preparePublicMessage(h.deps, args(), cors()))).toMatchObject({
      code: "conflict",
    });
  });
});

describe("capReachedEvents", () => {
  it("streams the fallback as a normal finished answer flagged as a fallback", async () => {
    const events = [];
    for await (const e of capReachedEvents(CONVO, "Please call us.")) events.push(e);
    expect(events.map((e) => e.type)).toEqual(["meta", "delta", "done"]);
    expect(events[1]).toEqual({ type: "delta", text: "Please call us." });
    expect(events[2]).toMatchObject({ type: "done", usedFallback: true, sources: [] });
  });
});

// ---------- CORS preflight ----------

describe("preflight origin lookup", () => {
  it("allows a listed origin for a bot and for a conversation, refuses others, and never throws on junk", async () => {
    const h = harness();
    expect(await allowedOriginForBot(h.deps, PUBLIC_ID, ORIGIN)).toBe(ORIGIN);
    expect(
      await allowedOriginForBot(h.deps, PUBLIC_ID, "https://evil.example"),
    ).toBeNull();
    expect(await allowedOriginForBot(h.deps, PUBLIC_ID, null)).toBeNull();
    expect(await allowedOriginForBot(h.deps, "garbage", ORIGIN)).toBeNull();
    expect(
      await allowedOriginForBot(h.deps, "bot_aaaaaaaaaaaaaaaaaaaa", ORIGIN),
    ).toBeNull();

    expect(await allowedOriginForConversation(h.deps, CONVO, ORIGIN)).toBe(ORIGIN);
    expect(
      await allowedOriginForConversation(h.deps, CONVO, "https://evil.example"),
    ).toBeNull();
    expect(await allowedOriginForConversation(h.deps, "unknown", ORIGIN)).toBeNull();
    expect(await allowedOriginForConversation(h.deps, CONVO, null)).toBeNull();
  });
});

// ---------- helpers ----------

describe("sameSecret", () => {
  it("compares equal and different values, and refuses empty ones", () => {
    expect(sameSecret("abc", "abc")).toBe(true);
    expect(sameSecret("abc", "abd")).toBe(false);
    expect(sameSecret("abc", "abcd")).toBe(false);
    expect(sameSecret("", "")).toBe(false);
    expect(sameSecret(null, "abc")).toBe(false);
    expect(sameSecret("abc", undefined)).toBe(false);
  });
});

describe("hashIp and corsHeaders", () => {
  it("hashes addresses with a key: stable, different per address and secret, never containing the address", () => {
    const a = hashIp("203.0.113.9", "secret-1");
    expect(a).toBe(hashIp("203.0.113.9", "secret-1"));
    expect(a).not.toBe(hashIp("203.0.113.10", "secret-1"));
    expect(a).not.toBe(hashIp("203.0.113.9", "secret-2"));
    expect(a).toMatch(/^[0-9a-f]{32}$/);
    expect(a).not.toContain("203");
  });

  it("emits exact-origin CORS headers (never a wildcard) and varies on Origin", () => {
    const h = corsHeaders("https://www.larkspur.example");
    expect(h["access-control-allow-origin"]).toBe("https://www.larkspur.example");
    expect(h["access-control-allow-origin"]).not.toBe("*");
    expect(h["access-control-allow-headers"]).toContain("x-visitor-id");
    expect(h.vary).toBe("Origin");
    expect(Object.keys(h)).not.toContain("access-control-allow-credentials");
  });
});
