import { Suspense } from "react";
import { DashboardShell } from "@/components/dashboard/shell";
import { requireWorkspaceContext } from "@/lib/auth/session";

async function Gate({ children }: { children: React.ReactNode }) {
  const { user, workspace } = await requireWorkspaceContext();
  return (
    <DashboardShell workspaceName={workspace.name} email={user.email ?? ""}>
      {children}
    </DashboardShell>
  );
}

export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  return (
    <Suspense
      fallback={
        <div className="flex-1" aria-busy="true" aria-label="Loading dashboard" />
      }
    >
      <Gate>{children}</Gate>
    </Suspense>
  );
}
