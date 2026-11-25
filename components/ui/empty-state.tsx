import * as React from "react";
import { Dot } from "@/components/brand/dot";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  title: string;
  description: string;
  /** One clear action (e.g. a Button or link). */
  action?: React.ReactNode;
  /** Optional decorative illustration shown above the title. */
  illustration?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  title,
  description,
  action,
  illustration,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "rounded-card border-border flex flex-col items-center border border-dashed px-6 py-12 text-center",
        className,
      )}
    >
      <div className="mb-4">{illustration ?? <Dot pose="wave" className="w-20" />}</div>
      <h3 className="text-base font-semibold">{title}</h3>
      <p className="text-muted-foreground mt-1 max-w-sm text-sm">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
