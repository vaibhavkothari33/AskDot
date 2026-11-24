/**
 * Cross-site request forgery guard for cookie-authenticated writes.
 *
 * The session cookie is SameSite=Lax, which already stops most cross-site POSTs. This is a
 * second layer that does not depend on cookie attributes: a browser always tells the server
 * where a write came from (`Origin`, and `Sec-Fetch-Site` in modern browsers), so a write that
 * came from another website is refused.
 *
 * Requests with neither header come from non-browser clients (curl, tests, server to server).
 * They cannot ride on a victim's cookies, so there is nothing to forge.
 */
export function isSameOriginRequest(req: Request, appUrl?: string | null): boolean {
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") return false;

  const origin = req.headers.get("origin");
  if (!origin) return true;

  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    return false; // includes the literal "null" origin
  }

  const allowed = new Set<string>();
  const host = req.headers.get("host");
  if (host) allowed.add(host);
  const forwarded = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  if (forwarded) allowed.add(forwarded);
  if (appUrl) {
    try {
      allowed.add(new URL(appUrl).host);
    } catch {
      // a malformed configured URL just adds nothing
    }
  }
  return allowed.has(originHost);
}

export const WRITE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
