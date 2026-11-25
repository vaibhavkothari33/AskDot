"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  reinstateAction,
  suspendAction,
  type AdminFormState,
} from "@/features/admin/actions";

/** Suspend (with a reason, two steps) or reinstate. The server re-checks admin rights. */
export function SuspendForm({
  workspaceId,
  suspended,
  label,
}: {
  workspaceId: string;
  suspended: boolean;
  label: string;
}) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<AdminFormState, FormData>(
    suspended ? reinstateAction : suspendAction,
    {},
  );
  const error = state.error && (
    <p role="alert" className="text-danger mt-1 text-xs">
      {state.error}
    </p>
  );

  if (!suspended && !open) {
    return (
      <Button
        variant="outline"
        size="sm"
        className="text-danger"
        onClick={() => setOpen(true)}
        aria-label={`Suspend ${label}`}
      >
        Suspend
      </Button>
    );
  }

  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="workspaceId" value={workspaceId} />
      {suspended ? (
        <Button type="submit" variant="outline" size="sm" loading={pending}>
          Reinstate
        </Button>
      ) : (
        <>
          <label className="sr-only" htmlFor={`reason-${workspaceId}`}>
            Reason for suspending {label}
          </label>
          <input
            id={`reason-${workspaceId}`}
            name="reason"
            required
            minLength={3}
            maxLength={500}
            placeholder="Reason"
            autoFocus
            className="border-border bg-surface h-9 w-44 rounded-[10px] border px-2 text-sm"
          />
          <Button type="submit" variant="destructive" size="sm" loading={pending}>
            Confirm
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
            Cancel
          </Button>
        </>
      )}
      {error}
    </form>
  );
}
