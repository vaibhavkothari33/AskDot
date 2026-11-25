"use client";

import { Contrast } from "lucide-react";

/** Stateless: reads and writes the data-theme attribute directly. */
export function ThemeToggle() {
  function toggle() {
    const root = document.documentElement;
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    if (next === "dark") root.dataset.theme = "dark";
    else delete root.dataset.theme;
    try {
      localStorage.setItem("theme", next);
    } catch {
      // storage unavailable: the choice just won't persist
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Toggle dark mode"
      className="text-muted-foreground hover:text-foreground hover:bg-surface-muted inline-flex size-9 items-center justify-center rounded-full transition-colors"
    >
      <Contrast
        className="size-4 transition-transform duration-300 dark:rotate-180"
        aria-hidden
      />
    </button>
  );
}
