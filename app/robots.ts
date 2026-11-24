import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/seo";

/** Public pages are open; the signed-in app and the APIs are not for search engines. */
export default function robots(): MetadataRoute.Robots {
  const origin = siteUrl();
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/auth/", "/dashboard", "/admin", "/onboarding"],
      },
    ],
    sitemap: `${origin}/sitemap.xml`,
    host: origin,
  };
}
