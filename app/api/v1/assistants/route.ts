import { NextResponse } from "next/server";
import { apiRoute, readJson } from "@/lib/api/handler";
import { createAssistantSchema, listQuerySchema } from "@/lib/validation/assistants";
import {
  createAssistantForWorkspace,
  listAssistantsForWorkspace,
} from "@/server/services/assistants";

export const GET = apiRoute(async ({ req, ctx }) => {
  const q = listQuerySchema.parse(Object.fromEntries(new URL(req.url).searchParams));
  return NextResponse.json(await listAssistantsForWorkspace(ctx, q));
});

export const POST = apiRoute(async ({ req, ctx }) => {
  const input = createAssistantSchema.parse(await readJson(req));
  const created = await createAssistantForWorkspace(ctx, input);
  return NextResponse.json({ data: created }, { status: 201 });
});
