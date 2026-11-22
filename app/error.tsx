"use client";

import Link from "next/link";
import { StatusPage } from "@/components/marketing/status-page";
import { Button, buttonVariants } from "@/components/ui/button";

export default function Error({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <StatusPage
      code="Error"
      title="Something went wrong."
      subtitle="It's on our side."
      body="An unexpected error stopped this page from loading. Try again, and if it keeps happening, come back in a few minutes."
      actions={
        <>
          <Button onClick={reset}>Try again</Button>
          <Link href="/" className={buttonVariants({ variant: "outline" })}>
            Go to home
          </Link>
        </>
      }
    />
  );
}
