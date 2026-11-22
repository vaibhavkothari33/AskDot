import { NextResponse } from "next/server";
import { apiRoute, readJson } from "@/lib/api/handler";
import { listQuerySchema, uuidSchema } from "@/lib/validation/assistants";
import { createSourceSchema } from "@/lib/validation/knowledge";
import { createSource, listKnowledge } from "@/server/services/knowledge";

type Params = { assistantId: string };

export const GET = apiRoute<Params>(async ({ req, ctx, params }) => {
  const assistantId = uuidSchema.parse(params.assistantId);
  const q = listQuerySchema.parse(Object.fromEntries(new URL(req.url).searchParams));
  return NextResponse.json(await listKnowledge(ctx, assistantId, q));
});

export const POST = apiRoute<Params>(async ({ req, ctx, params }) => {
  const assistantId = uuidSchema.parse(params.assistantId);
  const input = createSourceSchema.parse(await readJson(req));
  const source = await createSource(ctx, assistantId, input);
  return NextResponse.json({ data: source }, { status: 201 });
});
