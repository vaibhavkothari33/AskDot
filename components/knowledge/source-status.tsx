import { Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { SourceStatus } from "@/types/knowledge";

const MAP: Record<
  SourceStatus,
  { label: string; tone: "neutral" | "success" | "danger" | "primary" }
> = {
  pending: { label: "Pending", tone: "neutral" },
  processing: { label: "Processing", tone: "primary" },
  completed: { label: "Completed", tone: "success" },
  failed: { label: "Failed", tone: "danger" },
  paused: { label: "Paused", tone: "neutral" },
};

/** Status is always spelled out, never colour alone. */
export function SourceStatusBadge({ status }: { status: SourceStatus }) {
  const { label, tone } = MAP[status];
  return (
    <Badge tone={tone}>
      {status === "processing" && <Loader2 className="size-3 animate-spin" aria-hidden />}
      {label}
    </Badge>
  );
}
