"use client";

import { useEffect, useRef, useState } from "react";
import { RotateCw } from "lucide-react";
import { Dot } from "@/components/brand/dot";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/**
 * A short looping demo: a visitor asks, the assistant thinks and answers with its source, then
 * gets a question it cannot answer and says so. The knowledge list beside it follows along.
 * The business is fictional. The server renders a finished conversation, which is also what
 * people with reduced motion (or without JavaScript) see.
 */

const TURNS = [
  {
    q: "Can I order a gluten-free birthday cake?",
    a: "Yes. Gluten-free cakes need three days’ notice. You can order online or call the shop.",
    source: "Cakes and orders",
  },
  {
    q: "Do you cater for weddings abroad?",
    a: "I couldn’t find that. Please call us on 020 7946 0000 and we’ll help.",
    source: null,
  },
];

// seconds
const TYPE = 1.6;
const THINK = 1.1;
const ANSWER = 1.8;
const HOLD = 2.8;
const TURN = TYPE + THINK + ANSWER + HOLD;
const LOOP = TURN * TURNS.length;
/** Where the first turn is complete: used before the animation starts. */
const FINISHED = TYPE + THINK + ANSWER + 0.5;

const part = (t: number, from: number, length: number) =>
  Math.min(1, Math.max(0, (t - from) / length));

export function WidgetPreview() {
  const ref = useRef<HTMLDivElement>(null);
  const [time, setTime] = useState(FINISHED);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    let clock = 0;
    const stop = () => {
      clearInterval(timer);
      timer = undefined;
    };
    // run only while on screen
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return stop();
        timer ??= setInterval(() => {
          clock = (clock + 0.05) % LOOP;
          setTime(clock);
        }, 50);
      },
      { threshold: 0.3 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      stop();
    };
  }, []);

  const index = Math.floor(time / TURN) % TURNS.length;
  const turn = TURNS[index]!;
  const t = time % TURN;

  const typed = turn.q.slice(0, Math.round(turn.q.length * part(t, 0, TYPE)));
  const sent = t >= TYPE;
  const thinking = sent && t < TYPE + THINK;
  const words = turn.a.split(" ");
  const shown = Math.round(words.length * part(t, TYPE + THINK, ANSWER));
  const done = t >= TYPE + THINK + ANSWER;

  // the second document finishes processing during the first conversation
  const progress = index === 0 ? part(time, 0, TURN * 0.8) : 1;
  const rows = [
    { name: "larkspur-bakery.example", meta: "24 pages", status: "Completed" },
    {
      name: "wedding-menu.pdf",
      meta: progress < 1 ? "Reading document" : "6 pages",
      status: progress < 1 ? "Processing" : "Completed",
    },
    { name: "Cakes and orders", meta: "Written FAQ", status: "Completed" },
    { name: "old-prices.pdf", meta: "Could not read file", status: "Failed" },
  ];
  const tones = {
    Completed: "success",
    Processing: "primary",
    Failed: "danger",
  } as const;

  return (
    <div ref={ref} className="grid grid-cols-1 gap-4 lg:grid-cols-[1.35fr_1fr]">
      {/* Customer's website with the widget open */}
      <figure
        className="border-border bg-surface overflow-hidden rounded-[18px] border"
        aria-label="Example of the chat widget on a business website"
      >
        <div className="border-border bg-surface-muted flex items-center gap-2 border-b px-4 py-2.5">
          <span className="flex gap-1.5" aria-hidden>
            <i className="size-2.5 rounded-full bg-[#ff5f57]" />
            <i className="size-2.5 rounded-full bg-[#febc2e]" />
            <i className="size-2.5 rounded-full bg-[#28c840]" />
          </span>
          <span className="text-muted-foreground bg-surface border-border mx-auto rounded-full border px-4 py-0.5 text-xs">
            larkspur-bakery.example
          </span>
        </div>

        <div className="relative flex min-h-[27rem] justify-end p-3 sm:p-5">
          {/* the bakery's own page, behind the chat */}
          <div
            aria-hidden
            className="absolute top-8 left-6 hidden max-w-[11rem] sm:block"
          >
            <p className="text-muted-foreground text-xs font-semibold tracking-widest uppercase">
              Larkspur Bakery
            </p>
            <p className="mt-3 text-2xl leading-tight font-semibold tracking-tight">
              Fresh bread, made slowly.
            </p>
            <p className="text-muted-foreground mt-2 text-xs">
              Open Tuesday to Saturday.
            </p>
            <span className="bg-foreground text-background mt-4 inline-block rounded-full px-3 py-1.5 text-xs">
              Order a cake
            </span>
          </div>

          <div className="border-border bg-surface relative flex w-full flex-col self-end overflow-hidden rounded-2xl border shadow-[0_18px_40px_rgba(23,23,23,0.10)] sm:w-[20rem]">
            <div className="border-border flex items-center gap-3 border-b px-4 py-3">
              <span className="bg-primary text-primary-foreground flex size-8 items-center justify-center rounded-full text-sm font-semibold">
                L
              </span>
              <span>
                <span className="block text-sm font-medium">Larkspur Bakery</span>
                <span className="text-muted-foreground flex items-center gap-1.5 text-xs">
                  <i className="bg-success size-1.5 rounded-full" />
                  Usually replies instantly
                </span>
              </span>
            </div>

            <div className="flex h-60 flex-col justify-end gap-2.5 overflow-hidden px-4 py-3 text-sm">
              {sent && (
                <p className="bg-primary text-primary-foreground ml-auto w-fit max-w-[88%] rounded-2xl rounded-br-md px-3 py-2">
                  {turn.q}
                </p>
              )}
              {thinking && (
                <p className="flex items-center gap-2">
                  <Dot pose="thinking" className="w-9" />
                  <span className="flex gap-1" aria-hidden>
                    {[0, 150, 300].map((d) => (
                      <i
                        key={d}
                        className="bg-muted-foreground size-1.5 animate-pulse rounded-full"
                        style={{ animationDelay: `${d}ms` }}
                      />
                    ))}
                  </span>
                </p>
              )}
              {sent && !thinking && (
                <p className="bg-surface-muted w-fit max-w-[90%] rounded-2xl rounded-bl-md px-3 py-2">
                  {words.slice(0, shown).join(" ")}
                </p>
              )}
              <p
                className={cn(
                  "text-muted-foreground flex min-h-6 items-center gap-1.5 text-xs transition-opacity duration-300",
                  done ? "opacity-100" : "opacity-0",
                )}
              >
                {turn.source ? (
                  <>
                    Source:
                    <span className="text-primary underline underline-offset-2">
                      {turn.source}
                    </span>
                  </>
                ) : (
                  <>
                    <Dot pose="puzzled" className="w-6" />
                    Not in the content, so it says so.
                  </>
                )}
              </p>
            </div>

            <div className="border-border flex items-center justify-between gap-2 border-t px-4 py-2.5 text-sm">
              <span className={cn("min-w-0 truncate", sent && "text-muted-foreground")}>
                {sent || !typed ? "Ask a question…" : typed}
                {!sent && typed && (
                  <span className="bg-foreground ml-px inline-block h-4 w-px align-middle" />
                )}
              </span>
              <span
                aria-hidden
                className={cn(
                  "flex size-7 shrink-0 items-center justify-center rounded-full text-xs transition-colors",
                  !sent && typed
                    ? "bg-primary text-primary-foreground"
                    : "bg-surface-muted",
                )}
              >
                ↑
              </span>
            </div>
          </div>
        </div>
      </figure>

      {/* Knowledge panel with source status */}
      <figure
        className="border-border bg-surface flex flex-col rounded-[18px] border p-5 sm:p-6"
        aria-label="Example list of knowledge sources and their status"
      >
        <figcaption className="mb-4">
          <p className="text-base font-semibold">Knowledge</p>
          <p className="text-muted-foreground text-sm">
            What your assistant can answer from.
          </p>
        </figcaption>
        <ul className="space-y-1.5 text-sm">
          {rows.map((r) => {
            const cited = done && r.name === turn.source;
            return (
              <li
                key={r.name}
                className={cn(
                  "relative flex items-center justify-between gap-3 overflow-hidden rounded-xl px-3 py-3 transition-colors duration-500",
                  cited ? "bg-primary/10" : "bg-surface-muted",
                )}
              >
                <span className="min-w-0">
                  <span className="block truncate font-medium">{r.name}</span>
                  <span className="text-muted-foreground block text-xs">
                    {cited ? "Used for this answer" : r.meta}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  {r.status === "Failed" && (
                    <RotateCw className="text-muted-foreground size-3.5" aria-hidden />
                  )}
                  <Badge tone={tones[r.status as keyof typeof tones]}>{r.status}</Badge>
                </span>
                {r.status === "Processing" && (
                  <span
                    aria-hidden
                    className="bg-primary absolute bottom-0 left-0 h-0.5"
                    style={{ width: `${Math.round(progress * 100)}%` }}
                  />
                )}
              </li>
            );
          })}
        </ul>
        <p className="text-muted-foreground border-border mt-auto border-t pt-4 text-xs">
          Retry or remove a failed source at any time.
        </p>
      </figure>
    </div>
  );
}
