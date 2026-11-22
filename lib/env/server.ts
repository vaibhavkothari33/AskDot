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
});

export type ServerEnv = z.infer<typeof serverSchema>;

let cached: ServerEnv | undefined;

export function getServerEnv(): ServerEnv {
  if (!cached) {
    const parsed = serverSchema.safeParse(process.env);
    if (!parsed.success) {
      const fields = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
      throw new Error(`Invalid server environment variables: ${fields}`);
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
