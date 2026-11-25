import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import { AuthSplit } from "@/components/auth/auth-split";
import { GoogleButton } from "@/components/auth/google-button";
import { SignInPointer } from "@/components/auth/sign-in-pointer";
import { Reveal } from "@/components/motion/reveal";

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false, follow: true },
};

async function LoginError({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  if (!error) return null;
  return (
    <p
      role="alert"
      className="border-danger/30 text-danger mb-4 rounded-lg border px-3 py-2 text-sm"
    >
      Sign-in didn&rsquo;t complete. Please try again.
    </p>
  );
}

export default function LoginPage(props: PageProps<"/login">) {
  return (
    <AuthSplit
      footnote="We only use your Google name, email and photo to create your account."
      floor={
        // desktop with height to spare only: it must never push the button down
        <div
          className="border-border mx-6 hidden border-b sm:mx-10 [@media(min-width:1024px)_and_(min-height:860px)]:block"
          aria-hidden="true"
        >
          <Image
            src="/illustrations/crowd-floor.png"
            alt=""
            width={2172}
            height={632}
            sizes="480px"
            className="mx-auto block h-auto w-full max-w-md dark:invert"
          />
        </div>
      }
    >
      <Reveal>
        <h1 className="text-center text-3xl font-semibold tracking-tight sm:text-4xl">
          Get started
        </h1>
        <p className="text-muted-foreground mt-3 text-center text-base text-balance">
          Set up your workspace in a minute and add an assistant to your website.
        </p>
      </Reveal>

      <Reveal delay={120} className="mt-9">
        <Suspense>
          <LoginError searchParams={props.searchParams as Promise<{ error?: string }>} />
        </Suspense>
        <SignInPointer>
          <GoogleButton />
        </SignInPointer>
        <p className="text-muted-foreground mt-4 text-center text-xs">
          No password to remember &middot; Nothing goes live until you publish
        </p>
      </Reveal>

      <Reveal delay={220} className="mt-9">
        <div className="border-border border-t pt-6 text-center text-sm">
          <span className="text-muted-foreground">New or returning? </span>
          <span className="font-medium">It&rsquo;s the same button.</span>
        </div>
      </Reveal>
    </AuthSplit>
  );
}
