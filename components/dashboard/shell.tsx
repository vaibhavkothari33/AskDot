import Link from "next/link";
import { Button } from "@/components/ui/button";
import { NavLink } from "@/components/dashboard/nav-link";
import { productConfig } from "@/lib/config";

interface ShellProps {
  workspaceName: string;
  email: string;
  children: React.ReactNode;
}

export function DashboardShell({ workspaceName, email, children }: ShellProps) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="border-border bg-surface border-b">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
          <Link href="/dashboard/assistants" className="text-base font-semibold">
            {productConfig.name}
          </Link>
          <nav aria-label="Main" className="flex flex-1 items-center gap-1">
            <NavLink href="/dashboard/assistants">Assistants</NavLink>
          </nav>
          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm leading-tight font-medium">{workspaceName}</p>
              <p className="text-muted-foreground text-xs">{email}</p>
            </div>
            <form action="/auth/signout" method="post">
              <Button type="submit" variant="outline" size="sm">
                Sign out
              </Button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>
    </div>
  );
}
