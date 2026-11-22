import { cn } from "@/lib/utils";

/** Layout-preserving placeholder for loading states. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn("bg-surface-muted animate-pulse rounded-md", className)}
    />
  );
}
