"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { CopyButton } from "@/components/assistant/copy-button";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface Props {
  assistantId: string;
  snippet: string;
  published: boolean;
  domains: { id: string; domain: string }[];
  usage: { today: number; dailyCap: number };
  maxDomains: number;
}

function Step({ done, children }: { done: boolean; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <span
        aria-hidden
        className={cn(
          "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border",
          done
            ? "border-success bg-success text-white"
            : "border-border text-transparent",
        )}
      >
        <Check className="size-3" />
      </span>
      <span className="text-sm">{children}</span>
    </li>
  );
}

async function apiMessage(res: Response) {
  const body = await res.json().catch(() => null);
  return body?.error?.message ?? "Something went wrong. Please try again.";
}

export function InstallPanel({
  assistantId,
  snippet,
  published,
  domains,
  usage,
  maxDomains,
}: Props) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const ready = published && domains.length > 0;
  const pct = Math.min(100, Math.round((usage.today / usage.dailyCap) * 100));

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/assistants/${assistantId}/domains`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ domain: value }),
      });
      if (!res.ok) return setError(await apiMessage(res));
      setValue("");
      router.refresh();
    } catch {
      setError("We couldn't reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setRemoving(id);
    setError(null);
    try {
      const res = await fetch(`/api/v1/assistants/${assistantId}/domains/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) return setError(await apiMessage(res));
      router.refresh();
    } finally {
      setRemoving(null);
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardTitle>{ready ? "Ready to install" : "Before you install"}</CardTitle>
        <ul className="mt-4 space-y-3">
          <Step done={published}>
            {published ? (
              "The assistant is published."
            ) : (
              <>
                Publish the assistant.{" "}
                <Link
                  href={`/dashboard/assistants/${assistantId}`}
                  className="font-medium underline underline-offset-2"
                >
                  Go to settings
                </Link>
              </>
            )}
          </Step>
          <Step done={domains.length > 0}>
            {domains.length > 0
              ? "A website is allowed."
              : "Add the website where the chat will appear."}
          </Step>
        </ul>
      </Card>

      <Card>
        <CardTitle>Allowed websites</CardTitle>
        <CardDescription>
          The chat only works on these websites. Subdomains are included, so example.com
          also covers www.example.com and shop.example.com.
        </CardDescription>

        {domains.length > 0 && (
          <ul className="border-border divide-border mt-4 divide-y rounded-[10px] border">
            {domains.map((d) => (
              <li
                key={d.id}
                className="flex items-center justify-between gap-3 px-4 py-2.5"
              >
                <span className="font-mono text-sm break-all">{d.domain}</span>
                <Button
                  variant="ghost"
                  size="sm"
                  loading={removing === d.id}
                  onClick={() => remove(d.id)}
                  aria-label={`Remove ${d.domain}`}
                >
                  <X className="size-3.5" aria-hidden />
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        )}

        <form onSubmit={add} className="mt-4 flex flex-wrap items-start gap-3" noValidate>
          <div className="min-w-0 flex-1 basis-60">
            <label htmlFor="domain" className="sr-only">
              Website address
            </label>
            <Input
              id="domain"
              value={value}
              placeholder="example.com"
              inputMode="url"
              disabled={domains.length >= maxDomains}
              onChange={(e) => setValue(e.target.value)}
              invalid={!!error}
              aria-describedby={error ? "domain-error" : undefined}
            />
            {error && (
              <p id="domain-error" role="alert" className="text-danger mt-1.5 text-xs">
                {error}
              </p>
            )}
          </div>
          <Button
            type="submit"
            loading={busy}
            disabled={!value.trim() || domains.length >= maxDomains}
          >
            Add website
          </Button>
        </form>
        <p className="text-muted-foreground mt-3 text-xs">
          Building locally? Pages on localhost work automatically while you run the app in
          development.
        </p>
      </Card>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle>Your install snippet</CardTitle>
            <CardDescription>
              Paste it just before the closing &lt;/body&gt; tag of your website.
            </CardDescription>
          </div>
          <CopyButton value={snippet} label="Copy snippet" />
        </div>
        <pre
          tabIndex={0}
          className="border-border bg-surface-muted mt-4 overflow-x-auto rounded-xl border p-4 font-mono text-[13px] leading-relaxed"
        >
          <code>{snippet}</code>
        </pre>
        <p className="text-muted-foreground mt-3 text-xs">
          Works on any website. No framework is needed, and the chat never touches your
          page&apos;s styles.{" "}
          <Link href="/docs" target="_blank" className="underline">
            Step-by-step guides for Next.js, React and more
          </Link>
          .
        </p>
      </Card>

      <Card>
        <CardTitle>Messages today</CardTitle>
        <CardDescription>
          Visitors can send up to {usage.dailyCap} messages a day in total. After that,
          the chat shows your fallback message until tomorrow (UTC).
        </CardDescription>
        <div className="mt-4 flex items-center gap-4">
          <div
            className="bg-border h-2 flex-1 overflow-hidden rounded-full"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={usage.dailyCap}
            aria-valuenow={Math.min(usage.today, usage.dailyCap)}
            aria-label="Messages used today"
          >
            <div
              className={cn(
                "h-full rounded-full",
                pct >= 90 ? "bg-danger" : "bg-primary",
              )}
              style={{ width: `${pct}%` }}
            />
          </div>
          <span className="text-sm tabular-nums">
            {Math.min(usage.today, usage.dailyCap)} / {usage.dailyCap}
          </span>
        </div>
      </Card>
    </div>
  );
}
