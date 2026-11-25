import { createApi, fetchConfig, WidgetHttpError } from "./api";
import { mountWidget, type WidgetHandle } from "./ui";
import { randomUuid } from "./uuid";

const VISITOR_KEY = "askdot_visitor_id";
const HOST_ATTR = "data-askdot-widget";

function safeStorage(win: Window | undefined): Storage | null {
  try {
    return win?.localStorage ?? null;
  } catch {
    return null; // blocked (private mode, sandboxed frame, cookie settings)
  }
}

/** Random id kept only in the visitor's browser. It identifies a browser, not a person, and is not a secret. */
export function getVisitorId(storage: Storage | null): string {
  try {
    const saved = storage?.getItem(VISITOR_KEY);
    if (saved && /^[0-9a-f-]{36}$/i.test(saved)) return saved;
    const id = randomUuid();
    storage?.setItem(VISITOR_KEY, id);
    return id;
  } catch {
    return randomUuid();
  }
}

export interface BootOptions {
  script?: HTMLScriptElement | null;
  doc?: Document;
  fetchImpl?: typeof fetch;
  storage?: Storage | null;
  shadowMode?: "open" | "closed";
}

/**
 * Reads the script tag, asks the server whether this site may show the widget, and mounts it.
 * Stays completely silent on the page when the assistant isn't published, the site isn't
 * allowed, or anything fails: a broken widget must never break the host page.
 */
export async function boot(opts: BootOptions = {}): Promise<WidgetHandle | null> {
  const doc = opts.doc ?? document;
  const win = doc.defaultView ?? undefined;
  const script =
    opts.script ??
    (doc.currentScript as HTMLScriptElement | null) ??
    doc.querySelector<HTMLScriptElement>("script[data-bot-id][src*='widget.js']");

  const botId = script?.getAttribute("data-bot-id")?.trim();
  if (!script || !botId) return null;
  if (doc.querySelector(`[${HOST_ATTR}]`)) return null; // already installed once

  let base: string;
  try {
    base = new URL(script.src, doc.baseURI).origin; // the API lives next to the script
  } catch {
    return null;
  }

  try {
    const fetchImpl = opts.fetchImpl ?? win?.fetch.bind(win) ?? fetch;
    const config = await fetchConfig(base, botId, fetchImpl);
    if (!config.available) return null;

    if (!doc.body)
      await new Promise<void>((r) =>
        doc.addEventListener("DOMContentLoaded", () => r(), { once: true }),
      );
    if (doc.querySelector(`[${HOST_ATTR}]`)) return null;

    const host = doc.createElement("div");
    host.setAttribute(HOST_ATTR, "");
    doc.body.append(host);

    const visitorId = getVisitorId(
      opts.storage === undefined ? safeStorage(win) : opts.storage,
    );
    return mountWidget({
      host,
      config,
      api: createApi(base, botId, visitorId, fetchImpl),
      shadowMode: opts.shadowMode ?? "closed",
      startOpen: script.getAttribute("data-open") === "true",
    });
  } catch (err) {
    if (err instanceof WidgetHttpError && err.status === 403) {
      // one quiet hint for whoever is installing it
      console.warn(
        "[widget] This website isn't on the assistant's allowed list. Add it under Install in the dashboard.",
      );
    }
    return null;
  }
}
