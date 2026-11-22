import * as React from "react";
import { cn } from "@/lib/utils";

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
}

export function Textarea({
  className,
  invalid,
  ref,
  ...props
}: TextareaProps & { ref?: React.Ref<HTMLTextAreaElement> }) {
  return (
    <textarea
      ref={ref}
      aria-invalid={invalid || undefined}
      className={cn(
        "rounded-control bg-surface text-foreground placeholder:text-muted-foreground focus-visible:outline-ring min-h-28 w-full border px-3 py-3 text-base focus-visible:outline-2 focus-visible:outline-offset-0 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm",
        invalid ? "border-danger" : "border-border",
        className,
      )}
      {...props}
    />
  );
}
