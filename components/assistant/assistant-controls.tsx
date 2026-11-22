"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import {
  deleteAssistantAction,
  setAssistantStatusAction,
} from "@/features/assistants/actions";
import type { AssistantStatus } from "@/types/assistant";

export function AssistantControls({
  assistantId,
  status,
}: {
  assistantId: string;
  status: AssistantStatus;
}) {
  const [pending, start] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function setStatus(next: AssistantStatus) {
    setError(null);
    start(async () => {
      const res = await setAssistantStatusAction(assistantId, next);
      if (res.error) setError(res.error);
    });
  }

  function remove() {
    setError(null);
    start(async () => {
      const res = await deleteAssistantAction(assistantId);
      if (res?.error) setError(res.error);
    });
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        {status !== "published" && (
          <Button loading={pending} onClick={() => setStatus("published")}>
            {status === "paused" ? "Resume" : "Publish"}
          </Button>
        )}
        {status === "published" && (
          <Button variant="outline" loading={pending} onClick={() => setStatus("paused")}>
            Pause
          </Button>
        )}
        {!confirming ? (
          <Button
            variant="ghost"
            className="text-danger"
            onClick={() => setConfirming(true)}
          >
            Delete
          </Button>
        ) : (
          <div
            role="alertdialog"
            aria-label="Confirm delete"
            className="flex items-center gap-2"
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
      </div>
      {error && (
        <p role="alert" className="text-danger text-sm">
          {error}
        </p>
      )}
    </div>
  );
}
