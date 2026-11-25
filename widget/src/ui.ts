import type { ChatEvent, ChatSource } from "../../lib/chat-events";
import { dotMonoSvg, dotSvg } from "../../lib/dot";
import type { PublicWidgetConfig } from "../../lib/widget-types";
import { WidgetHttpError, type WidgetApi } from "./api";
import { readableOn, renderAnswer, safeColor, safeHttpUrl } from "./render";
import { CSS } from "./styles";

export interface MountOptions {
  host: HTMLElement;
  config: PublicWidgetConfig;
  api: WidgetApi;
  /** "closed" in production so the host page cannot reach into the widget; "open" for tests and the dashboard preview. */
  shadowMode?: "open" | "closed";
  /** Draw inside the container instead of floating over the page (dashboard preview). */
  inline?: boolean;
  startOpen?: boolean;
}

export interface WidgetHandle {
  open(): void;
  close(): void;
  destroy(): void;
}

const CHAT_ICON = dotMonoSvg(30);
// the mascot stands in for a logo, so owners never have to upload one
const DOT_FACE = dotSvg("neutral");
const CLOSE_ICON =
  '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';
const SEND_ICON =
  '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';

const MAX_CHARS = 2000;
const DEFAULT_ERROR = "Something went wrong. Please try again.";

function friendly(err: unknown): string {
  if (err instanceof WidgetHttpError) {
    if (err.status === 403) return "This assistant isn't available right now.";
    return err.message || DEFAULT_ERROR;
  }
  return "We couldn't reach the assistant. Check your connection and try again.";
}

/** Draws the widget. Everything visitor- or model-supplied goes in through textContent, never HTML. */
export function mountWidget(opts: MountOptions): WidgetHandle {
  const { host, config, api } = opts;
  const doc = host.ownerDocument;
  const shadow = host.attachShadow({ mode: opts.shadowMode ?? "closed" });

  const el = <K extends keyof HTMLElementTagNameMap>(
    tag: K,
    className?: string,
    text?: string,
  ): HTMLElementTagNameMap[K] => {
    const node = doc.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };

  const accent = safeColor(config.accentColor);
  const root = el(
    "div",
    `root ${config.position === "left" ? "left" : "right"}${opts.inline ? " inline" : ""}`,
  );
  root.style.setProperty("--accent", accent);
  root.style.setProperty("--on-accent", readableOn(accent));

  const style = el("style");
  style.textContent = CSS;

  // ----- panel -----
  const panelId = `askdot-panel-${Math.random().toString(36).slice(2, 8)}`;
  const panel = el("div", "panel");
  panel.id = panelId;
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", config.title);

  const header = el("div", "header");
  const avatar = el("div", "avatar");
  avatar.innerHTML = DOT_FACE; // our own constant, never visitor or owner input
  avatar.setAttribute("aria-hidden", "true");
  const title = el("div", "title", config.title);
  const closeBtn = el("button", "btn");
  closeBtn.type = "button";
  closeBtn.setAttribute("aria-label", "Close chat");
  closeBtn.innerHTML = CLOSE_ICON;
  const who = el("div", "who");
  who.append(title, el("div", "sub", "AI assistant · replies in seconds"));
  header.append(avatar, who, closeBtn);

  const log = el("div", "log");
  log.setAttribute("role", "log");
  log.setAttribute("aria-live", "polite");
  log.setAttribute("aria-label", "Conversation");

  const chips = el("div", "chips");
  const composer = el("form", "composer");
  const input = el("textarea");
  input.rows = 1;
  input.maxLength = MAX_CHARS;
  input.placeholder = config.placeholder;
  input.setAttribute("aria-label", "Your question");
  const sendBtn = el("button", "send");
  sendBtn.type = "submit";
  sendBtn.disabled = true;
  sendBtn.setAttribute("aria-label", "Send message");
  sendBtn.innerHTML = SEND_ICON;
  const field = el("div", "field");
  field.append(input, sendBtn);
  composer.append(field);

  panel.append(header, log, chips, composer);

  if (config.poweredBy) {
    // the Askdot strip: little mascot, then the name (a link only when the address is safe)
    const brand = el("div", "brand");
    const href = safeHttpUrl(config.poweredBy.url);
    const inner = el(href ? "a" : "span", "brand-link");
    if (href && inner instanceof HTMLAnchorElement) {
      inner.href = href;
      inner.target = "_blank";
      inner.rel = "noopener noreferrer";
    }
    const icon = el("span", "brand-dot");
    icon.innerHTML = DOT_FACE;
    icon.setAttribute("aria-hidden", "true");
    inner.append(
      icon,
      el("span", undefined, "Powered by"),
      el("b", undefined, config.poweredBy.name),
    );
    brand.append(inner);
    panel.append(brand);
  }

  // ----- launcher -----
  const launcher = el("button", "launcher");
  launcher.type = "button";
  launcher.setAttribute("aria-label", "Open chat");
  launcher.setAttribute("aria-haspopup", "dialog");
  launcher.setAttribute("aria-expanded", "false");
  launcher.setAttribute("aria-controls", panelId);
  // both icons are present; CSS swaps them when the panel opens
  launcher.innerHTML = `<span class="i-chat">${CHAT_ICON}</span><span class="i-close">${CLOSE_ICON}</span>`;

  root.append(panel, launcher);
  shadow.append(style, root);

  // ----- behaviour -----
  let conversationId: string | null = null;
  let busy = false;
  let abort: AbortController | null = null;
  let destroyed = false;

  const scrollDown = () => {
    log.scrollTop = log.scrollHeight;
  };
  const updateSend = () => {
    sendBtn.disabled = busy || input.value.trim().length === 0;
  };
  const resize = () => {
    input.style.height = "auto";
    input.style.height = `${Math.min(input.scrollHeight, 120)}px`;
  };

  const addUser = (text: string) => {
    log.append(el("div", "msg user", text));
    scrollDown();
  };

  const addBot = (text = "") => {
    const bubble = el("div", "msg bot", text);
    log.append(bubble);
    scrollDown();
    return bubble;
  };

  const showTyping = (bubble: HTMLElement) => {
    const t = el("span", "typing");
    t.append(el("i"), el("i"), el("i"));
    const sr = el("span", undefined, "The assistant is typing");
    sr.style.cssText =
      "position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)";
    bubble.replaceChildren(t, sr);
  };

  const addSources = (sources: ChatSource[]) => {
    if (sources.length === 0) return;
    const list = el("ul", "sources");
    list.setAttribute("aria-label", "Sources");
    for (const s of sources) {
      const li = el("li");
      const href = safeHttpUrl(s.url);
      const chip = href ? el("a", "source") : el("span", "source");
      if (href && chip instanceof HTMLAnchorElement) {
        chip.href = href;
        chip.target = "_blank";
        chip.rel = "noopener noreferrer";
      }
      chip.append(el("b", undefined, String(s.n)), el("span", undefined, s.title));
      li.append(chip);
      list.append(li);
    }
    log.append(list);
    scrollDown();
  };

  const finishSending = () => {
    busy = false;
    abort = null;
    updateSend();
  };

  async function send(raw: string, retriedOnce = false): Promise<void> {
    const text = raw.trim();
    if (!text || busy || destroyed) return;

    if (!retriedOnce) {
      chips.replaceChildren(); // starter questions only make sense before the first message
      intro.remove();
      addUser(text);
    }
    busy = true;
    updateSend();

    const bubble = addBot();
    showTyping(bubble);
    abort = new AbortController();

    let answer = "";
    let started = false;
    let failed: string | null = null;

    const onEvent = (e: ChatEvent) => {
      if (e.type === "meta") conversationId = e.conversationId;
      else if (e.type === "delta") {
        started = true;
        answer += e.text;
        renderAnswer(doc, bubble, answer, []);
        scrollDown();
      } else if (e.type === "done") {
        renderAnswer(doc, bubble, answer, e.sources);
        addSources(e.sources);
      } else if (e.type === "error") {
        failed = e.message;
      }
    };

    try {
      if (!conversationId) conversationId = await api.startConversation();
      await api.send(conversationId, text, onEvent, abort.signal);
      if (!failed && !started && answer === "") failed = DEFAULT_ERROR;
    } catch (err) {
      if ((err as { name?: string })?.name === "AbortError") {
        finishSending();
        return;
      }
      // the conversation vanished (for example it was purged): start a fresh one once
      if (err instanceof WidgetHttpError && err.status === 404 && !retriedOnce) {
        conversationId = null;
        bubble.remove();
        finishSending();
        return send(text, true);
      }
      failed = friendly(err);
    }

    if (failed) {
      if (!answer) bubble.replaceChildren();
      bubble.classList.add("err");
      const msg = el("span", undefined, `${answer ? " " : ""}${failed} `);
      const retry = el("button", "chip", "Try again");
      retry.type = "button";
      retry.addEventListener("click", () => {
        bubble.remove();
        void send(text, true);
      });
      bubble.append(msg, retry);
      bubble.setAttribute("role", "alert");
      scrollDown(); // the error (and its retry button) must be visible at the bottom of a long chat
    }
    finishSending();
    if (!destroyed && panel.classList.contains("open")) input.focus();
  }

  // greeting card (until the first question), welcome message and starter questions
  const intro = el("div", "intro");
  intro.setAttribute("aria-hidden", "true");
  intro.append(
    el("strong", undefined, "Hello there"),
    el("small", undefined, "Ask a question and get an answer in seconds."),
  );
  log.append(intro);
  addBot(config.welcomeMessage);
  for (const q of config.suggestedQuestions.slice(0, 3)) {
    const chip = el("button", "chip", q);
    chip.type = "button";
    chip.addEventListener("click", () => void send(q));
    chips.append(chip);
  }

  const open = (focus = true) => {
    panel.classList.add("open");
    launcher.setAttribute("aria-expanded", "true");
    launcher.setAttribute("aria-label", "Close chat");
    if (focus) input.focus();
  };
  const close = () => {
    panel.classList.remove("open");
    launcher.setAttribute("aria-expanded", "false");
    launcher.setAttribute("aria-label", "Open chat");
  };

  launcher.addEventListener("click", () =>
    panel.classList.contains("open") ? close() : open(),
  );
  closeBtn.addEventListener("click", () => {
    close();
    launcher.focus();
  });
  panel.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      close();
      launcher.focus();
    }
  });
  input.addEventListener("input", () => {
    updateSend();
    resize();
  });
  input.addEventListener("keydown", (e) => {
    // Enter sends, Shift+Enter adds a line; ignore Enter while an IME is composing
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      composer.requestSubmit();
    }
  });
  composer.addEventListener("submit", (e) => {
    e.preventDefault();
    const text = input.value;
    input.value = "";
    resize();
    updateSend();
    void send(text);
  });

  if (opts.startOpen) open(false);

  return {
    open: () => open(),
    close,
    destroy() {
      destroyed = true;
      abort?.abort();
      host.remove();
    },
  };
}
