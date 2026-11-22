import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getServerEnv } from "@/lib/env/server";

let client: SupabaseClient | undefined;

/**
 * Service-role client: BYPASSES Row Level Security. Server-only.
 * Only use it after the caller's workspace membership has been verified with
 * the user-scoped client, and always scope queries by workspace/assistant.
 */
export function createAdminClient(): SupabaseClient {
  if (!client) {
    const env = getServerEnv();
    client = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return client;
}
