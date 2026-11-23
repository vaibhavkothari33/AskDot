import { NextResponse } from "next/server";
import { apiRoute, readJson } from "@/lib/api/handler";
import { uuidSchema } from "@/lib/validation/assistants";
import { updateWidgetSchema } from "@/lib/validation/widget";
import {
  getWidgetSettings,
  updateWidgetSettings,
} from "@/server/services/widget-settings";

type Params = { assistantId: string };

export const GET = apiRoute<Params>(async ({ ctx, params }) => {
  const settings = await getWidgetSettings(ctx, uuidSchema.parse(params.assistantId));
  return NextResponse.json({ data: settings });
});

export const PATCH = apiRoute<Params>(async ({ req, ctx, params }) => {
  const patch = updateWidgetSchema.parse(await readJson(req));
  const config = await updateWidgetSettings(
    ctx,
    uuidSchema.parse(params.assistantId),
    patch,
  );
  return NextResponse.json({ data: config });
});
