import { Badge } from "@/components/ui/badge";
import type { AssistantStatus } from "@/types/assistant";

const MAP: Record<
  AssistantStatus,
  { label: string; tone: "neutral" | "success" | "danger" }
> = {
  draft: { label: "Draft", tone: "neutral" },
  published: { label: "Published", tone: "success" },
  paused: { label: "Paused", tone: "danger" },
};

export function StatusBadge({ status }: { status: AssistantStatus }) {
  const { label, tone } = MAP[status];
  return <Badge tone={tone}>{label}</Badge>;
}
