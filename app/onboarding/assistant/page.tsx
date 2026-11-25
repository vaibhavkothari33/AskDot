import { Suspense } from "react";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { PortfolioLink } from "@/components/assistant/portfolio-link";
import { AuthSplit } from "@/components/auth/auth-split";
import { Reveal } from "@/components/motion/reveal";
import { FirstAssistantForm } from "@/components/onboarding/first-assistant-form";
import { Stepper } from "@/components/onboarding/stepper";
import { Skeleton } from "@/components/ui/skeleton";
import { getUser, getWorkspaceContext } from "@/lib/auth/session";
import { listAssistantsForWorkspace } from "@/server/services/assistants";

export const metadata: Metadata = { title: "Create your assistant" };

async function Gate() {
  if (!(await getUser())) redirect("/login");
  const ctx = await getWorkspaceContext();
  if (!ctx) redirect("/onboarding");
  // Only for brand-new workspaces: never push existing users back through setup.
  const { total } = await listAssistantsForWorkspace(ctx, { page: 1, limit: 1 });
  if (total > 0) redirect("/dashboard/assistants");

  return (
    <>
      <Reveal>
        <Stepper current={2} />
        <h1 className="mt-8 text-3xl font-semibold tracking-tight">
          Create your first assistant
        </h1>
        <p className="text-muted-foreground mt-3 text-base">
          We&rsquo;ve filled in a name to get you started. Next you&rsquo;ll add what it
          should know.
        </p>
      </Reveal>
      <Reveal delay={120} className="mt-8">
        <PortfolioLink className="mb-6" />
        <FirstAssistantForm defaultName={`${ctx.workspace.name} assistant`} />
      </Reveal>
    </>
  );
}

function Fallback() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-1 w-full" />
      <Skeleton className="mt-8 h-9 w-3/4" />
      <Skeleton className="h-5 w-full" />
      <Skeleton className="mt-6 h-12 w-full rounded-[10px]" />
      <Skeleton className="h-28 w-full rounded-[10px]" />
    </div>
  );
}

export default function FirstAssistantPage() {
  return (
    <AuthSplit>
      <Suspense fallback={<Fallback />}>
        <Gate />
      </Suspense>
    </AuthSplit>
  );
}
