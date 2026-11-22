"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

interface NavLinkProps {
  href: string;
  children: React.ReactNode;
  icon?: React.ReactNode;
  /** `pill` for the mobile bar, `sidebar` for the desktop rail. */
  variant?: "pill" | "sidebar";
}

export function NavLink({ href, children, icon, variant = "pill" }: NavLinkProps) {
  const active = usePathname().startsWith(href);
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "inline-flex items-center text-sm font-medium transition-colors",
        variant === "pill" && "h-8 rounded-full px-4",
        variant === "sidebar" && "h-9 w-full gap-2.5 rounded-lg px-3",
        active
          ? "bg-surface text-foreground border-border border"
          : "text-muted-foreground hover:text-foreground border border-transparent",
      )}
    >
      {icon}
      {children}
    </Link>
  );
}
