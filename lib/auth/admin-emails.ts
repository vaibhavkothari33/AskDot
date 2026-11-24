/**
 * Who may open /admin. Pure and dependency-free so it can be unit tested.
 * The list comes from the ADMIN_EMAILS environment variable (comma separated). Empty means
 * nobody, so a missing variable can never accidentally open the area.
 */
export function parseAdminEmails(raw: string | null | undefined): Set<string> {
  return new Set(
    (raw ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter((e) => e.length > 0 && e.includes("@")),
  );
}

export interface AdminCandidate {
  email?: string | null;
  /** Set by Supabase once the address has been verified (Google sign-in verifies it). */
  email_confirmed_at?: string | null;
}

/** Exact, case-insensitive match on a VERIFIED email. No wildcards, no domain matching. */
export function isAdminUser(
  user: AdminCandidate | null | undefined,
  allowed: Set<string>,
): boolean {
  if (!user?.email || !user.email_confirmed_at) return false;
  return allowed.has(user.email.trim().toLowerCase());
}
