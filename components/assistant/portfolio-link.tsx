import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Dot } from "@/components/brand/dot";

/** The way into "fill it with your AI", shown wherever an assistant can be created. */
export function PortfolioLink({ className }: { className?: string }) {
  return (
    <Link
      href="/dashboard/assistants/new/portfolio"
      className={`border-border bg-surface hover:border-primary/50 group flex items-center gap-4 rounded-[18px] border p-4 text-left transition-colors ${className ?? ""}`}
    >
      <Dot pose="wave" className="w-14 shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">
          Add an AI assistant to your portfolio
        </span>
        <span className="text-muted-foreground mt-0.5 block text-sm">
          Ask ChatGPT or Claude to fill in the details for you.
        </span>
      </span>
      <ArrowRight
        className="text-muted-foreground size-4 shrink-0 transition-transform group-hover:translate-x-0.5"
        aria-hidden
      />
    </Link>
  );
}
