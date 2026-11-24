import { Suspense } from "react";
import type { Metadata } from "next";
import { Logo } from "@/components/brand/logo";
import { DashboardShell } from "@/components/dashboard/shell";
import { Skeleton } from "@/components/ui/skeleton";
import { requireWorkspaceContext } from "@/lib/auth/session";
import { PRIVATE_ROBOTS } from "@/lib/seo";

export const metadata: Metadata = { robots: PRIVATE_ROBOTS };

async function Gate({ children }: { children: React.ReactNode }) {
  const { user, workspace } = await requireWorkspaceContext();
  return (
    <DashboardShell workspaceName={workspace.name} email={user.email ?? ""}>
      {children}
    </DashboardShell>
  );
}

/** Shown instantly while the session is checked, so navigation never feels blank. */
function ShellFallback() {
  return (
    <div
      className="flex min-h-full flex-1 flex-col"
      aria-busy="true"
      aria-label="Loading dashboard"
    >
      <header className="mx-auto flex w-full max-w-5xl items-center gap-4 px-4 py-4 sm:px-6">
        <Logo href="/dashboard/assistants" />
        <Skeleton className="h-10 w-32 rounded-full" />
      </header>
      <div className="mx-auto w-full max-w-5xl flex-1 space-y-4 px-4 pt-6 sm:px-6">
        <Skeleton className="h-7 w-40" />
        <Skeleton className="h-4 w-56" />
      </div>
    </div>
  );
}

export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  return (
    <Suspense fallback={<ShellFallback />}>
      <Gate>{children}</Gate>
    </Suspense>
  );
}
