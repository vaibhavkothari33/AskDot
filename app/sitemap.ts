import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/seo";

/**
 * Only pages worth finding. The sign-in page is excluded on purpose (it is marked noindex), and
 * `lastModified` is left out rather than faked: a wrong date teaches crawlers to ignore it.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${siteUrl()}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${siteUrl()}/docs`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${siteUrl()}/privacy`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${siteUrl()}/terms`, changeFrequency: "yearly", priority: 0.3 },
  ];
}
