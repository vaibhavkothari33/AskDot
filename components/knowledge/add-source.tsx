"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  FileText,
  Globe,
  Loader2,
  MessageSquareText,
  TriangleAlert,
  UploadCloud,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { LIMITS } from "@/lib/limits";
import { MAX_LINKS_PER_ADD, parseUrls } from "@/lib/parse-urls";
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
const FAILED = "Something went wrong. Please try again.";
const OFFLINE = "We couldn't reach the server. Check your connection and try again.";

type Payload =
  | { kind: "website"; url: string }
  | { kind: "faq"; question: string; answer: string }
  | { kind: "file"; file: File };

/** One thing the user added, shown the moment they add it. */
interface Item {
  id: string;
  label: string;
  payload: Payload;
  state: "waiting" | "sending" | "done" | "failed";
  /** Upload progress, 0 to 100 (files only). */
  percent: number;
  error?: string;
}

function errorFrom(status: number, text: string): string {
  if (status === 413) return "That file is too big for the server. Try one under 4 MB.";
  try {
    const body = JSON.parse(text) as {
      error?: { message?: string; details?: Record<string, string[]> };
    };
    const detail = body.error?.details
      ? Object.values(body.error.details).flat()[0]
      : undefined;
    return detail ?? body.error?.message ?? FAILED;
  } catch {
    return FAILED;
  }
}

/** XMLHttpRequest rather than fetch, because it reports how much of a file has been sent. */
function upload(url: string, file: File, onPercent: (n: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onPercent(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(new Error(errorFrom(xhr.status, xhr.responseText)));
    xhr.onerror = () => reject(new Error(OFFLINE));
    const body = new FormData();
    body.set("file", file);
    xhr.send(body);
  });
}

export function AddSource({ assistantId }: { assistantId: string }) {
  const router = useRouter();
  const baseId = useId();
  const [tab, setTab] = useState<Tab>("website");
  const [links, setLinks] = useState("");
  const [items, setItems] = useState<Item[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  // items are sent one after another, so plan limits are checked against a settled count
  const queue = useRef<Promise<void>>(Promise.resolve());
  const faqForm = useRef<HTMLFormElement>(null);

  const found = parseUrls(links);
  const unsent = items.some((i) => i.state === "waiting" || i.state === "sending");

  useEffect(() => {
    if (!unsent) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsent]);

  const patch = (id: string, change: Partial<Item>) =>
    setItems((all) => all.map((i) => (i.id === id ? { ...i, ...change } : i)));
  const remove = (id: string) => setItems((all) => all.filter((i) => i.id !== id));

  async function send(id: string, payload: Payload) {
    const base = `/api/v1/assistants/${assistantId}/sources`;
    patch(id, { state: "sending", error: undefined, percent: 0 });
    try {
      if (payload.kind === "file") {
        await upload(`${base}/upload`, payload.file, (percent) => patch(id, { percent }));
      } else {
        const { kind, ...rest } = payload;
        const res = await fetch(base, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ type: kind, ...rest }),
        }).catch(() => {
          throw new Error(OFFLINE);
        });
        if (!res.ok) throw new Error(errorFrom(res.status, await res.text()));
      }
      patch(id, { state: "done", percent: 100 });
      router.refresh();
      // it now appears under Sources, so this confirmation can go
      setTimeout(() => remove(id), 6000);
    } catch (e) {
      patch(id, { state: "failed", error: e instanceof Error ? e.message : FAILED });
    }
  }

  function enqueue(entries: { label: string; payload: Payload; error?: string }[]) {
    const added: Item[] = entries.map((e) => ({
      id: crypto.randomUUID(),
      label: e.label,
      payload: e.payload,
      state: e.error ? "failed" : "waiting",
      percent: 0,
      error: e.error,
    }));
    setItems((all) => [...all, ...added]);
    for (const item of added) {
      if (item.state === "failed") continue;
      queue.current = queue.current.then(() => send(item.id, item.payload));
    }
  }

  function retry(item: Item) {
    patch(item.id, { state: "waiting", error: undefined });
    queue.current = queue.current.then(() => send(item.id, item.payload));
  }

  function addLinks(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (found.length === 0)
      return setError("Paste at least one address, like example.com/faq.");
    if (found.length > MAX_LINKS_PER_ADD)
      return setError(`Add up to ${MAX_LINKS_PER_ADD} links at a time.`);
    enqueue(found.map((url) => ({ label: url, payload: { kind: "website", url } })));
    setLinks("");
  }

  function addFiles(list: FileList | null) {
    if (!list?.length) return;
    setError(null);
    enqueue(
      Array.from(list, (file) => ({
        label: file.name,
        payload: { kind: "file", file },
        error:
          file.size === 0
            ? "That file is empty."
            : file.size > LIMITS.file.maxBytes
              ? `Too large. The limit is ${MAX_MB} MB.`
              : !/\.(pdf|txt)$/i.test(file.name)
                ? "Only PDF and TXT files can be read."
                : undefined,
      })),
    );
  }

  function addFaq(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    const question = String(fd.get("question") ?? "").trim();
    const answer = String(fd.get("answer") ?? "").trim();
    if (question.length < 3 || answer.length < 3)
      return setError("Write both a question and an answer.");
    enqueue([{ label: question, payload: { kind: "faq", question, answer } }]);
    faqForm.current?.reset();
  }

  function switchTab(next: Tab) {
    setTab(next);
    setError(null);
  }

  const tabId = (t: Tab) => `${baseId}-tab-${t}`;
  const panelId = `${baseId}-panel`;
  const problem = error && (
    <p role="alert" className="text-danger text-sm">
      {error}
    </p>
  );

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

      <div id={panelId} role="tabpanel" aria-labelledby={tabId(tab)} className="mt-5">
        {tab === "website" && (
          <form onSubmit={addLinks} className="space-y-4" noValidate>
            <Field
              id={`${baseId}-url`}
              label="Page addresses"
              hint="One per line, or paste a whole list. Each link reads that one page."
            >
              <Textarea
                id={`${baseId}-url`}
                value={links}
                onChange={(e) => setLinks(e.target.value)}
                placeholder={"https://example.com/\nhttps://example.com/faq"}
                className="min-h-28"
                spellCheck={false}
              />
            </Field>
            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit">
                {found.length > 1 ? `Add ${found.length} pages` : "Add website"}
              </Button>
              {problem}
            </div>
          </form>
        )}

        {tab === "file" && (
          <div className="space-y-3">
            <label
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                addFiles(e.dataTransfer.files);
              }}
              className={cn(
                "has-[:focus-visible]:outline-ring flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors has-[:focus-visible]:outline-2",
                dragging
                  ? "border-primary bg-primary/5"
                  : "border-border hover:bg-surface-muted",
              )}
            >
              <UploadCloud className="text-muted-foreground size-7" aria-hidden />
              <span className="text-sm font-medium">
                Drop files here, or click to choose
              </span>
              <span className="text-muted-foreground text-xs">
                PDF or TXT, up to {MAX_MB} MB each. Upload starts straight away.
              </span>
              <input
                type="file"
                multiple
                accept=".pdf,.txt,application/pdf,text/plain"
                className="sr-only"
                onChange={(e) => {
                  addFiles(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
            {problem}
          </div>
        )}

        {tab === "faq" && (
          <form ref={faqForm} onSubmit={addFaq} className="space-y-4" noValidate>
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
            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit">Add answer</Button>
              {problem}
            </div>
          </form>
        )}
      </div>

      {items.length > 0 && (
        <ul
          aria-label="Just added"
          aria-live="polite"
          className="border-border divide-border mt-5 divide-y rounded-xl border"
        >
          {items.map((item) => (
            <li key={item.id} className="px-3 py-2.5">
              <div className="flex items-center gap-3">
                {item.state === "done" ? (
                  <Check className="text-success size-4 shrink-0" aria-hidden />
                ) : item.state === "failed" ? (
                  <TriangleAlert className="text-danger size-4 shrink-0" aria-hidden />
                ) : (
                  <Loader2
                    className="text-primary size-4 shrink-0 animate-spin"
                    aria-hidden
                  />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{item.label}</p>
                  <p
                    className={cn(
                      "text-xs",
                      item.state === "failed" ? "text-danger" : "text-muted-foreground",
                    )}
                  >
                    {item.state === "waiting" && "Got it. Next in line."}
                    {item.state === "sending" &&
                      (item.payload.kind === "file"
                        ? `Got your file. Uploading ${item.percent}%`
                        : "Got it. Saving…")}
                    {item.state === "done" &&
                      "Saved. We're reading it in the background."}
                    {item.state === "failed" && item.error}
                  </p>
                </div>
                {item.state === "failed" && (
                  <>
                    <Button variant="outline" size="sm" onClick={() => retry(item)}>
                      Retry
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => remove(item.id)}
                      aria-label={`Dismiss ${item.label}`}
                    >
                      <X className="size-4" aria-hidden />
                    </Button>
                  </>
                )}
              </div>
              {item.payload.kind === "file" && item.state === "sending" && (
                <div className="bg-border mt-2 h-1 overflow-hidden rounded-full">
                  <div
                    className="bg-primary h-full transition-[width]"
                    style={{ width: `${item.percent}%` }}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
