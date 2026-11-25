"use client";

import { useEffect, useRef } from "react";
import type { ChatEvent } from "@/lib/chat-events";
import type { PublicWidgetConfig } from "@/lib/widget-types";
import type { WidgetApi } from "@/widget/src/api";
import { mountWidget } from "@/widget/src/ui";

/** No network: a canned, streamed reply so owners can see how answers look. */
const previewApi: WidgetApi = {
  async startConversation() {
    return "preview";
  },
  async send(_conversationId, _message, onEvent) {
    const words =
      "This is a preview. Your real assistant answers from your knowledge here.".split(
        " ",
      );
    onEvent({ type: "meta", conversationId: "preview" } as ChatEvent);
    for (const w of words) {
      onEvent({ type: "delta", text: `${w} ` });
      await new Promise((r) => setTimeout(r, 35));
    }
    onEvent({ type: "done", messageId: "preview", usedFallback: false, sources: [] });
  },
};

/**
 * Runs the REAL widget code inside the dashboard, so what owners see is exactly what visitors get.
 * Re-mounts whenever the settings change.
 */
export function WidgetPreview({ config }: { config: PublicWidgetConfig }) {
  const container = useRef<HTMLDivElement>(null);
  const key = JSON.stringify(config);

  useEffect(() => {
    const el = container.current;
    if (!el) return;
    const host = document.createElement("div");
    el.append(host);
    const handle = mountWidget({
      host,
      config: JSON.parse(key) as PublicWidgetConfig,
      api: previewApi,
      shadowMode: "open",
      inline: true,
      startOpen: true,
    });
    return () => handle.destroy();
  }, [key]);

  return (
    <div className="border-border bg-surface overflow-hidden rounded-[18px] border">
      <div className="border-border bg-surface-muted flex items-center gap-1.5 border-b px-4 py-3">
        <span className="size-2.5 rounded-full bg-[#ff5f57]" aria-hidden />
        <span className="size-2.5 rounded-full bg-[#febc2e]" aria-hidden />
        <span className="size-2.5 rounded-full bg-[#28c840]" aria-hidden />
        <span className="border-border bg-surface text-muted-foreground mx-auto rounded-full border px-3 py-0.5 text-xs">
          your-website.com
        </span>
      </div>
      <div className="relative h-[clamp(30rem,calc(100svh-10rem),40rem)]">
        {/* stand-in page content, tinted with the chosen colour */}
        <div className="bg-dots h-full space-y-5 p-5" aria-hidden>
          <div className="flex items-center justify-between">
            <span className="bg-foreground/80 h-4 w-20 rounded-full" />
            <span className="flex gap-2">
              <span className="bg-border h-2.5 w-10 rounded-full" />
              <span className="bg-border h-2.5 w-10 rounded-full" />
              <span className="bg-border h-2.5 w-10 rounded-full" />
            </span>
          </div>
          <div className="space-y-2.5 pt-4">
            <div className="bg-foreground/15 h-6 w-3/4 rounded-lg" />
            <div className="bg-foreground/15 h-6 w-1/2 rounded-lg" />
            <div className="bg-border h-2.5 w-2/3 rounded-full" />
            <div
              className="mt-4 h-8 w-28 rounded-full"
              style={{ background: config.accentColor, opacity: 0.9 }}
            />
          </div>
          <div className="grid grid-cols-3 gap-3 pt-4">
            <div className="bg-surface-muted h-24 rounded-xl" />
            <div className="bg-surface-muted h-24 rounded-xl" />
            <div className="bg-surface-muted h-24 rounded-xl" />
          </div>
        </div>
        <div
          ref={container}
          aria-label="Live preview of your widget"
          className="absolute inset-0"
        />
      </div>
    </div>
  );
}
