import Link from "next/link";
import type { Metadata } from "next";
import { Crowd } from "@/components/marketing/crowd";
import { StatusPage } from "@/components/marketing/status-page";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <StatusPage
      code="404"
      title="Page not found."
      subtitle="Let's get you back."
      body="The link may be broken, or the page may have moved. Check the address, or head back to somewhere familiar."
      actions={
        <>
          <Link href="/" className={buttonVariants()}>
            Go to home
          </Link>
          <Link
            href="/dashboard/assistants"
            className={buttonVariants({ variant: "outline" })}
          >
            Open dashboard
          </Link>
        </>
      }
      footer={
        <Crowd
          className="max-w-3xl"
          eager
          bubbles={[{ x: 50, text: "Sorry, I couldn't find that page.", delay: 500 }]}
        />
      }
    />
  );
}
