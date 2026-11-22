"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import {
  deleteAssistantAction,
  setAssistantStatusAction,
} from "@/features/assistants/actions";
import type { AssistantStatus } from "@/types/assistant";

/** Publish / pause / resume. Lives in the page header. */
export function StatusControl({
  assistantId,
  status,
}: {
  assistantId: string;
  status: AssistantStatus;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function setStatus(next: AssistantStatus) {
    setError(null);
    start(async () => {
      const res = await setAssistantStatusAction(assistantId, next);
      if (res.error) setError(res.error);
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      {status === "published" ? (
        <Button variant="outline" loading={pending} onClick={() => setStatus("paused")}>
          Pause
        </Button>
      ) : (
        <Button loading={pending} onClick={() => setStatus("published")}>
          {status === "paused" ? "Resume" : "Publish"}
        </Button>
      )}
      {error && (
        <p role="alert" className="text-danger text-xs">
          {error}
        </p>
      )}
    </div>
  );
}

/** Two-step delete so it can't be triggered by one stray click. */
export function DeleteControl({ assistantId }: { assistantId: string }) {
  const [pending, start] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function remove() {
    setError(null);
    start(async () => {
      const res = await deleteAssistantAction(assistantId);
      if (res?.error) setError(res.error);
    });
  }

  return (
    <div className="space-y-2">
      {!confirming ? (
        <Button
          variant="outline"
          className="text-danger"
          onClick={() => setConfirming(true)}
        >
          Delete assistant
        </Button>
      ) : (
        <div
          role="alertdialog"
          aria-label="Confirm delete"
          className="flex flex-wrap items-center gap-2"
        >
          <span className="text-sm">Delete permanently?</span>
          <Button variant="destructive" size="sm" loading={pending} onClick={remove}>
            Yes, delete
          </Button>
          <Button variant="outline" size="sm" onClick={() => setConfirming(false)}>
            Cancel
          </Button>
        </div>
      )}
      {error && (
        <p role="alert" className="text-danger text-sm">
          {error}
        </p>
      )}
    </div>
  );
}
