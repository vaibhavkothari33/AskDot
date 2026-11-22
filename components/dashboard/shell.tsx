import { Logo } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/brand/theme-toggle";
import { NavLink } from "@/components/dashboard/nav-link";
import { Button } from "@/components/ui/button";

interface ShellProps {
  workspaceName: string;
  email: string;
  children: React.ReactNode;
}

export function DashboardShell({ workspaceName, email, children }: ShellProps) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-4 sm:px-6">
        <Logo href="/dashboard/assistants" />
        <nav
          aria-label="Main"
          className="border-border bg-surface flex items-center gap-1 rounded-full border p-1 sm:ml-4"
        >
          <NavLink href="/dashboard/assistants">Assistants</NavLink>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <div className="hidden text-right sm:block">
            <p className="text-sm leading-tight font-medium">{workspaceName}</p>
            <p className="text-muted-foreground text-xs">{email}</p>
          </div>
          <ThemeToggle />
          <form action="/auth/signout" method="post">
            <Button type="submit" variant="outline" size="sm">
              Sign out
            </Button>
          </form>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-4 pb-10 sm:px-6 sm:pt-6">
        {children}
      </main>
    </div>
  );
}
