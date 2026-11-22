const STEPS = ["Your business", "Your assistant"];

/** Progress for the onboarding flow. `current` is 1-based. */
export function Stepper({ current }: { current: 1 | 2 }) {
  return (
    <div aria-label={`Step ${current} of ${STEPS.length}`} role="group">
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">
          Step {current} of {STEPS.length}
        </span>
        <span className="font-medium">{STEPS[current - 1]}</span>
      </div>
      <div className="bg-border mt-2 h-1 overflow-hidden rounded-full">
        <div
          className="grow-x bg-primary h-full rounded-full"
          style={{ width: `${(current / STEPS.length) * 100}%` }}
        />
      </div>
    </div>
  );
}
