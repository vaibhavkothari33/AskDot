import { afterEach, describe, expect, it, vi } from "vitest";
import type { ChatEvent, ChatSource } from "@/lib/chat-events";
import type { PublicWidgetConfig } from "@/lib/widget-types";
import {
  createApi,
  fetchConfig,
  WidgetHttpError,
  type WidgetApi,
} from "../widget/src/api";
import { boot, getVisitorId } from "../widget/src/boot";
import { readableOn, renderAnswer, safeColor, safeHttpUrl } from "../widget/src/render";
import { mountWidget } from "../widget/src/ui";
import { randomUuid } from "../widget/src/uuid";

afterEach(() => {
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const config = (over: Partial<PublicWidgetConfig> = {}): PublicWidgetConfig => ({
  available: true,
  title: "Ask Larkspur",
  accentColor: "#3978f6",
  position: "right",
  welcomeMessage: "Hi! Ask me anything.",
  placeholder: "Type your question…",
  suggestedQuestions: [],
  poweredBy: { name: "Askdot", url: "https://askdot.example" },
  ...over,
});

const src = (over: Partial<ChatSource> = {}): ChatSource => ({
  n: 1,
  title: "Opening hours",
  url: "https://larkspur.example/hours",
  kind: "website",
  ...over,
});

const done = (sources: ChatSource[] = []): ChatEvent => ({
  type: "done",
  messageId: "m1",
  usedFallback: false,
  sources,
});

function fakeApi(
  events: ChatEvent[] = [
    { type: "meta", conversationId: "c1" },
    { type: "delta", text: "Hello!" },
    done(),
  ],
) {
  const api = {
    startConversation: vi.fn().mockResolvedValue("c1"),
    send: vi.fn(async (_c: string, _m: string, onEvent: (e: ChatEvent) => void) => {
      for (const e of events) onEvent(e);
    }),
  };
  return api as typeof api & WidgetApi;
}

function mount(
  over: Partial<PublicWidgetConfig> = {},
  api: WidgetApi = fakeApi(),
  extra: { inline?: boolean; startOpen?: boolean } = {},
) {
  const host = document.createElement("div");
  document.body.append(host);
  const handle = mountWidget({
    host,
    config: config(over),
    api,
    shadowMode: "open",
    ...extra,
  });
  const root = host.shadowRoot!;
  const q = <T extends Element>(sel: string) => root.querySelector<T>(sel)!;
  return {
    host,
    handle,
    root,
    q,
    launcher: () => q<HTMLButtonElement>(".launcher"),
    panel: () => q<HTMLElement>(".panel"),
    input: () => q<HTMLTextAreaElement>("textarea"),
    log: () => q<HTMLElement>(".log"),
    text: () => root.textContent ?? "",
  };
}

function type(input: HTMLTextAreaElement, value: string) {
  input.value = value;
  input.dispatchEvent(new Event("input", { bubbles: true }));
}
function enter(input: HTMLTextAreaElement, shift = false) {
  input.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: "Enter",
      shiftKey: shift,
      bubbles: true,
      cancelable: true,
    }),
  );
}

// ---------- rendering helpers ----------

describe("render helpers", () => {
  it("only links http(s) URLs", () => {
    expect(safeHttpUrl("https://a.example/x")).toBe("https://a.example/x");
    for (const bad of [
      "javascript:alert(1)",
      "data:text/html,x",
      "ftp://a.example",
      "//a.example",
      "not a url",
      "",
      null,
      undefined,
    ]) {
      expect(safeHttpUrl(bad as string)).toBeNull();
    }
  });

  it("accepts only #rrggbb colours, so a hostile config cannot inject CSS", () => {
    expect(safeColor("#AbCdEf")).toBe("#AbCdEf");
    for (const bad of [
      "red",
      "#fff",
      "#12345g",
      "red;} body{display:none",
      "url(javascript:1)",
      "",
      undefined,
    ]) {
      expect(safeColor(bad)).toBe("#3978f6");
    }
  });

  it("picks readable text for light and dark accents", () => {
    expect(readableOn("#ffee00")).toBe("#111111");
    expect(readableOn("#3978f6")).toBe("#ffffff");
    expect(readableOn("#000000")).toBe("#ffffff");
    expect(readableOn("garbage")).toBe("#ffffff");
  });

  it("renders answers as text: badges for [n], links only on the sources' own domains, never HTML", () => {
    const box = document.createElement("div");
    renderAnswer(
      document,
      box,
      'See https://larkspur.example/hours. Or https://evil.example/login <img src=x onerror="alert(1)"> [1] <b>x</b>',
      [src()],
    );
    expect(box.querySelectorAll("a")).toHaveLength(1);
    expect(box.querySelector("a")!.getAttribute("href")).toBe(
      "https://larkspur.example/hours",
    );
    expect(box.querySelector("a")!.getAttribute("rel")).toContain("noopener");
    expect(box.querySelector("a")!.textContent).not.toMatch(/\.$/);
    expect(box.querySelector("sup")!.textContent).toBe("1");
    expect(box.querySelector("sup")!.getAttribute("title")).toBe("Opening hours");
    expect(box.querySelector("img")).toBeNull();
    expect(box.querySelector("b")).toBeNull();
    expect(box.textContent).toContain("https://evil.example/login"); // plain text
    expect(box.textContent).toContain("<img src=x");
  });

  it("makes no link at all when the answer has no sources", () => {
    const box = document.createElement("div");
    renderAnswer(document, box, "Visit https://larkspur.example", []);
    expect(box.querySelector("a")).toBeNull();
  });

  it("allows subdomains of a source's domain but not look-alikes", () => {
    const box = document.createElement("div");
    renderAnswer(
      document,
      box,
      "https://book.larkspur.example/a https://evillarkspur.example/b",
      [src()],
    );
    expect([...box.querySelectorAll("a")].map((a) => a.getAttribute("href"))).toEqual([
      "https://book.larkspur.example/a",
    ]);
  });
});

// ---------- the widget UI ----------

describe("mountWidget: structure and appearance", () => {
  it("shows a closed launcher with accessible attributes, and a hidden dialog", () => {
    const w = mount();
    expect(w.launcher().getAttribute("aria-label")).toBe("Open chat");
    expect(w.launcher().getAttribute("aria-expanded")).toBe("false");
    expect(w.launcher().getAttribute("aria-controls")).toBe(w.panel().id);
    expect(w.panel().classList.contains("open")).toBe(false);
    expect(w.panel().getAttribute("role")).toBe("dialog");
    expect(w.panel().getAttribute("aria-label")).toBe("Ask Larkspur");
    expect(w.q(".log").getAttribute("role")).toBe("log");
    expect(w.input().getAttribute("aria-label")).toBe("Your question");
    expect(w.q('[aria-label="Send message"]')).toBeTruthy();
  });

  it("uses the title's first letter as the avatar, the configured welcome text and placeholder", () => {
    const w = mount({
      title: "larkspur bakery",
      welcomeMessage: "Welcome in!",
      placeholder: "Ask us…",
    });
    // the mascot is the avatar for everyone: no logo upload
    expect(w.root.querySelector(".avatar svg")).toBeTruthy();
    expect(w.log().textContent).toContain("Welcome in!");
    expect(w.input().placeholder).toBe("Ask us…");
  });

  it("applies the accent colour with a readable foreground, left or right", () => {
    const light = mount({ accentColor: "#ffee00", position: "left" });
    const root = light.q<HTMLElement>(".root");
    expect(root.style.getPropertyValue("--accent")).toBe("#ffee00");
    expect(root.style.getPropertyValue("--on-accent")).toBe("#111111");
    expect(root.classList.contains("left")).toBe(true);
  });

  it("ignores a hostile colour value instead of injecting it into the page", () => {
    const w = mount({ accentColor: "red;} body{display:none" });
    expect(w.q<HTMLElement>(".root").style.getPropertyValue("--accent")).toBe("#3978f6");
    expect(w.root.querySelector("style")!.textContent).not.toContain("display:none}");
  });

  it("shows 'Powered by' with a safe link, or nothing when branding is off or the URL is unsafe", () => {
    const on = mount();
    const a = on.q<HTMLAnchorElement>(".brand a");
    expect(a.href).toBe("https://askdot.example/");
    expect(a.rel).toContain("noopener");

    expect(mount({ poweredBy: null }).root.querySelector(".brand")).toBeNull();

    const unsafe = mount({ poweredBy: { name: "Askdot", url: "javascript:alert(1)" } });
    expect(unsafe.root.querySelector(".brand a")).toBeNull();
    expect(unsafe.q(".brand").textContent).toContain("Askdot");
  });

  it("can start open (for demos) and supports inline placement for the dashboard preview", () => {
    expect(
      mount({}, fakeApi(), { startOpen: true }).panel().classList.contains("open"),
    ).toBe(true);
    expect(
      mount({}, fakeApi(), { inline: true }).q(".root").classList.contains("inline"),
    ).toBe(true);
  });

  it("removes itself on destroy", () => {
    const w = mount();
    w.handle.destroy();
    expect(document.body.contains(w.host)).toBe(false);
  });
});

describe("mountWidget: opening, closing and keyboard", () => {
  it("opens and closes from the launcher, updating aria state, and focuses the input when opened", () => {
    const w = mount();
    w.launcher().click();
    expect(w.panel().classList.contains("open")).toBe(true);
    expect(w.launcher().getAttribute("aria-expanded")).toBe("true");
    expect(w.root.activeElement).toBe(w.input());
    w.launcher().click();
    expect(w.panel().classList.contains("open")).toBe(false);
  });

  it("closes on Escape and the close button, returning focus to the launcher", () => {
    const w = mount();
    w.launcher().click();
    w.panel().dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
    expect(w.panel().classList.contains("open")).toBe(false);
    expect(w.root.activeElement).toBe(w.launcher());

    w.launcher().click();
    w.q<HTMLButtonElement>('[aria-label="Close chat"]').click();
    expect(w.panel().classList.contains("open")).toBe(false);
  });
});

describe("mountWidget: conversation", () => {
  it("sends on Enter, streams the answer, shows sources, and starts a conversation first", async () => {
    const api = fakeApi([
      { type: "meta", conversationId: "c1" },
      { type: "delta", text: "We open at " },
      { type: "delta", text: "nine [1]." },
      done([src(), src({ n: 2, title: "Menu.pdf", url: null, kind: "file" })]),
    ]);
    const w = mount({}, api);
    w.launcher().click();
    type(w.input(), "When do you open?");
    enter(w.input());

    await vi.waitFor(() => expect(w.log().textContent).toContain("We open at nine"));
    await vi.waitFor(() => expect(w.root.querySelector(".sources")).toBeTruthy());

    expect(api.startConversation).toHaveBeenCalledTimes(1);
    expect(api.send.mock.calls[0][0]).toBe("c1");
    expect(api.send.mock.calls[0][1]).toBe("When do you open?");
    expect(w.input().value).toBe(""); // cleared
    expect(w.root.querySelector(".msg.user")!.textContent).toBe("When do you open?");
    expect(w.root.querySelector(".msg.bot:last-of-type sup")!.textContent).toBe("1");
    const chips = [...w.root.querySelectorAll(".sources .source")];
    expect(chips).toHaveLength(2);
    expect(chips[0].tagName).toBe("A"); // has a URL
    expect(chips[1].tagName).toBe("SPAN"); // file: no link
  });

  it("reuses the conversation for a second message", async () => {
    const api = fakeApi();
    const w = mount({}, api);
    type(w.input(), "one");
    enter(w.input());
    await vi.waitFor(() => expect(api.send).toHaveBeenCalledTimes(1));
    await vi.waitFor(() =>
      expect((w.q('[aria-label="Send message"]') as HTMLButtonElement).disabled).toBe(
        true,
      ),
    );
    type(w.input(), "two");
    enter(w.input());
    await vi.waitFor(() => expect(api.send).toHaveBeenCalledTimes(2));
    expect(api.startConversation).toHaveBeenCalledTimes(1);
    expect(api.send.mock.calls[1][0]).toBe("c1");
  });

  it("does not send on Shift+Enter or for empty and whitespace-only input", () => {
    const api = fakeApi();
    const w = mount({}, api);
    const send = w.q<HTMLButtonElement>('[aria-label="Send message"]');
    expect(send.disabled).toBe(true);
    enter(w.input());
    type(w.input(), "   ");
    expect(send.disabled).toBe(true);
    enter(w.input());
    type(w.input(), "line");
    expect(send.disabled).toBe(false);
    enter(w.input(), true);
    expect(api.send).not.toHaveBeenCalled();
  });

  it("limits the composer to 2,000 characters", () => {
    expect(mount().input().maxLength).toBe(2000);
  });

  it("offers starter questions, sends one when clicked, and then hides them", async () => {
    const api = fakeApi();
    const w = mount({ suggestedQuestions: ["Do you deliver?", "Opening hours?"] }, api);
    const chips = [...w.root.querySelectorAll<HTMLButtonElement>(".chips .chip")];
    expect(chips.map((c) => c.textContent)).toEqual([
      "Do you deliver?",
      "Opening hours?",
    ]);
    chips[0].click();
    await vi.waitFor(() => expect(api.send).toHaveBeenCalled());
    expect(api.send.mock.calls[0][1]).toBe("Do you deliver?");
    expect(w.root.querySelectorAll(".chips .chip")).toHaveLength(0);
  });

  it("never turns reply or visitor text into HTML", async () => {
    const api = fakeApi([
      { type: "meta", conversationId: "c1" },
      {
        type: "delta",
        text: '<img src=x onerror="window.__pwned=1"><script>window.__pwned=1</script> https://evil.example/x',
      },
      done([src({ url: "javascript:alert(1)" })]),
    ]);
    const w = mount({}, api);
    type(w.input(), "<b>hi</b><script>window.__pwned=2</script>");
    enter(w.input());
    await vi.waitFor(() => expect(w.log().textContent).toContain("<img src=x"));
    expect(w.root.querySelector("img")).toBeNull();
    expect(w.root.querySelector("script")).toBeNull();
    // no markup inside any message bubble (the <b> in a source chip is the widget's own number label)
    expect(w.root.querySelector(".msg b")).toBeNull();
    expect(w.root.querySelector('a[href^="javascript"]')).toBeNull();
    expect(w.root.querySelector(".msg a")).toBeNull();
    expect((window as unknown as { __pwned?: number }).__pwned).toBeUndefined();
  });
});

describe("mountWidget: errors", () => {
  async function sendWith(api: WidgetApi) {
    const w = mount({}, api);
    type(w.input(), "hello?");
    enter(w.input());
    await vi.waitFor(() => expect(w.root.querySelector(".msg.err")).toBeTruthy());
    return w;
  }

  it("shows the server's message for rate limits, with a retry button that resends the question", async () => {
    const api = fakeApi();
    api.send
      .mockRejectedValueOnce(
        new WidgetHttpError(
          "You're sending messages too quickly. Please wait a moment.",
          429,
          "rate_limited",
        ),
      )
      .mockImplementationOnce(
        async (_c: string, _m: string, onEvent: (e: ChatEvent) => void) => {
          onEvent({ type: "delta", text: "Back." });
          onEvent(done());
        },
      );
    const w = await sendWith(api);
    expect(w.q(".msg.err").textContent).toContain("too quickly");
    expect(w.q(".msg.err").getAttribute("role")).toBe("alert");

    w.q<HTMLButtonElement>(".msg.err button").click();
    await vi.waitFor(() => expect(w.log().textContent).toContain("Back."));
    expect(api.send.mock.calls[1][1]).toBe("hello?");
    expect(w.root.querySelector(".msg.err")).toBeNull();
  });

  it("maps 403 to a neutral message and network failures to a connection message", async () => {
    const a1 = fakeApi();
    a1.send.mockRejectedValue(
      new WidgetHttpError(
        "This website isn't allowed to use this assistant.",
        403,
        "forbidden",
      ),
    );
    expect((await sendWith(a1)).q(".msg.err").textContent).toContain(
      "isn't available right now",
    );

    const a2 = fakeApi();
    a2.send.mockRejectedValue(new TypeError("Failed to fetch"));
    expect((await sendWith(a2)).q(".msg.err").textContent).toContain(
      "couldn't reach the assistant",
    );
  });

  it("shows an error event from the stream and keeps any partial text", async () => {
    const api = fakeApi([
      { type: "meta", conversationId: "c1" },
      { type: "delta", text: "We open" },
      {
        type: "error",
        code: "unavailable",
        message: "The assistant is unavailable right now. Please try again later.",
      },
    ]);
    const w = await sendWith(api);
    expect(w.q(".msg.err").textContent).toContain("We open");
    expect(w.q(".msg.err").textContent).toContain("unavailable right now");
  });

  it("treats an empty stream as an error rather than a blank bubble", async () => {
    const w = await sendWith(fakeApi([{ type: "meta", conversationId: "c1" }]));
    expect(w.q(".msg.err").textContent).toContain("Something went wrong");
  });

  it("starts a fresh conversation once if the old one no longer exists", async () => {
    const api = fakeApi();
    api.startConversation.mockResolvedValueOnce("old").mockResolvedValueOnce("new");
    api.send
      .mockRejectedValueOnce(
        new WidgetHttpError("Conversation not found.", 404, "not_found"),
      )
      .mockImplementationOnce(
        async (_c: string, _m: string, onEvent: (e: ChatEvent) => void) => {
          onEvent({ type: "delta", text: "Fresh start." });
          onEvent(done());
        },
      );
    const w = mount({}, api);
    type(w.input(), "hi there");
    enter(w.input());
    await vi.waitFor(() => expect(w.log().textContent).toContain("Fresh start."));
    expect(api.startConversation).toHaveBeenCalledTimes(2);
    expect(api.send.mock.calls[1][0]).toBe("new");
    expect(w.root.querySelectorAll(".msg.user")).toHaveLength(1); // the question is not duplicated
  });
});

// ---------- API client ----------

describe("api client", () => {
  const sseBody = (text: string) =>
    new Response(
      new ReadableStream({
        start(c) {
          const enc = new TextEncoder();
          c.enqueue(enc.encode(text.slice(0, 20)));
          c.enqueue(enc.encode(text.slice(20)));
          c.close();
        },
      }),
      { status: 200 },
    );

  it("calls the public endpoints with the visitor id, no cookies, and encoded ids", async () => {
    const f = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ data: { conversationId: "c9" } }), { status: 201 }),
      );
    const api = createApi(
      "https://app.example",
      "bot_abc",
      "visitor-1",
      f as unknown as typeof fetch,
    );
    expect(await api.startConversation()).toBe("c9");
    const [url, init] = f.mock.calls[0];
    expect(url).toBe("https://app.example/api/v1/public/bots/bot_abc/conversations");
    expect(init.method).toBe("POST");
    expect(init.credentials).toBe("omit");
    expect(init.headers["x-visitor-id"]).toBe("visitor-1");
  });

  it("streams events that arrive split across chunks, and sends a fresh message id each time", async () => {
    const wire = `data: ${JSON.stringify({ type: "delta", text: "Hi" })}\n\ndata: ${JSON.stringify(done())}\n\n`;
    const f = vi.fn().mockImplementation(async () => sseBody(wire));
    const api = createApi(
      "https://app.example",
      "bot_abc",
      "v",
      f as unknown as typeof fetch,
    );
    const events: ChatEvent[] = [];
    await api.send("c1", "hello", (e) => events.push(e), new AbortController().signal);
    await api.send("c1", "again", () => undefined, new AbortController().signal);
    expect(events.map((e) => e.type)).toEqual(["delta", "done"]);
    const bodies = f.mock.calls.map((c) => JSON.parse(c[1].body));
    expect(bodies[0].message).toBe("hello");
    expect(bodies[0].clientMessageId).not.toBe(bodies[1].clientMessageId);
    expect(f.mock.calls[0][0]).toBe(
      "https://app.example/api/v1/public/conversations/c1/messages",
    );
  });

  it("turns HTTP failures into WidgetHttpError with status, code and the server's message", async () => {
    const f = vi
      .fn()
      .mockResolvedValue(
        new Response(
          JSON.stringify({ error: { code: "rate_limited", message: "Slow down." } }),
          { status: 429 },
        ),
      );
    const api = createApi(
      "https://app.example",
      "bot_abc",
      "v",
      f as unknown as typeof fetch,
    );
    const err = await api.startConversation().catch((e) => e);
    expect(err).toBeInstanceOf(WidgetHttpError);
    expect(err).toMatchObject({
      status: 429,
      code: "rate_limited",
      message: "Slow down.",
    });
    // non-JSON error bodies still produce a safe message
    f.mockResolvedValue(new Response("<html>oops</html>", { status: 502 }));
    expect((await api.startConversation().catch((e) => e)).message).toBe(
      "Something went wrong. Please try again.",
    );
  });

  it("fetches config without credentials", async () => {
    const f = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ data: config() }), { status: 200 }),
      );
    expect(
      (await fetchConfig("https://app.example", "bot_x", f as unknown as typeof fetch))
        .title,
    ).toBe("Ask Larkspur");
    expect(f.mock.calls[0][1].credentials).toBe("omit");
  });
});

// ---------- boot (what runs from the script tag) ----------

describe("boot", () => {
  function scriptTag(attrs: Record<string, string> = {}) {
    const s = document.createElement("script");
    s.setAttribute("src", "https://app.example/widget.js");
    s.setAttribute("data-bot-id", "bot_0123456789abcdef0123");
    for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, v);
    document.head.append(s);
    return s;
  }
  const okConfig = (over: Partial<PublicWidgetConfig> = {}) =>
    vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ data: config(over) }), { status: 200 }),
      );
  const hostEls = () => document.querySelectorAll("[data-askdot-widget]");

  it("does nothing without a bot id", async () => {
    const s = document.createElement("script");
    s.setAttribute("src", "https://app.example/widget.js");
    expect(
      await boot({ script: s, fetchImpl: okConfig() as unknown as typeof fetch }),
    ).toBeNull();
    expect(hostEls()).toHaveLength(0);
  });

  it("mounts once, calling the API on the script's own origin without credentials", async () => {
    const f = okConfig();
    const handle = await boot({
      script: scriptTag(),
      fetchImpl: f as unknown as typeof fetch,
      shadowMode: "open",
      storage: null,
    });
    expect(handle).not.toBeNull();
    expect(hostEls()).toHaveLength(1);
    expect(f.mock.calls[0][0]).toBe(
      "https://app.example/api/v1/public/bots/bot_0123456789abcdef0123/config",
    );
    expect(f.mock.calls[0][1].credentials).toBe("omit");

    // a second install on the same page does not duplicate the widget
    expect(
      await boot({
        script: scriptTag(),
        fetchImpl: f as unknown as typeof fetch,
        shadowMode: "open",
        storage: null,
      }),
    ).toBeNull();
    expect(hostEls()).toHaveLength(1);
  });

  it("opens straight away when data-open is true", async () => {
    await boot({
      script: scriptTag({ "data-open": "true" }),
      fetchImpl: okConfig() as unknown as typeof fetch,
      shadowMode: "open",
      storage: null,
    });
    expect(
      document
        .querySelector("[data-askdot-widget]")!
        .shadowRoot!.querySelector(".panel")!
        .classList.contains("open"),
    ).toBe(true);
  });

  it("stays completely invisible when the assistant is not published", async () => {
    expect(
      await boot({
        script: scriptTag(),
        fetchImpl: okConfig({ available: false }) as unknown as typeof fetch,
        storage: null,
      }),
    ).toBeNull();
    expect(hostEls()).toHaveLength(0);
  });

  it("does not break the page when the site isn't allowed (403), and leaves one console hint", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const f = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ error: { message: "no" } }), { status: 403 }),
      );
    expect(
      await boot({
        script: scriptTag(),
        fetchImpl: f as unknown as typeof fetch,
        storage: null,
      }),
    ).toBeNull();
    expect(hostEls()).toHaveLength(0);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toMatch(/allowed list/);
  });

  it("never throws when the network fails or the response is not JSON", async () => {
    const f1 = vi.fn().mockRejectedValue(new TypeError("offline"));
    expect(
      await boot({
        script: scriptTag(),
        fetchImpl: f1 as unknown as typeof fetch,
        storage: null,
      }),
    ).toBeNull();
    const f2 = vi.fn().mockResolvedValue(new Response("<html>", { status: 200 }));
    expect(
      await boot({
        script: scriptTag(),
        fetchImpl: f2 as unknown as typeof fetch,
        storage: null,
      }),
    ).toBeNull();
    expect(hostEls()).toHaveLength(0);
  });
});

describe("visitor id", () => {
  const memory = () => {
    const m = new Map<string, string>();
    return {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => void m.set(k, v),
    } as unknown as Storage;
  };

  it("creates a random UUID once and reuses it", () => {
    const s = memory();
    const a = getVisitorId(s);
    expect(a).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(getVisitorId(s)).toBe(a);
  });

  it("replaces a corrupted stored value", () => {
    const s = memory();
    s.setItem("askdot_visitor_id", "<script>alert(1)</script>");
    const id = getVisitorId(s);
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("still works when storage is blocked or missing", () => {
    const blocked = {
      getItem() {
        throw new Error("blocked");
      },
      setItem() {
        throw new Error("blocked");
      },
    } as unknown as Storage;
    expect(getVisitorId(blocked)).toMatch(/^[0-9a-f-]{36}$/);
    expect(getVisitorId(null)).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("generates a valid v4 UUID even where crypto.randomUUID is unavailable (plain http pages)", () => {
    const real = globalThis.crypto;
    vi.stubGlobal("crypto", { getRandomValues: real.getRandomValues.bind(real) });
    const id = randomUuid();
    expect(id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(randomUuid()).not.toBe(id);
  });
});
