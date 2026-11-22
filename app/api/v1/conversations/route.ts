import { NextResponse } from "next/server";
import { z } from "zod";
import { apiRoute } from "@/lib/api/handler";
import { listQuerySchema } from "@/lib/validation/assistants";
import { listConversationsForWorkspace } from "@/server/services/conversations";

const querySchema = listQuerySchema.extend({
  assistantId: z.string().uuid().optional(),
});

export const GET = apiRoute(async ({ req, ctx }) => {
  const q = querySchema.parse(Object.fromEntries(new URL(req.url).searchParams));
  return NextResponse.json(await listConversationsForWorkspace(ctx, q));
});
