import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    // Skipped on purpose: static assets, the public widget API and the widget script.
    // Visitors have no session, and the owner-login check would only add latency to every
    // widget request. The public API does its own checks (origin, ownership, limits).
    "/((?!_next/static|_next/image|favicon.ico|widget\\.js|api/v1/public|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
