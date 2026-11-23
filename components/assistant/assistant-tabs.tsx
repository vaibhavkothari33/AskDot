"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

/** Sub-navigation between an assistant's pages. */
export function AssistantTabs({ assistantId }: { assistantId: string }) {
  const pathname = usePathname();
  const base = `/dashboard/assistants/${assistantId}`;
  const tabs = [
    { href: base, label: "Settings", active: pathname === base },
    {
      href: `${base}/knowledge`,
      label: "Knowledge",
      active: pathname.startsWith(`${base}/knowledge`),
    },
    {
      href: `${base}/preview`,
      label: "Preview",
      active: pathname.startsWith(`${base}/preview`),
    },
    {
      href: `${base}/appearance`,
      label: "Appearance",
      active: pathname.startsWith(`${base}/appearance`),
    },
    {
      href: `${base}/install`,
      label: "Install",
      active: pathname.startsWith(`${base}/install`),
    },
  ];
  return (
    <nav
      aria-label="Assistant sections"
      className="border-border mb-8 flex gap-1 border-b"
    >
      {tabs.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={t.active ? "page" : undefined}
          className={cn(
            "-mb-px border-b-2 px-3 py-2.5 text-sm font-medium transition-colors",
            t.active
              ? "border-foreground text-foreground"
              : "text-muted-foreground hover:text-foreground border-transparent",
          )}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
