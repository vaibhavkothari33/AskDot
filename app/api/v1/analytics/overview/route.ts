import { NextResponse } from "next/server";
import { z } from "zod";
import { apiRoute } from "@/lib/api/handler";
import { getUsageOverview } from "@/server/services/usage";

const querySchema = z.object({
  days: z.coerce.number().int().min(1).max(90).default(30),
});

export const GET = apiRoute(async ({ req, ctx }) => {
  const { days } = querySchema.parse(Object.fromEntries(new URL(req.url).searchParams));
  return NextResponse.json({ data: await getUsageOverview(ctx, days) });
});
