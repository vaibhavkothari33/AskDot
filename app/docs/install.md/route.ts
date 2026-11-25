import { agentMarkdown, BOT_ID_PLACEHOLDER } from "@/lib/install-guide";
import { widgetBaseUrl } from "@/lib/widget-snippet";

/** The install guide as plain Markdown, for coding agents that can fetch a URL. */
export function GET() {
  const base = widgetBaseUrl({
    widgetUrl: process.env.NEXT_PUBLIC_WIDGET_URL,
    appUrl: process.env.NEXT_PUBLIC_APP_URL,
  });
  return new Response(agentMarkdown(base, BOT_ID_PLACEHOLDER), {
    headers: { "content-type": "text/markdown; charset=utf-8" },
  });
}
