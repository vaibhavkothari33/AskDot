import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { getServerEnv } from "@/lib/env/server";

/**
 * Per-request Supabase client acting as the signed-in user (RLS applies).
 * Reads cookies, so call it inside a <Suspense> boundary (Cache Components).
 */
export async function createClient() {
  // Supabase auth reads the clock (token expiry). Stop prerendering first so
  // Cache Components never sees Date.now() during the static shell pass.
  await connection();
  const env = getServerEnv();
  const cookieStore = await cookies();
  return createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll(cookiesToSet) {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // Called from a Server Component: proxy refreshes the session instead.
          }
        },
      },
    },
  );
}
