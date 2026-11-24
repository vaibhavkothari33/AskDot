import { NextResponse, type NextRequest } from "next/server";
import { isSameOriginRequest } from "@/lib/api/origin";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  // stops another website from signing a visitor out of their dashboard
  if (!isSameOriginRequest(request, process.env.NEXT_PUBLIC_APP_URL)) {
    return new NextResponse("Forbidden", { status: 403 });
  }
  const supabase = await createClient();
  await supabase.auth.signOut();
  return NextResponse.redirect(new URL("/login", request.nextUrl.origin), 303);
}
