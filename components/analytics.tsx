"use client";

import { Analytics } from "@vercel/analytics/next";
import { publicUrl } from "@/lib/analytics-url";

/** Vercel page-view counting, with private parts of each address removed first. */
export function SiteAnalytics() {
  return <Analytics beforeSend={(event) => ({ ...event, url: publicUrl(event.url) })} />;
}
