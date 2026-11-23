import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/api/handler";
import { uuidSchema } from "@/lib/validation/assistants";
import { installSnippet, widgetBaseUrl } from "@/lib/widget-snippet";
import { getWidgetSettings } from "@/server/services/widget-settings";

type Params = { assistantId: string };

/** Everything the Install screen needs: the snippet, readiness, and today's usage. */
export const GET = apiRoute<Params>(async ({ ctx, params }) => {
  const s = await getWidgetSettings(ctx, uuidSchema.parse(params.assistantId));
  const base = widgetBaseUrl({
    widgetUrl: process.env.NEXT_PUBLIC_WIDGET_URL,
    appUrl: process.env.NEXT_PUBLIC_APP_URL,
  });
  return NextResponse.json({
    data: {
      snippet: installSnippet(s.assistant.public_id, base),
      published: s.assistant.status === "published",
      domains: s.domains,
      usage: s.usage,
      ready: s.assistant.status === "published" && s.domains.length > 0,
    },
  });
});
