import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/api/handler";
import { uuidSchema } from "@/lib/validation/assistants";
import { retrySource } from "@/server/services/knowledge";

type Params = { sourceId: string };

export const POST = apiRoute<Params>(async ({ ctx, params }) => {
  const source = await retrySource(ctx, uuidSchema.parse(params.sourceId));
  return NextResponse.json({ data: source }, { status: 202 });
});
