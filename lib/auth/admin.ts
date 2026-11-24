import "server-only";
import { notFound, redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { isAdminUser, parseAdminEmails } from "@/lib/auth/admin-emails";
import { getUser } from "@/lib/auth/session";
import { getServerEnv } from "@/lib/env/server";

/**
 * Guard for every admin page and action. The user comes from getUser(), which asks Supabase to
 * validate the token (never the unverified cookie contents). Signed-out visitors go to login;
 * everyone else who is not on the list gets a plain 404, so the area does not advertise itself.
 *
 * Call this inside each server action as well: hiding a page is not authorisation.
 */
export async function requireAdmin(): Promise<User> {
  const user = await getUser();
  if (!user) redirect("/login");
  const allowed = parseAdminEmails(getServerEnv().ADMIN_EMAILS);
  if (!isAdminUser(user, allowed)) notFound();
  return user;
}
