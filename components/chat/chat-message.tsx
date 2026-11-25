"use client";

import Link from "next/link";
import { AlertCircle, Building2, FileText, Globe, MessageSquareText } from "lucide-react";
import type { ChatSource } from "@/lib/chat-events";
import { Dot } from "@/components/brand/dot";
import { cn } from "@/lib/utils";

export interface UiMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  sources: ChatSource[];
  usedFallback: boolean;
  status: "streaming" | "done" | "error";
  error?: string;
  /** The question to resend if the customer presses Retry. */
  retryText?: string;
}

const KIND_ICON = {
  website: <Globe className="size-3.5" aria-hidden />,
  file: <FileText className="size-3.5" aria-hidden />,
  faq: <MessageSquareText className="size-3.5" aria-hidden />,
  profile: <Building2 className="size-3.5" aria-hidden />,
} as const;

/** Only ever link to http(s) pages; anything else is shown as plain text. */
function safeHref(url: string | null): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

const TRAILING_PUNCTUATION = /[.,;:!?)\]'"]+$/;

const bareHost = (hostname: string) => hostname.replace(/^www\./, "").toLowerCase();

/** Hosts of the answer's own sources: the only addresses that may become clickable. */
function sourceHosts(sources: ChatSource[]): string[] {
  const hosts: string[] = [];
  for (const s of sources) {
    const href = safeHref(s.url);
    if (href) hosts.push(bareHost(new URL(href).hostname));
  }
  return hosts;
}

/**
 * Turns [1] markers into small numbered badges and http(s) addresses into links.
 * An address is only clickable when its domain matches one of the answer's sources, so a
 * poisoned page cannot get the assistant to put an arbitrary link in front of customers.
 * Everything else is rendered as plain text (never HTML).
 */
function AnswerText({ text, sources }: { text: string; sources: ChatSource[] }) {
  const parts = text.split(/(\[\d{1,2}\]|https?:\/\/[^\s<>"']+)/g);
  const allowed = sourceHosts(sources);
  return (
    <p className="text-sm leading-relaxed break-words whitespace-pre-wrap">
      {parts.map((part, i) => {
        if (/^https?:\/\//.test(part)) {
          // keep sentence punctuation (e.g. a final full stop) outside the link
          const trailing = TRAILING_PUNCTUATION.exec(part)?.[0] ?? "";
          const address = trailing ? part.slice(0, -trailing.length) : part;
          const href = safeHref(address);
          const host = href ? bareHost(new URL(href).hostname) : "";
          const trusted = allowed.some((a) => host === a || host.endsWith(`.${a}`));
          if (!href || !trusted) return part;
          return (
            <span key={i}>
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary break-all underline underline-offset-2"
              >
                {address}
              </a>
              {trailing}
            </span>
          );
        }
        const m = /^\[(\d{1,2})\]$/.exec(part);
        if (!m) return part;
        const n = Number(m[1]);
        const src = sources.find((s) => s.n === n);
        return (
          <sup
            key={i}
            title={src?.title}
            className="bg-surface-muted text-muted-foreground mx-0.5 rounded px-1 text-[10px] font-medium"
          >
            {n}
          </sup>
        );
      })}
    </p>
  );
}

export function ChatMessage({
  message,
  onRetry,
  knowledgeHref,
}: {
  message: UiMessage;
  onRetry?: (text: string) => void;
  knowledgeHref: string;
}) {
  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <p className="bg-surface-muted max-w-[85%] rounded-2xl rounded-br-md px-4 py-2.5 text-sm break-words whitespace-pre-wrap">
          {message.text}
        </p>
      </div>
    );
  }

  const streaming = message.status === "streaming";
  return (
    <div className="flex max-w-[92%] flex-col items-start gap-2">
      {(message.text || streaming) && (
        <div
          className={cn(
            "border-border bg-surface rounded-2xl rounded-bl-md border px-4 py-2.5",
            message.status === "error" && message.text === "" && "hidden",
          )}
        >
          {message.text ? (
            <AnswerText text={message.text} sources={message.sources} />
          ) : (
            <span
              className="text-muted-foreground flex items-center gap-1.5 text-sm"
              role="status"
            >
              <Dot pose="thinking" className="mr-1 w-7" />
              <span className="bg-muted-foreground size-1.5 animate-pulse rounded-full" />
              <span className="bg-muted-foreground size-1.5 animate-pulse rounded-full [animation-delay:150ms]" />
              <span className="bg-muted-foreground size-1.5 animate-pulse rounded-full [animation-delay:300ms]" />
              <span className="sr-only">The assistant is thinking</span>
            </span>
          )}
        </div>
      )}

      {message.status === "done" && message.usedFallback && (
        <p className="text-muted-foreground flex items-center gap-2 px-1 text-xs">
          <Dot pose="puzzled" className="w-7 shrink-0" />
          <span>
            Nothing in your knowledge matched this question.{" "}
            <Link href={knowledgeHref} className="underline underline-offset-2">
              Add knowledge
            </Link>
          </span>
        </p>
      )}

      {message.status === "done" && message.sources.length > 0 && (
        <ul aria-label="Sources" className="flex flex-wrap gap-1.5 px-1">
          {message.sources.map((s) => {
            const href = safeHref(s.url);
            const chip = (
              <>
                <span className="text-muted-foreground tabular-nums">{s.n}</span>
                {KIND_ICON[s.kind]}
                <span className="max-w-[16rem] truncate">{s.title}</span>
              </>
            );
            const base =
              "border-border bg-surface inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs";
            return (
              <li key={s.n}>
                {href ? (
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn(base, "hover:bg-surface-muted transition-colors")}
                  >
                    {chip}
                  </a>
                ) : (
                  <span className={base}>{chip}</span>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {message.status === "error" && (
        <div role="alert" className="text-danger flex items-start gap-2 px-1 text-sm">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            {message.error ?? "Something went wrong."}{" "}
            {message.retryText && onRetry && (
              <button
                type="button"
                onClick={() => onRetry(message.retryText!)}
                className="underline underline-offset-2"
              >
                Try again
              </button>
            )}
          </span>
        </div>
      )}
    </div>
  );
}
