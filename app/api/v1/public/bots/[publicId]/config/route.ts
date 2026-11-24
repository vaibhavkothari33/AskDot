import { NextResponse } from "next/server";
import { connection } from "next/server";
import { preflight, publicRoute } from "@/lib/api/public-handler";
import { clientIp, hashIp } from "@/server/security/cors";
import {
  allowedOriginForBot,
  defaultPublicDeps,
  getPublicConfig,
} from "@/server/services/public-widget";

type Params = { publicId: string };

/** Public, read-only widget settings. Origin must be on the assistant's allowed list. */
export const GET = publicRoute<Params>(async ({ req, params, cors }) => {
  const config = await getPublicConfig(
    defaultPublicDeps(),
    params.publicId,
    req.headers.get("origin"),
    cors,
    hashIp(clientIp(req.headers)),
  );
  return NextResponse.json(
    { data: config },
    {
      headers: {
        // short cache keeps the widget quick; settings changes show up within a minute
        "cache-control": "public, max-age=30, stale-while-revalidate=30",
      },
    },
  );
});

export async function OPTIONS(req: Request, { params }: { params: Promise<Params> }) {
  await connection();
  const { publicId } = await params;
  return preflight(
    await allowedOriginForBot(defaultPublicDeps(), publicId, req.headers.get("origin")),
  );
}
