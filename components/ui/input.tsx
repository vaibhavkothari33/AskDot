import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
}

export function Input({
  className,
  invalid,
  ref,
  ...props
}: InputProps & { ref?: React.Ref<HTMLInputElement> }) {
  return (
    <input
      ref={ref}
      aria-invalid={invalid || undefined}
      className={cn(
        "rounded-control bg-surface text-foreground placeholder:text-muted-foreground focus-visible:outline-ring h-12 w-full border px-3 text-base focus-visible:outline-2 focus-visible:outline-offset-0 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm",
        invalid ? "border-danger" : "border-border",
        className,
      )}
      {...props}
    />
  );
}
