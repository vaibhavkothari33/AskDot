import { z } from "zod";

/** Supabase project URL: origin only (no /rest/v1 or other path). */
export const supabaseUrlSchema = z
  .string()
  .url()
  .refine((v) => new URL(v).pathname === "/", {
    message: "Use the project URL only, e.g. https://xxxx.supabase.co (no /rest/v1)",
  });

/** Client-safe env. Only NEXT_PUBLIC_* values; never secrets. */
const clientSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.string().url().optional(),
  NEXT_PUBLIC_WIDGET_URL: z.string().url().optional(),
  NEXT_PUBLIC_PRODUCT_NAME: z.string().min(1).optional(),
  NEXT_PUBLIC_SUPABASE_URL: supabaseUrlSchema,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
});

export type ClientEnv = z.infer<typeof clientSchema>;

export function parseClientEnv(source: Record<string, string | undefined>): ClientEnv {
  const parsed = clientSchema.safeParse(source);
  if (!parsed.success) {
    const fields = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(`Invalid client environment variables: ${fields}`);
  }
  return parsed.data;
}

// Next inlines NEXT_PUBLIC_* only for static property access, so list each one.
export function getClientEnv(): ClientEnv {
  return parseClientEnv({
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL || undefined,
    NEXT_PUBLIC_WIDGET_URL: process.env.NEXT_PUBLIC_WIDGET_URL || undefined,
    NEXT_PUBLIC_PRODUCT_NAME: process.env.NEXT_PUBLIC_PRODUCT_NAME || undefined,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || undefined,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || undefined,
  });
}
