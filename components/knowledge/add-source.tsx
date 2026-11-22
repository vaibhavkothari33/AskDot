"use client";

import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, Globe, MessageSquareText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { LIMITS } from "@/lib/limits";
import { cn } from "@/lib/utils";

type Tab = "website" | "file" | "faq";

const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
  { id: "website", label: "Website", icon: <Globe className="size-4" aria-hidden /> },
  { id: "file", label: "File", icon: <FileText className="size-4" aria-hidden /> },
  {
    id: "faq",
    label: "Written answer",
    icon: <MessageSquareText className="size-4" aria-hidden />,
  },
];

const MAX_MB = LIMITS.file.maxBytes / (1024 * 1024);

async function errorMessage(res: Response) {
  const body = await res.json().catch(() => null);
  return body?.error?.message ?? "Something went wrong. Please try again.";
}

export function AddSource({ assistantId }: { assistantId: string }) {
  const router = useRouter();
  const baseId = useId();
  const [tab, setTab] = useState<Tab>("website");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  function switchTab(next: Tab) {
    setTab(next);
    setError(null);
    setNotice(null);
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const fd = new FormData(e.currentTarget);
    const base = `/api/v1/assistants/${assistantId}/sources`;
    let req: Promise<Response>;

    if (tab === "file") {
      const file = fd.get("file");
      if (!(file instanceof File) || file.size === 0)
        return setError("Choose a PDF or TXT file.");
      if (file.size > LIMITS.file.maxBytes) {
        return setError(`That file is too large. The limit is ${MAX_MB} MB.`);
      }
      const upload = new FormData();
      upload.set("file", file);
      req = fetch(`${base}/upload`, { method: "POST", body: upload });
    } else {
      const body =
        tab === "website"
          ? { type: "website", url: String(fd.get("url") ?? "") }
          : {
              type: "faq",
              question: String(fd.get("question") ?? ""),
              answer: String(fd.get("answer") ?? ""),
            };
      req = fetch(base, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
    }

    setBusy(true);
    try {
      const res = await req;
      if (!res.ok) {
        const body = await res
          .clone()
          .json()
          .catch(() => null);
        const details = body?.error?.details as Record<string, string[]> | undefined;
        setError(
          details
            ? (Object.values(details).flat()[0] ?? (await errorMessage(res)))
            : await errorMessage(res),
        );
        return;
      }
      formRef.current?.reset();
      setNotice(
        tab === "website"
          ? "Website added. We're reading it now."
          : tab === "file"
            ? "File uploaded. We're reading it now."
            : "Answer added. We're indexing it now.",
      );
      router.refresh();
    } catch {
      setError("We couldn't reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  const tabId = (t: Tab) => `${baseId}-tab-${t}`;
  const panelId = `${baseId}-panel`;

  return (
    <Card>
      <CardTitle>Add knowledge</CardTitle>
      <CardDescription>
        What your assistant should be able to answer from.
      </CardDescription>

      <div
        role="tablist"
        aria-label="Type of knowledge"
        className="bg-surface-muted mt-5 inline-flex rounded-lg p-1"
      >
        {TABS.map((t) => (
          <button
            key={t.id}
            id={tabId(t.id)}
            role="tab"
            type="button"
            aria-selected={tab === t.id}
            aria-controls={panelId}
            tabIndex={tab === t.id ? 0 : -1}
            onClick={() => switchTab(t.id)}
            onKeyDown={(e) => {
              if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
              const i = TABS.findIndex((x) => x.id === tab);
              const next =
                TABS[(i + (e.key === "ArrowRight" ? 1 : TABS.length - 1)) % TABS.length];
              switchTab(next.id);
              document.getElementById(tabId(next.id))?.focus();
            }}
            className={cn(
              "inline-flex h-9 items-center gap-2 rounded-md px-3 text-sm font-medium transition-colors",
              tab === t.id
                ? "bg-surface text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      <form
        ref={formRef}
        id={panelId}
        role="tabpanel"
        aria-labelledby={tabId(tab)}
        onSubmit={submit}
        className="mt-5 space-y-4"
        noValidate
      >
        {tab === "website" && (
          <Field
            id={`${baseId}-url`}
            label="Page address"
            hint="We read the text on this page. Pages that block crawlers or need a sign-in can't be read."
          >
            <Input
              id={`${baseId}-url`}
              name="url"
              inputMode="url"
              placeholder="https://example.com/faq"
              required
            />
          </Field>
        )}

        {tab === "file" && (
          <Field
            id={`${baseId}-file`}
            label="PDF or TXT file"
            hint={`Up to ${MAX_MB} MB. Scanned documents without text can't be read.`}
          >
            <input
              id={`${baseId}-file`}
              name="file"
              type="file"
              accept=".pdf,.txt,application/pdf,text/plain"
              required
              className="border-border bg-surface file:bg-surface-muted file:text-foreground focus-visible:outline-ring block w-full rounded-[10px] border text-sm file:mr-3 file:h-12 file:cursor-pointer file:border-0 file:px-4 file:text-sm file:font-medium"
            />
          </Field>
        )}

        {tab === "faq" && (
          <>
            <Field id={`${baseId}-q`} label="Question">
              <Input
                id={`${baseId}-q`}
                name="question"
                placeholder="Do you deliver on Sundays?"
                maxLength={LIMITS.faq.maxQuestionChars}
                required
              />
            </Field>
            <Field id={`${baseId}-a`} label="Answer">
              <Textarea
                id={`${baseId}-a`}
                name="answer"
                placeholder="Yes, within 5 miles between 10am and 2pm."
                maxLength={LIMITS.faq.maxAnswerChars}
                required
              />
            </Field>
          </>
        )}

        <div className="flex flex-wrap items-center gap-3" aria-live="polite">
          <Button type="submit" loading={busy}>
            {tab === "website"
              ? "Add website"
              : tab === "file"
                ? "Upload file"
                : "Add answer"}
          </Button>
          {notice && <span className="text-success text-sm">{notice}</span>}
          {error && (
            <span role="alert" className="text-danger text-sm">
              {error}
            </span>
          )}
        </div>
      </form>
    </Card>
  );
}
