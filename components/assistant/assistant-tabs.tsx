"use client";

import { BookOpen, Code, Palette, Play, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

/** Sub-navigation between an assistant's pages. */
export function AssistantTabs({ assistantId }: { assistantId: string }) {
  const pathname = usePathname();
  const base = `/dashboard/assistants/${assistantId}`;
  const tabs = [
    { href: base, label: "Settings", icon: Settings, active: pathname === base },
    {
      href: `${base}/knowledge`,
      label: "Knowledge",
      icon: BookOpen,
      active: pathname.startsWith(`${base}/knowledge`),
    },
    {
      href: `${base}/preview`,
      label: "Preview",
      icon: Play,
      active: pathname.startsWith(`${base}/preview`),
    },
    {
      href: `${base}/appearance`,
      label: "Appearance",
      icon: Palette,
      active: pathname.startsWith(`${base}/appearance`),
    },
    {
      href: `${base}/install`,
      label: "Install",
      icon: Code,
      active: pathname.startsWith(`${base}/install`),
    },
  ];
  return (
    <nav
      aria-label="Assistant sections"
      className="bg-surface-muted mb-6 flex gap-1 overflow-x-auto rounded-2xl p-1"
    >
      {tabs.map(({ href, label, active, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={active ? "page" : undefined}
          className={cn(
            "inline-flex h-10 flex-1 shrink-0 items-center justify-center gap-2 rounded-xl px-3 text-sm font-medium whitespace-nowrap transition-colors",
            active
              ? "bg-surface text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <Icon className="size-4" aria-hidden />
          {label}
        </Link>
      ))}
    </nav>
  );
}
