import type { ChatSource } from "../../lib/chat-events";

/** Only ever link to http(s) pages; anything else is shown as plain text. */
export function safeHttpUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

const bareHost = (h: string) => h.replace(/^www\./, "").toLowerCase();

/** Hosts of the answer's own sources: the only addresses that may become clickable. */
export function sourceHosts(sources: ChatSource[]): string[] {
  const out: string[] = [];
  for (const s of sources) {
    const href = safeHttpUrl(s.url);
    if (href) out.push(bareHost(new URL(href).hostname));
  }
  return out;
}

const TRAILING = /[.,;:!?)\]'"]+$/;

/**
 * Renders an answer into `container` using ONLY text nodes and a few elements we create:
 * `[n]` becomes a small badge, and an address becomes a link only when its domain matches
 * one of the answer's sources. Reply text is never parsed as HTML.
 */
export function renderAnswer(
  doc: Document,
  container: HTMLElement,
  text: string,
  sources: ChatSource[],
): void {
  container.textContent = "";
  const allowed = sourceHosts(sources);

  for (const part of text.split(/(\[\d{1,2}\]|https?:\/\/[^\s<>"']+)/g)) {
    if (!part) continue;

    if (/^https?:\/\//.test(part)) {
      const trailing = TRAILING.exec(part)?.[0] ?? "";
      const address = trailing ? part.slice(0, -trailing.length) : part;
      const href = safeHttpUrl(address);
      const host = href ? bareHost(new URL(href).hostname) : "";
      const trusted = allowed.some((a) => host === a || host.endsWith(`.${a}`));
      if (href && trusted) {
        const a = doc.createElement("a");
        a.href = href;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.textContent = address;
        container.append(a, doc.createTextNode(trailing));
      } else {
        container.append(doc.createTextNode(part));
      }
      continue;
    }

    const m = /^\[(\d{1,2})\]$/.exec(part);
    if (m) {
      const n = Number(m[1]);
      const sup = doc.createElement("sup");
      sup.textContent = String(n);
      const src = sources.find((s) => s.n === n);
      if (src) sup.title = src.title;
      container.append(sup);
      continue;
    }

    container.append(doc.createTextNode(part));
  }
}

/** Black or white, whichever reads better on the accent colour. */
export function readableOn(hex: string): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return "#ffffff";
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  // perceived brightness
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.62 ? "#111111" : "#ffffff";
}

/** Accept only #rrggbb so a hostile config can never inject CSS. */
export function safeColor(value: string | undefined, fallback = "#3978f6"): string {
  return value && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
}
