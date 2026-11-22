import { Suspense } from "react";
import type { Metadata } from "next";
import { GoogleButton } from "@/components/auth/google-button";
import { Card } from "@/components/ui/card";
import { productConfig } from "@/lib/config";

export const metadata: Metadata = { title: "Sign in" };

async function LoginError({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  if (!error) return null;
  return (
    <p role="alert" className="text-danger mb-4 text-sm">
      Sign-in failed. Please try again.
    </p>
  );
}

export default function LoginPage(props: PageProps<"/login">) {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-4 py-16">
      <div className="mb-8 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">
          Sign in to {productConfig.name}
        </h1>
        <p className="text-muted-foreground mt-2 text-sm">
          Use your Google account to continue.
        </p>
      </div>
      <Card>
        <Suspense>
          <LoginError searchParams={props.searchParams as Promise<{ error?: string }>} />
        </Suspense>
        <GoogleButton />
      </Card>
    </main>
  );
}
