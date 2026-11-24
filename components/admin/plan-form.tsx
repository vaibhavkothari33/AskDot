"use client";

import { useActionState } from "react";
import { setPlanAction, type AdminFormState } from "@/features/admin/actions";
import { PLAN_IDS, PLANS, type PlanId } from "@/lib/plans";

/** Changes one workspace's plan. The server re-checks that the caller is an admin. */
export function PlanForm({
  workspaceId,
  current,
  label,
}: {
  workspaceId: string;
  current: PlanId;
  label: string;
}) {
  const [state, action, pending] = useActionState<AdminFormState, FormData>(
    setPlanAction,
    {},
  );

  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="workspaceId" value={workspaceId} />
      <label className="sr-only" htmlFor={`plan-${workspaceId}`}>
        Plan for {label}
      </label>
      <select
        id={`plan-${workspaceId}`}
        name="plan"
        defaultValue={current}
        className="border-border bg-surface h-9 rounded-[10px] border px-2 text-sm"
      >
        {PLAN_IDS.map((id) => (
          <option key={id} value={id}>
            {PLANS[id].name}
          </option>
        ))}
      </select>
      <button
        type="submit"
        disabled={pending}
        className="border-border bg-surface hover:bg-surface-muted h-9 rounded-[10px] border px-3 text-sm font-medium disabled:opacity-60"
      >
        {pending ? "Saving…" : "Save"}
      </button>
      <span role="status" aria-live="polite" className="text-xs">
        {state.error && <span className="text-danger">{state.error}</span>}
        {state.saved && !state.error && (
          <span className="text-success">
            Saved: {PLANS[state.saved as PlanId]?.name}
          </span>
        )}
      </span>
    </form>
  );
}
