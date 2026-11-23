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
    <div
      ref={container}
      aria-label="Live preview of your widget"
      className="bg-dots border-border bg-surface-muted relative h-[620px] overflow-hidden rounded-[14px] border"
    />
  );
}
