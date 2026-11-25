import { load, type CheerioAPI } from "cheerio";

export interface ExtractedPage {
  title: string;
  /** Same-host canonical URL, if the page declares one. */
  canonicalUrl: string | null;
  text: string;
  /** Page asks not to be indexed (meta robots / googlebot). */
  noindex: boolean;
}

const BLOCK =
  "h1,h2,h3,h4,h5,h6,p,div,section,article,tr,blockquote,pre,table,ul,ol,dd,dt,figcaption,details,summary,main,header,button";
const NOISE =
  "script,style,noscript,template,svg,canvas,iframe,object,embed,form,nav,footer,aside,button:not([aria-expanded]),select,option,[role=navigation],[role=banner],[aria-hidden=true],[hidden]";

/**
 * Streaming React and Next.js pages send late content in `<div hidden id="S:0">` and a script moves
 * it into the place marked by `<template id="B:0">` (or "P:0"). We run no scripts, so do that move
 * here; otherwise the "[hidden]" rule below throws the real page away and keeps the loading text.
 * Only these exact ids are revealed: other hidden elements stay ignored.
 */
function revealStreamed($: CheerioAPI) {
  $("div[hidden][id]").each((_, el) => {
    const match = /^([w-]*)S:([0-9a-f]+)$/.exec($(el).attr("id") ?? "");
    if (!match) return;
    const [, prefix, n] = match;
    const place = $(
      `template[id="${prefix}B:${n}"], template[id="${prefix}P:${n}"]`,
    ).first();
    if (place.length) {
      place.before($(el).contents());
      $(el).remove();
      // the placeholder may itself sit in a hidden wrapper that holds late content
      place.parents("[hidden]").removeAttr("hidden");
    } else {
      $(el).removeAttr("hidden");
    }
  });
}

/** Extracts readable text from HTML. No scripts run; markup is only parsed. */
export function extractHtml(html: string, pageUrl: string): ExtractedPage {
  const $ = load(html);

  const robotsMeta = $('meta[name="robots" i], meta[name="googlebot" i]')
    .map((_, el) => $(el).attr("content") ?? "")
    .get()
    .join(",")
    .toLowerCase();
  const noindex = /\bnoindex\b|\bnone\b/.test(robotsMeta);

  const title = (
    $('meta[property="og:title"]').attr("content") ||
    $("title").first().text() ||
    $("h1").first().text() ||
    ""
  )
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);

  let canonicalUrl: string | null = null;
  const canonical = $('link[rel="canonical"]').attr("href");
  if (canonical) {
    try {
      const c = new URL(canonical, pageUrl);
      if (c.host === new URL(pageUrl).host && /^https?:$/.test(c.protocol)) {
        c.hash = "";
        canonicalUrl = c.toString();
      }
    } catch {
      /* ignore malformed canonical */
    }
  }

  revealStreamed($);
  $(NOISE).remove();
  $("br").replaceWith("\n");
  $("li").each((_, el) => {
    $(el).prepend("- ").append("\n");
  });
  $("td,th").each((_, el) => {
    $(el).append(" ");
  });
  $(BLOCK).each((_, el) => {
    $(el).append("\n\n");
  });

  // A page has one main area. One <article> can be the whole story, but a list of cards uses many,
  // so picking the first of several would keep one card and lose the rest.
  let main = $("main, [role=main]").first();
  if (!main.length && $("article").length === 1) main = $("article");
  const root = main.length && main.text().trim().length > 200 ? main : $("body");
  const text = root.text();

  return { title, canonicalUrl, text, noindex };
}
