import { Suspense } from "react";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { OnboardingForm } from "@/components/dashboard/onboarding-form";
import { Card } from "@/components/ui/card";
import { getUser, getWorkspaceContext } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Create your workspace" };

async function Gate() {
  if (!(await getUser())) redirect("/login");
  if (await getWorkspaceContext()) redirect("/dashboard/assistants");
  return (
    <Card>
      <OnboardingForm />
    </Card>
  );
}

export default function OnboardingPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-16">
      <div className="mb-8">
        <h1 className="text-2xl font-semibold tracking-tight">Create your workspace</h1>
        <p className="text-muted-foreground mt-2 text-sm">
          Tell us about your business. You can change this later.
        </p>
      </div>
      <Suspense fallback={<Card className="h-64" aria-busy="true" />}>
        <Gate />
      </Suspense>
    </main>
  );
}
