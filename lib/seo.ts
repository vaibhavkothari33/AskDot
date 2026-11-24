import { productConfig } from "@/lib/config";

/**
 * Search and sharing helpers. Pure functions, so they can be tested.
 *
 * Set NEXT_PUBLIC_APP_URL to the real public address in production: canonical links, the sitemap,
 * the robots file and social previews are all built from it.
 */

/** The public origin, without a trailing slash or path. Falls back to localhost for development. */
export function siteUrl(
  raw: string | undefined = process.env.NEXT_PUBLIC_APP_URL,
): string {
  try {
    return new URL(raw?.trim() || "http://localhost:3000").origin;
  } catch {
    return "http://localhost:3000";
  }
}

export const SEO = {
  /** About 55 characters: fits a search result title. */
  title: `${productConfig.name}: AI customer support assistant for your website`,
  /** About 150 characters: fits a search result snippet. */
  description:
    "Add an AI assistant to your website in minutes. It learns from your pages, PDFs and FAQs, answers customers, and shows the source. No AI expertise needed.",
} as const;

/** For pages that must never appear in search: the dashboard, admin and onboarding. */
export const PRIVATE_ROBOTS = {
  index: false,
  follow: false,
  nocache: true,
  googleBot: { index: false, follow: false, noimageindex: true },
} as const;

/**
 * Serialises structured data for a <script type="application/ld+json"> tag. `<` is escaped so
 * text containing "</script>" cannot end the tag early.
 */
export function jsonLdScript(data: unknown): string {
  return JSON.stringify(data)
    .replaceAll("<", "\\u003c")
    .replaceAll(String.fromCharCode(0x2028), "\\u2028")
    .replaceAll(String.fromCharCode(0x2029), "\\u2029");
}

export interface QA {
  q: string;
  a: string;
}

/** Structured data for the landing page. The FAQ entries must match the visible FAQ section. */
export function landingJsonLd(faq: QA[], origin: string = siteUrl()) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${origin}/#website`,
        url: `${origin}/`,
        name: productConfig.name,
        description: SEO.description,
        inLanguage: "en",
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${origin}/#software`,
        name: productConfig.name,
        url: `${origin}/`,
        description: SEO.description,
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        featureList: [
          "Learns from website pages, PDF and text files, and written FAQs",
          "Answers customer questions on your website and shows the source of each answer",
          "Shows your own fallback message when the answer is not in your content",
          "Installs with one script tag and works on any website",
        ],
      },
      {
        "@type": "FAQPage",
        "@id": `${origin}/#faq`,
        mainEntity: faq.map(({ q, a }) => ({
          "@type": "Question",
          name: q,
          acceptedAnswer: { "@type": "Answer", text: a },
        })),
      },
    ],
  };
}
