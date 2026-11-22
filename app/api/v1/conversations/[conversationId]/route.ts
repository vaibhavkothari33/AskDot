import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/api/handler";
import { uuidSchema } from "@/lib/validation/assistants";
import { getConversationOrThrow } from "@/server/services/conversations";

type Params = { conversationId: string };

export const GET = apiRoute<Params>(async ({ ctx, params }) => {
  const id = uuidSchema.parse(params.conversationId);
  return NextResponse.json({ data: await getConversationOrThrow(ctx, id) });
});
