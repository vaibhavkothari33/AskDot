"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { installSnippet, widgetBaseUrl } from "@/lib/widget-snippet";

const BASE = widgetBaseUrl({
  widgetUrl: process.env.NEXT_PUBLIC_WIDGET_URL,
  appUrl: process.env.NEXT_PUBLIC_APP_URL,
});
/** The bot ID is a made-up example: owners copy theirs from the Install tab. */
const SNIPPET = installSnippet("YOUR_BOT_ID", BASE);

/** The install snippet in a small code window, with a copy button. Colours are fixed (it is a dark window in both themes). */
export function SnippetWindow() {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(SNIPPET);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard unavailable: the code stays selectable
    }
  }

  return (
    <div className="overflow-hidden rounded-xl border border-black/10 bg-[#141414] text-[#ecebe6] shadow-sm">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2.5">
        <div className="flex items-center gap-3">
          <span className="flex gap-1.5" aria-hidden>
            <i className="size-2.5 rounded-full bg-white/20" />
            <i className="size-2.5 rounded-full bg-white/20" />
            <i className="size-2.5 rounded-full bg-white/20" />
          </span>
          <span className="text-xs text-white/50">index.html</span>
        </div>
        <button
          type="button"
          onClick={copy}
          className="flex h-9 items-center gap-1.5 rounded-md border border-white/15 px-2.5 text-xs font-medium text-white/80 transition-colors hover:bg-white/10"
        >
          {copied ? (
            <Check className="size-3.5 text-[#7ddbae]" aria-hidden />
          ) : (
            <Copy className="size-3.5" aria-hidden />
          )}
          <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
        </button>
      </div>
      <pre
        tabIndex={0}
        className="overflow-x-auto p-5 font-mono text-[13px] leading-[1.75] outline-offset-[-2px]"
      >
        <code>
          <span className="text-[#7aa8ff]">&lt;script</span>
          {"\n  "}
          <span className="text-[#e9c9a8]">src</span>=
          <span className="text-[#8fd1a4]">&quot;{BASE}/widget.js&quot;</span>
          {"\n  "}
          <span className="text-[#e9c9a8]">data-bot-id</span>=
          <span className="text-[#8fd1a4]">&quot;YOUR_BOT_ID&quot;</span>
          {"\n  "}
          <span className="text-[#e9c9a8]">async</span>
          {"\n"}
          <span className="text-[#7aa8ff]">&gt;&lt;/script&gt;</span>
        </code>
      </pre>
    </div>
  );
}
