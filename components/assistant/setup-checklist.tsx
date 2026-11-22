import { Check } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { AssistantStatus } from "@/types/assistant";

interface Step {
  title: string;
  note: string;
  state: "done" | "soon";
}

/** Shows the road to a live assistant. Steps that aren't built yet are labelled honestly. */
export function SetupChecklist({ status }: { status: AssistantStatus }) {
  const steps: Step[] = [
    { title: "Create assistant", note: "Done", state: "done" },
    { title: "Add knowledge", note: "Coming soon", state: "soon" },
    { title: "Test in preview", note: "Coming soon", state: "soon" },
    {
      title: "Install on your site",
      note: status === "published" ? "Published, widget coming soon" : "Coming soon",
      state: "soon",
    },
  ];
  const done = steps.filter((s) => s.state === "done").length;

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-base font-semibold">Setup progress</h2>
        <span className="text-muted-foreground text-sm tabular-nums">
          {done} of {steps.length}
        </span>
      </div>
      <div
        className="bg-border mt-3 h-1 overflow-hidden rounded-full"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={steps.length}
        aria-valuenow={done}
        aria-label="Setup progress"
      >
        <div
          className="grow-x bg-primary h-full rounded-full"
          style={{ width: `${(done / steps.length) * 100}%` }}
        />
      </div>
      <ol className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((s) => (
          <li key={s.title} className="flex items-start gap-3">
            <span
              className={cn(
                "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border",
                s.state === "done"
                  ? "border-success bg-success text-white"
                  : "border-border text-transparent",
              )}
              aria-hidden
            >
              <Check className="size-3" />
            </span>
            <div>
              <p className="text-sm font-medium">{s.title}</p>
              <p className="text-muted-foreground text-xs">{s.note}</p>
            </div>
          </li>
        ))}
      </ol>
    </Card>
  );
}
