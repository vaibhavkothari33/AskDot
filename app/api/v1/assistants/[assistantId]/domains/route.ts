import { NextResponse } from "next/server";
import { apiRoute, readJson } from "@/lib/api/handler";
import { uuidSchema } from "@/lib/validation/assistants";
import { addDomainSchema } from "@/lib/validation/widget";
import { addAllowedDomain } from "@/server/services/widget-settings";

type Params = { assistantId: string };

export const POST = apiRoute<Params>(async ({ req, ctx, params }) => {
  const { domain } = addDomainSchema.parse(await readJson(req));
  const created = await addAllowedDomain(
    ctx,
    uuidSchema.parse(params.assistantId),
    domain,
  );
  return NextResponse.json({ data: created }, { status: 201 });
});
