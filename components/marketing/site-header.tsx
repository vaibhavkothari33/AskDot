import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/brand/theme-toggle";
import { buttonVariants } from "@/components/ui/button";

const LINKS = [
  { href: "/#preview", label: "Preview" },
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#install", label: "Install" },
  { href: "/#faq", label: "FAQ" },
  { href: "/docs", label: "Docs" },
];

export function SiteHeader() {
  return (
    <header className="bg-background sticky top-0 z-40">
      <div className="mx-auto grid w-full max-w-6xl grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 py-4 sm:px-6">
        <Logo />
        <nav
          aria-label="Sections"
          className="border-border bg-surface hidden items-center gap-1 rounded-full border p-1 md:flex"
        >
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="text-muted-foreground hover:text-foreground rounded-full px-3 py-1.5 text-sm whitespace-nowrap transition-colors lg:px-4"
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="col-start-3 flex items-center justify-end gap-1 sm:gap-2">
          <ThemeToggle />
          <Link href="/login" className={buttonVariants({ size: "sm" })}>
            Get started
          </Link>
        </div>
      </div>
    </header>
  );
}
