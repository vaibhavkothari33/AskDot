import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/brand/theme-toggle";
import { buttonVariants } from "@/components/ui/button";

const LINKS = [
  { href: "#preview", label: "Preview" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#install", label: "Install" },
  { href: "#faq", label: "FAQ" },
];

export function SiteHeader() {
  return (
    <header className="bg-background/70 sticky top-0 z-40 backdrop-blur-xl backdrop-saturate-150">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
        <Logo />
        <nav
          aria-label="Sections"
          className="border-border bg-surface hidden items-center gap-1 rounded-full border p-1 md:flex"
        >
          {LINKS.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="text-muted-foreground hover:text-foreground rounded-full px-4 py-1.5 text-sm transition-colors"
            >
              {l.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-1 sm:gap-2">
          <ThemeToggle />
          <Link
            href="/login"
            className="text-muted-foreground hover:text-foreground hidden px-3 text-sm sm:inline"
          >
            Sign in
          </Link>
          <Link href="/login" className={buttonVariants({ size: "sm" })}>
            Get started
          </Link>
        </div>
      </div>
    </header>
  );
}
