"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FileText, Globe, MessageSquareText, RotateCw, Trash2 } from "lucide-react";
import { SourceStatusBadge } from "@/components/knowledge/source-status";
import { Button } from "@/components/ui/button";
import type { KnowledgeSource, SourceType } from "@/types/knowledge";

const ICONS: Record<SourceType, React.ReactNode> = {
  website: <Globe className="size-5" aria-hidden />,
  file: <FileText className="size-5" aria-hidden />,
  faq: <MessageSquareText className="size-5" aria-hidden />,
};

function formatBytes(n: number | null) {
  if (!n) return "";
  return n < 1024 * 1024
    ? `${Math.max(1, Math.round(n / 1024))} KB`
    : `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function subtitle(s: KnowledgeSource) {
  if (s.type === "website") return s.url ?? "";
  if (s.type === "file")
    return [s.file_name, formatBytes(s.file_size)].filter(Boolean).join(" · ");
  return "Written answer";
}

async function call(url: string, method: "POST" | "DELETE") {
  const res = await fetch(url, { method });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.error?.message ?? "Something went wrong. Please try again.");
  }
}

export function SourceRow({ source }: { source: KnowledgeSource }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const busy = source.status === "pending" || source.status === "processing";

  function run(url: string, method: "POST" | "DELETE") {
    setError(null);
    start(async () => {
      try {
        await call(url, method);
        setConfirming(false);
        router.refresh();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Something went wrong.");
      }
    });
  }

  return (
    <li className="px-4 py-4 sm:px-5">
      <div className="flex items-start gap-4">
        <span className="bg-surface-muted text-muted-foreground flex size-10 shrink-0 items-center justify-center rounded-lg">
          {ICONS[source.type]}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className="truncate text-sm font-medium sm:text-base">{source.title}</p>
            <SourceStatusBadge status={source.status} />
          </div>
          <p className="text-muted-foreground mt-0.5 truncate text-sm">
            {subtitle(source)}
          </p>

          <p className="text-muted-foreground mt-1 text-xs">
            {source.status === "processing" && "Reading and indexing this source…"}
            {source.status === "pending" && "Waiting to start…"}
            {source.status === "completed" && (
              <>
                {source.pages_total > 0 &&
                  `${source.pages_total} ${source.pages_total === 1 ? "page" : "pages"} · `}
                Last synced{" "}
                {source.last_synced_at && (
                  <time dateTime={source.last_synced_at} suppressHydrationWarning>
                    {new Date(source.last_synced_at).toLocaleString("en-GB", {
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </time>
                )}
              </>
            )}
          </p>

          {source.status === "failed" && source.error_message && (
            <p role="alert" className="text-danger mt-1.5 text-sm">
              {source.error_message}
            </p>
          )}
          {error && (
            <p role="alert" className="text-danger mt-1.5 text-sm">
              {error}
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {!busy && (
            <Button
              variant="ghost"
              size="sm"
              loading={pending && !confirming}
              onClick={() => run(`/api/v1/sources/${source.id}/retry`, "POST")}
              aria-label={`${source.status === "failed" ? "Retry" : "Sync again"}: ${source.title}`}
            >
              <RotateCw className="size-3.5" aria-hidden />
              <span className="hidden sm:inline">
                {source.status === "failed" ? "Retry" : "Sync"}
              </span>
            </Button>
          )}
          {!confirming ? (
            <Button
              variant="ghost"
              size="sm"
              className="text-danger"
              onClick={() => setConfirming(true)}
              aria-label={`Delete ${source.title}`}
            >
              <Trash2 className="size-3.5" aria-hidden />
              <span className="hidden sm:inline">Delete</span>
            </Button>
          ) : (
            <div
              role="alertdialog"
              aria-label="Confirm delete"
              className="flex items-center gap-1"
            >
              <Button
                variant="destructive"
                size="sm"
                loading={pending}
                onClick={() => run(`/api/v1/sources/${source.id}`, "DELETE")}
              >
                Delete
              </Button>
              <Button variant="outline" size="sm" onClick={() => setConfirming(false)}>
                Cancel
              </Button>
            </div>
          )}
        </div>
      </div>
    </li>
  );
}
