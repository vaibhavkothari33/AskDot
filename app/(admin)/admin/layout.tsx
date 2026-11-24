import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { Skeleton } from "@/components/ui/skeleton";
import { PRIVATE_ROBOTS } from "@/lib/seo";

// Internal area: keep it out of search results.
export const metadata: Metadata = {
  title: "Admin",
  robots: PRIVATE_ROBOTS,
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="border-border border-b">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-8">
          <div className="flex items-center gap-3">
            <Logo href="/dashboard/assistants" />
            <span className="border-border bg-surface-muted text-muted-foreground rounded-full border px-2.5 py-0.5 text-xs font-medium">
              Admin
            </span>
          </div>
          <Link
            href="/dashboard/assistants"
            className="text-muted-foreground hover:text-foreground text-sm transition-colors"
          >
            Back to dashboard
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl min-w-0 flex-1 px-4 py-8 sm:px-8 sm:py-10">
        <Suspense
          fallback={
            <div className="space-y-4" aria-busy="true" aria-label="Loading admin">
              <Skeleton className="h-7 w-40" />
              <Skeleton className="h-40 w-full rounded-[14px]" />
            </div>
          }
        >
          {children}
        </Suspense>
      </main>
    </div>
  );
}
