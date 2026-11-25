import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { StatusPage } from "@/components/marketing/status-page";
import { Button } from "@/components/ui/button";
import { getUser, getWorkspaceContext } from "@/lib/auth/session";
import { PRIVATE_ROBOTS } from "@/lib/seo";
import { isSuspended } from "@/server/services/suspension";

export const metadata: Metadata = { title: "Account suspended", robots: PRIVATE_ROBOTS };

async function Gate() {
  if (!(await getUser())) redirect("/login");
  const ctx = await getWorkspaceContext();
  if (!ctx || !(await isSuspended(ctx.workspace.id))) redirect("/dashboard");

  const contact = process.env.NEXT_PUBLIC_CONTACT_EMAIL;
  return (
    <StatusPage
      code="Suspended"
      title="Your account is paused."
      subtitle="Your assistant is offline."
      body={
        contact
          ? `If you think this is a mistake, write to ${contact}.`
          : "If you think this is a mistake, please contact support."
      }
      actions={
        <form action="/auth/signout" method="post">
          <Button type="submit" variant="outline">
            Sign out
          </Button>
        </form>
      }
    />
  );
}

export default function SuspendedPage() {
  return (
    <Suspense>
      <Gate />
    </Suspense>
  );
}
