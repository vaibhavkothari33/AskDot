import { BarChart3, LogOut, MessageSquare } from "lucide-react";
import { Dot } from "@/components/brand/dot";
import { Logo } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/brand/theme-toggle";
import { NavLink } from "@/components/dashboard/nav-link";
import { Button } from "@/components/ui/button";

interface ShellProps {
  workspaceName: string;
  email: string;
  children: React.ReactNode;
}

function SignOut() {
  return (
    <form action="/auth/signout" method="post">
      <Button type="submit" variant="outline" size="sm">
        <LogOut className="size-3.5" aria-hidden />
        Sign out
      </Button>
    </form>
  );
}

const NAV_ICON = <Dot className="size-4" />;
const CONVERSATIONS_ICON = <MessageSquare className="size-4" aria-hidden />;
const USAGE_ICON = <BarChart3 className="size-4" aria-hidden />;

export function DashboardShell({ workspaceName, email, children }: ShellProps) {
  const initial = workspaceName.trim().charAt(0).toUpperCase() || "W";

  return (
    <div className="flex min-h-svh flex-1 flex-col lg:flex-row">
      {/* Desktop sidebar */}
      <aside className="border-border hidden w-64 shrink-0 flex-col border-r lg:sticky lg:top-0 lg:flex lg:h-svh">
        <div className="px-5 pt-5 pb-4">
          <Logo href="/dashboard/assistants" />
        </div>

        <div className="border-border bg-surface mx-3 flex items-center gap-3 rounded-xl border p-3">
          <span className="bg-foreground text-background flex size-9 shrink-0 items-center justify-center rounded-lg text-sm font-semibold">
            {initial}
          </span>
          <div className="min-w-0 leading-tight">
            <p className="text-muted-foreground text-xs">Workspace</p>
            <p className="truncate text-sm font-medium">{workspaceName}</p>
          </div>
        </div>

        <nav aria-label="Main" className="mt-4 space-y-1 px-3">
          <NavLink href="/dashboard/assistants" variant="sidebar" icon={NAV_ICON}>
            Assistants
          </NavLink>
          <NavLink
            href="/dashboard/conversations"
            variant="sidebar"
            icon={CONVERSATIONS_ICON}
          >
            Conversations
          </NavLink>
          <NavLink href="/dashboard/usage" variant="sidebar" icon={USAGE_ICON}>
            Usage
          </NavLink>
        </nav>

        <div className="border-border mt-auto space-y-3 border-t p-4">
          <p className="text-muted-foreground truncate text-xs" title={email}>
            {email}
          </p>
          <div className="flex items-center justify-between">
            <SignOut />
            <ThemeToggle />
          </div>
        </div>
      </aside>

      {/* Mobile / tablet top bar */}
      <header className="border-border bg-background/80 sticky top-0 z-30 border-b backdrop-blur-xl lg:hidden">
        <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Logo href="/dashboard/assistants" />
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <SignOut />
          </div>
        </div>
        <nav aria-label="Main" className="flex gap-1 overflow-x-auto px-4 pb-3 sm:px-6">
          <NavLink href="/dashboard/assistants" icon={NAV_ICON}>
            <span className="ml-1.5">Assistants</span>
          </NavLink>
          <NavLink href="/dashboard/conversations" icon={CONVERSATIONS_ICON}>
            <span className="ml-1.5">Conversations</span>
          </NavLink>
          <NavLink href="/dashboard/usage" icon={USAGE_ICON}>
            <span className="ml-1.5">Usage</span>
          </NavLink>
        </nav>
      </header>

      <main className="min-w-0 flex-1">
        <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-8 sm:py-12">
          {children}
        </div>
      </main>
    </div>
  );
}
