import { Suspense } from "react";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { AuthSplit } from "@/components/auth/auth-split";
import { OnboardingForm } from "@/components/dashboard/onboarding-form";
import { Reveal } from "@/components/motion/reveal";
import { Stepper } from "@/components/onboarding/stepper";
import { Skeleton } from "@/components/ui/skeleton";
import { getUser, getWorkspaceContext } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Set up your workspace" };

async function Gate() {
  if (!(await getUser())) redirect("/login");
  // Already has a workspace: continue with step 2 (it decides where to go next).
  if (await getWorkspaceContext()) redirect("/onboarding/assistant");
  return (
    <>
      <Reveal>
        <Stepper current={1} />
        <h1 className="mt-8 text-3xl font-semibold tracking-tight">
          Tell us about your business
        </h1>
        <p className="text-muted-foreground mt-3 text-base">
          This is how your assistant will introduce itself. You can change it later.
        </p>
      </Reveal>
      <Reveal delay={120} className="mt-8">
        <OnboardingForm />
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
      <Skeleton className="h-12 w-full rounded-[10px]" />
    </div>
  );
}

export default function OnboardingPage() {
  return (
    <AuthSplit>
      <Suspense fallback={<Fallback />}>
        <Gate />
      </Suspense>
    </AuthSplit>
  );
}
