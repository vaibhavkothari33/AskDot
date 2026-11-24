import "server-only";
import { createHmac } from "node:crypto";
import { getServerEnv } from "@/lib/env/server";

/** CORS headers for a request whose Origin has ALREADY been checked against the allowed list. */
export function corsHeaders(allowedOrigin: string): Record<string, string> {
  return {
    "access-control-allow-origin": allowedOrigin,
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "content-type, x-visitor-id",
    "access-control-max-age": "600",
    // the response differs per Origin, so caches must key on it
    vary: "Origin",
  };
}

/**
 * Best-effort client address. Only the keyed hash is ever stored.
 *
 * `X-Forwarded-For` is only trustworthy when a proxy you control overwrites it (Vercel does).
 * Anywhere else a client can send any value and dodge the per-address limits. Set
 * CLIENT_IP_HEADER to the header your platform sets itself (for example `cf-connecting-ip`
 * behind Cloudflare, or `x-vercel-forwarded-for` on Vercel); when it is set and missing, the
 * request lands in the shared "unknown" bucket instead of falling back to a spoofable header.
 */
export function clientIp(
  headers: Headers,
  trustedHeader: string | undefined = process.env.CLIENT_IP_HEADER?.trim().toLowerCase(),
): string {
  if (trustedHeader) {
    return headers.get(trustedHeader)?.split(",")[0]?.trim() || "unknown";
  }
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || headers.get("x-real-ip")?.trim() || "unknown";
}

/**
 * Keyed hash of an address: stable enough for rate limiting, but the address itself is never
 * stored. The key is derived from the server secret, so no extra configuration is needed.
 */
export function hashIp(
  ip: string,
  secret = getServerEnv().SUPABASE_SERVICE_ROLE_KEY,
): string {
  return createHmac("sha256", secret).update(`ip:${ip}`).digest("hex").slice(0, 32);
}
