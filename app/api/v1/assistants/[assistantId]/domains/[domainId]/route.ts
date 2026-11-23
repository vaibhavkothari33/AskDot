import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/api/handler";
import { uuidSchema } from "@/lib/validation/assistants";
import { removeAllowedDomain } from "@/server/services/widget-settings";

type Params = { assistantId: string; domainId: string };

export const DELETE = apiRoute<Params>(async ({ ctx, params }) => {
  await removeAllowedDomain(
    ctx,
    uuidSchema.parse(params.assistantId),
    uuidSchema.parse(params.domainId),
  );
  return new NextResponse(null, { status: 204 });
});
