import "server-only";
import { z } from "zod";
import { supabaseUrlSchema } from "@/lib/env/client";

/**
 * Validated server-side environment. Secrets live here only.
 * Add each variable in the phase that uses it and fail fast.
 */
const serverSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  NEXT_PUBLIC_SUPABASE_URL: supabaseUrlSchema,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  // Background jobs. In production the job endpoint must verify who is calling it.
  INNGEST_SIGNING_KEY: z.string().optional(),
  INNGEST_EVENT_KEY: z.string().optional(),
  INNGEST_DEV: z.string().optional(),
  /** Comma-separated emails allowed into /admin. Empty means nobody. */
  ADMIN_EMAILS: z.string().optional(),
  /** Header your platform sets itself with the client address (see server/security/cors.ts). */
  CLIENT_IP_HEADER: z.string().optional(),
});

/**
 * Production must not start with an unauthenticated job endpoint: without the signing key anyone
 * could call /api/inngest. Skipped when INNGEST_DEV is set (running a production build locally).
 */
function productionIssues(env: z.infer<typeof serverSchema>): string[] {
  if (env.NODE_ENV !== "production" || env.INNGEST_DEV) return [];
  const missing: string[] = [];
  if (!env.INNGEST_SIGNING_KEY) missing.push("INNGEST_SIGNING_KEY");
  if (!env.INNGEST_EVENT_KEY) missing.push("INNGEST_EVENT_KEY");
  return missing;
}

export type ServerEnv = z.infer<typeof serverSchema>;

let cached: ServerEnv | undefined;

export function getServerEnv(): ServerEnv {
  if (!cached) {
    const parsed = serverSchema.safeParse(process.env);
    if (!parsed.success) {
      const fields = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
      throw new Error(`Invalid server environment variables: ${fields}`);
    }
    const missing = productionIssues(parsed.data);
    if (missing.length > 0) {
      throw new Error(`Invalid server environment variables: ${missing.join(", ")}`);
    }
    cached = parsed.data;
  }
  return cached;
}

/** AI provider settings. Separate so the app still runs before a key is added. */
const aiSchema = z.object({
  OPENAI_API_KEY: z.string().min(1, "OPENAI_API_KEY is required for embeddings"),
});

let aiCached: z.infer<typeof aiSchema> | undefined;

export function getAiEnv() {
  if (!aiCached) {
    const parsed = aiSchema.safeParse(process.env);
    if (!parsed.success) {
      throw new Error("OPENAI_API_KEY is not set");
    }
    aiCached = parsed.data;
  }
  return aiCached;
}
