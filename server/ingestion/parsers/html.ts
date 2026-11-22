import { load } from "cheerio";

export interface ExtractedPage {
  title: string;
  /** Same-host canonical URL, if the page declares one. */
  canonicalUrl: string | null;
  text: string;
  /** Page asks not to be indexed (meta robots / googlebot). */
  noindex: boolean;
}

const BLOCK =
  "h1,h2,h3,h4,h5,h6,p,div,section,article,tr,blockquote,pre,table,ul,ol,dd,dt,figcaption,details,summary,main,header";
const NOISE =
  "script,style,noscript,template,svg,canvas,iframe,object,embed,form,nav,footer,aside,button,select,option,[role=navigation],[role=banner],[aria-hidden=true],[hidden]";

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

  const main = $("main, [role=main], article").first();
  const root = main.length && main.text().trim().length > 200 ? main : $("body");
  const text = root.text();

  return { title, canonicalUrl, text, noindex };
}
