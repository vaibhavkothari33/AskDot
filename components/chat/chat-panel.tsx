"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowUp, RotateCcw, Square } from "lucide-react";
import { ChatMessage, type UiMessage } from "@/components/chat/chat-message";
import { Button } from "@/components/ui/button";
import type { ChatEvent } from "@/lib/chat-events";
import { LIMITS } from "@/lib/limits";
import { createSseParser } from "@/lib/sse";

interface Props {
  assistantId: string;
  /** Example questions (taken from the assistant's written answers). */
  suggestions: string[];
  knowledgeHref: string;
}

const MAX = LIMITS.chat.maxQuestionChars;

async function apiError(res: Response): Promise<string> {
  const body = await res.json().catch(() => null);
  return body?.error?.message ?? "Something went wrong. Please try again.";
}

export function ChatPanel({ assistantId, suggestions, knowledgeHref }: Props) {
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const conversationId = useRef<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // keep the newest message in view
  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  // grow the composer with its content (up to ~5 lines)
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [input]);

  // stop any in-flight answer if the panel goes away
  useEffect(() => () => abort.current?.abort(), []);

  const patchLast = useCallback((patch: (m: UiMessage) => UiMessage) => {
    setMessages((prev) => {
      const next = [...prev];
      const i = next.length - 1;
      if (i >= 0 && next[i].role === "assistant") next[i] = patch(next[i]);
      return next;
    });
  }, []);

  const send = useCallback(
    async (raw: string) => {
      const text = raw.trim();
      if (!text || streaming) return;

      setInput("");
      setStreaming(true);
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "user",
          text,
          sources: [],
          usedFallback: false,
          status: "done",
        },
        {
          id: crypto.randomUUID(),
          role: "assistant",
          text: "",
          sources: [],
          usedFallback: false,
          status: "streaming",
        },
      ]);

      const ctrl = new AbortController();
      abort.current = ctrl;
      const fail = (error: string) =>
        patchLast((m) => ({ ...m, status: "error", error, retryText: text }));

      try {
        const res = await fetch(`/api/v1/assistants/${assistantId}/chat`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            message: text,
            clientMessageId: crypto.randomUUID(),
            ...(conversationId.current ? { conversationId: conversationId.current } : {}),
          }),
          signal: ctrl.signal,
        });
        if (!res.ok || !res.body) {
          fail(await apiError(res));
          return;
        }

        const parser = createSseParser<ChatEvent>();
        const decoder = new TextDecoder();
        const reader = res.body.getReader();
        let finished = false;

        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          for (const event of parser.push(decoder.decode(value, { stream: true }))) {
            if (event.type === "meta") {
              conversationId.current = event.conversationId;
            } else if (event.type === "delta") {
              patchLast((m) => ({ ...m, text: m.text + event.text }));
            } else if (event.type === "done") {
              finished = true;
              patchLast((m) => ({
                ...m,
                status: "done",
                usedFallback: event.usedFallback,
                sources: event.sources,
              }));
            } else if (event.type === "error") {
              finished = true;
              fail(event.message);
            }
          }
        }
        if (!finished) fail("The connection was interrupted. Please try again.");
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") {
          // the customer pressed Stop: keep what was written
          patchLast((m) => ({ ...m, status: "done" }));
        } else {
          fail("We couldn't reach the server. Check your connection and try again.");
        }
      } finally {
        setStreaming(false);
        abort.current = null;
        inputRef.current?.focus();
      }
    },
    [assistantId, patchLast, streaming],
  );

  function newConversation() {
    abort.current?.abort();
    conversationId.current = null;
    setMessages([]);
    setInput("");
    inputRef.current?.focus();
  }

  const empty = messages.length === 0;

  return (
    <section
      aria-label="Chat preview"
      className="border-border bg-surface flex h-[min(70vh,640px)] min-h-[420px] flex-col overflow-hidden rounded-[14px] border"
    >
      <header className="border-border flex items-center justify-between border-b px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold">Preview</h2>
          <p className="text-muted-foreground text-xs">
            This is how customers will see your assistant.
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={newConversation}
          disabled={empty && !streaming}
        >
          <RotateCcw className="size-3.5" aria-hidden />
          New conversation
        </Button>
      </header>

      <div
        ref={logRef}
        role="log"
        aria-label="Conversation"
        aria-live="polite"
        aria-busy={streaming}
        className="flex-1 space-y-4 overflow-y-auto px-4 py-5"
      >
        {empty ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <p className="text-base font-semibold">Ask your assistant anything</p>
            <p className="text-muted-foreground mt-1 max-w-sm text-sm">
              It answers only from the knowledge you added, and shows where each answer
              came from.
            </p>
            {suggestions.length > 0 && (
              <ul className="mt-5 flex max-w-md flex-wrap justify-center gap-2">
                {suggestions.map((s) => (
                  <li key={s}>
                    <button
                      type="button"
                      onClick={() => send(s)}
                      className="border-border hover:bg-surface-muted rounded-full border px-3.5 py-1.5 text-sm transition-colors"
                    >
                      {s}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          messages.map((m) => (
            <ChatMessage
              key={m.id}
              message={m}
              onRetry={send}
              knowledgeHref={knowledgeHref}
            />
          ))
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
        className="border-border border-t p-3"
      >
        <div className="border-border focus-within:outline-ring bg-surface flex items-end gap-2 rounded-xl border p-2 focus-within:outline-2">
          <label htmlFor="chat-input" className="sr-only">
            Your question
          </label>
          <textarea
            id="chat-input"
            ref={inputRef}
            value={input}
            rows={1}
            maxLength={MAX}
            placeholder="Type a question…"
            disabled={false}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              // Enter sends; Shift+Enter adds a new line
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void send(input);
              }
            }}
            className="placeholder:text-muted-foreground max-h-36 min-h-9 flex-1 resize-none bg-transparent px-2 py-1.5 text-base focus-visible:outline-none! sm:text-sm"
          />
          {streaming ? (
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-9 shrink-0 rounded-lg"
              onClick={() => abort.current?.abort()}
              aria-label="Stop generating"
            >
              <Square className="size-3.5 fill-current" aria-hidden />
            </Button>
          ) : (
            <Button
              type="submit"
              size="icon"
              className="size-9 shrink-0 rounded-lg"
              disabled={input.trim().length === 0}
              aria-label="Send message"
            >
              <ArrowUp className="size-4" aria-hidden />
            </Button>
          )}
        </div>
        <p className="text-muted-foreground mt-1.5 flex justify-between px-1 text-xs">
          <span>Enter to send, Shift+Enter for a new line</span>
          {input.length > MAX * 0.85 && (
            <span className="tabular-nums" aria-live="polite">
              {input.length}/{MAX}
            </span>
          )}
        </p>
      </form>
    </section>
  );
}
