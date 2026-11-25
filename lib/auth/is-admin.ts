import "server-only";
import {
  isAdminUser,
  parseAdminEmails,
  type AdminCandidate,
} from "@/lib/auth/admin-emails";

/** Whether this signed-in user is on ADMIN_EMAILS with a verified address. */
export function isAdminAccount(user: AdminCandidate | null | undefined): boolean {
  return isAdminUser(user, parseAdminEmails(process.env.ADMIN_EMAILS));
}
