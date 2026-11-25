"use client";

import Image from "next/image";
import { useId, useState } from "react";
import { Check, Copy } from "lucide-react";
import {
  agentMarkdown,
  frameworks,
  safeBotId,
  BOT_ID_PLACEHOLDER,
} from "@/lib/install-guide";
import { cn } from "@/lib/utils";

function useCopy() {
  const [copied, setCopied] = useState<string | null>(null);
  async function copy(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      // clipboard unavailable: the text on screen stays selectable
    }
  }
  return { copied, copy };
}

/** Bot ID field, "copy for agent", framework tabs and code blocks. */
export function InstallGuide({ base }: { base: string }) {
  const uid = useId();
  const [input, setInput] = useState("");
  const bot = safeBotId(input);
  const list = frameworks(base, bot);
  const [active, setActive] = useState(list[0]!.id);
  const { copied, copy } = useCopy();
  const invalid = input.trim() !== "" && bot === BOT_ID_PLACEHOLDER;

  function onTabKey(e: React.KeyboardEvent, index: number) {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = list[(index + step + list.length) % list.length]!;
    setActive(next.id);
    document.getElementById(`${uid}-tab-${next.id}`)?.focus();
  }

  return (
    <div>
      <div className="rounded-[28px] bg-[color-mix(in_srgb,var(--foreground)_5%,var(--background))] p-5 sm:p-8">
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="min-w-0 flex-1">
            <label htmlFor={`${uid}-bot`} className="text-sm font-medium">
              Your bot ID (optional)
            </label>
            <input
              id={`${uid}-bot`}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="bot_…"
              autoComplete="off"
              spellCheck={false}
              aria-invalid={invalid}
              aria-describedby={`${uid}-hint`}
              className="border-border bg-surface mt-2 h-11 w-full max-w-md rounded-[10px] border px-3 font-mono text-sm"
            />
            <p
              id={`${uid}-hint`}
              className={cn(
                "mt-2 text-xs",
                invalid ? "text-danger" : "text-muted-foreground",
              )}
            >
              {invalid
                ? "That doesn't look like a bot ID. Copy it from the Install tab."
                : "Paste it and every snippet below fills it in. It stays in your browser."}
            </p>
          </div>
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => copy("agent", agentMarkdown(base, bot))}
              className="bg-foreground text-background inline-flex h-11 items-center gap-2 rounded-full px-5 text-sm font-medium"
            >
              {copied === "agent" ? (
                <Check className="size-4" aria-hidden />
              ) : (
                <span className="flex -space-x-1.5" aria-hidden>
                  {["claude", "codex"].map((name) => (
                    <span
                      key={name}
                      className="flex size-7 items-center justify-center rounded-full border border-black/10 bg-white"
                    >
                      <Image src={`/logos/${name}.svg`} alt="" width={18} height={18} />
                    </span>
                  ))}
                </span>
              )}
              <span aria-live="polite">
                {copied === "agent" ? "Copied" : "Copy for agent"}
              </span>
            </button>
            <p className="text-muted-foreground mt-2 text-xs">
              For Claude Code, Codex or any coding agent. Or point it at{" "}
              <a href="/docs/install.md" className="underline">
                install.md
              </a>
              .
            </p>
          </div>
        </div>
      </div>

      <div role="tablist" aria-label="Framework" className="mt-8 flex flex-wrap gap-2">
        {list.map((f, i) => (
          <button
            key={f.id}
            id={`${uid}-tab-${f.id}`}
            type="button"
            role="tab"
            aria-selected={active === f.id}
            aria-controls={`${uid}-panel-${f.id}`}
            tabIndex={active === f.id ? 0 : -1}
            onClick={() => setActive(f.id)}
            onKeyDown={(e) => onTabKey(e, i)}
            className={cn(
              "h-10 rounded-full border px-4 text-sm font-medium transition-colors",
              active === f.id
                ? "bg-foreground text-background border-transparent"
                : "border-border bg-surface hover:bg-surface-muted",
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* every panel is in the page, so search engines and "find in page" see all of them */}
      {list.map((f) => (
        <div
          key={f.id}
          id={`${uid}-panel-${f.id}`}
          role="tabpanel"
          aria-labelledby={`${uid}-tab-${f.id}`}
          hidden={active !== f.id}
          className="mt-6"
        >
          <p className="text-foreground/70 max-w-2xl text-base">{f.intro}</p>
          {f.blocks.map((b) => {
            const key = `${f.id}:${b.file}`;
            return (
              <div
                key={key}
                className="mt-4 overflow-hidden rounded-xl border border-black/10 bg-[#141414] text-[#ecebe6]"
              >
                <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2">
                  <span className="min-w-0 truncate text-xs text-white/60">{b.file}</span>
                  <button
                    type="button"
                    onClick={() => copy(key, b.code)}
                    className="flex h-9 shrink-0 items-center gap-1.5 rounded-md border border-white/15 px-3 text-xs font-medium text-white/80 hover:bg-white/10"
                  >
                    {copied === key ? (
                      <Check className="size-3.5 text-[#7ddbae]" aria-hidden />
                    ) : (
                      <Copy className="size-3.5" aria-hidden />
                    )}
                    <span aria-live="polite">{copied === key ? "Copied" : "Copy"}</span>
                  </button>
                </div>
                <pre
                  tabIndex={0}
                  className="overflow-x-auto p-4 font-mono text-[13px] leading-[1.7] sm:p-5"
                >
                  <code>{b.code}</code>
                </pre>
              </div>
            );
          })}
          {f.notes.length > 0 && (
            <ul className="text-muted-foreground mt-4 list-disc space-y-1 pl-5 text-sm">
              {f.notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </div>
  );
}
