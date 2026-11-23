import { NextResponse } from "next/server";
import { connection } from "next/server";
import { preflight, publicRoute, visitorIdFrom } from "@/lib/api/public-handler";
import { clientIp, hashIp } from "@/server/security/cors";
import {
  allowedOriginForBot,
  defaultPublicDeps,
  startPublicConversation,
} from "@/server/services/public-widget";

type Params = { publicId: string };

/** Starts a visitor conversation. The visitor id (a random UUID) comes from the visitor's browser. */
export const POST = publicRoute<Params>(async ({ req, params, cors }) => {
  const result = await startPublicConversation(
    defaultPublicDeps(),
    {
      publicId: params.publicId,
      origin: req.headers.get("origin"),
      visitorId: visitorIdFrom(req),
      ipHash: hashIp(clientIp(req.headers)),
    },
    cors,
  );
  return NextResponse.json({ data: result }, { status: 201 });
});

export async function OPTIONS(req: Request, { params }: { params: Promise<Params> }) {
  await connection();
  const { publicId } = await params;
  return preflight(
    await allowedOriginForBot(defaultPublicDeps(), publicId, req.headers.get("origin")),
  );
}
