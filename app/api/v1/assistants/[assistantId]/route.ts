import { NextResponse } from "next/server";
import { apiRoute, readJson } from "@/lib/api/handler";
import { updateAssistantSchema, uuidSchema } from "@/lib/validation/assistants";
import {
  deleteAssistantForWorkspace,
  getAssistantOrThrow,
  updateAssistantForWorkspace,
} from "@/server/services/assistants";

type Params = { assistantId: string };

export const GET = apiRoute<Params>(async ({ ctx, params }) => {
  const id = uuidSchema.parse(params.assistantId);
  return NextResponse.json({ data: await getAssistantOrThrow(ctx, id) });
});

export const PATCH = apiRoute<Params>(async ({ req, ctx, params }) => {
  const id = uuidSchema.parse(params.assistantId);
  const patch = updateAssistantSchema.parse(await readJson(req));
  return NextResponse.json({ data: await updateAssistantForWorkspace(ctx, id, patch) });
});

export const DELETE = apiRoute<Params>(async ({ ctx, params }) => {
  const id = uuidSchema.parse(params.assistantId);
  await deleteAssistantForWorkspace(ctx, id);
  return new NextResponse(null, { status: 204 });
});
