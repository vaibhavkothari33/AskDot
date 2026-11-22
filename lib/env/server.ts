import "server-only";
import { z } from "zod";

/**
 * Validated server-side environment. Secrets live here only.
 * Phase 0 has no required variables; add each one in the phase that uses it
 * (Supabase in Phase 1, AI providers in Phase 3, etc.) and fail fast.
 */
const serverSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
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
