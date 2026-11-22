import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/api/handler";
import { uuidSchema } from "@/lib/validation/assistants";
import { deleteSource } from "@/server/services/knowledge";

type Params = { sourceId: string };

export const DELETE = apiRoute<Params>(async ({ ctx, params }) => {
  await deleteSource(ctx, uuidSchema.parse(params.sourceId));
  return new NextResponse(null, { status: 204 });
});
