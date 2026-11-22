import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const CARDS = [
  {
    letter: "D",
    q: "Do you deliver on Sundays?",
    meta: "Delivery and hours",
    status: "Answered",
    tone: "success" as const,
    pos: "lg:ml-0 -rotate-2",
    delay: "0s",
  },
  {
    letter: "B",
    q: "Can I change my booking date?",
    meta: "Booking policy",
    status: "Answered",
    tone: "success" as const,
    pos: "lg:ml-16 rotate-1",
    delay: "-2.4s",
  },
  {
    letter: "W",
    q: "Do you cater for weddings abroad?",
    meta: "No source applied",
    status: "Fallback",
    tone: "neutral" as const,
    pos: "lg:ml-6 -rotate-1",
    delay: "-4.8s",
  },
];

const PILLS = [
  "Answers from your content",
  "A source on every answer",
  "One snippet to install",
];

/** Right-hand panel for auth screens. Decorative: hidden from assistive tech. */
export function Showcase() {
  return (
    <aside
      aria-hidden
      className="bg-dots border-border relative m-3 hidden overflow-hidden rounded-[28px] border lg:flex lg:flex-col"
    >
      <div className="px-12 pt-14">
        <p className="text-5xl leading-[1.05] font-semibold tracking-tight">
          Answers,
          <span className="text-muted-foreground block">ready when customers ask.</span>
        </p>
        <p className="text-muted-foreground mt-5 max-w-md text-base">
          Add your content once. Your assistant answers from it and shows where each
          answer came from.
        </p>
      </div>

      <div className="flex flex-1 flex-col justify-center gap-4 px-12 py-10">
        {CARDS.map((c) => (
          <div
            key={c.q}
            style={{ animationDelay: c.delay }}
            className={cn(
              "float-card border-border bg-surface flex w-full max-w-md items-center gap-3 rounded-2xl border p-4 shadow-[0_18px_40px_-24px_rgba(0,0,0,0.25)]",
              c.pos,
            )}
          >
            <span className="bg-surface-muted flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold">
              {c.letter}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{c.q}</p>
              <p className="text-muted-foreground text-xs">{c.meta}</p>
            </div>
            <Badge tone={c.tone}>{c.status}</Badge>
          </div>
        ))}
      </div>

      {/* A tiny live-looking chat: shows the product, not a stock illustration. */}
      <div
        style={{ animationDelay: "-1.2s" }}
        className="float-card border-border bg-surface mr-12 mb-8 ml-auto w-72 rotate-1 rounded-2xl border p-4 text-sm shadow-[0_18px_40px_-24px_rgba(0,0,0,0.25)]"
      >
        <p className="bg-surface-muted ml-auto w-fit rounded-2xl rounded-br-md px-3 py-1.5">
          Do you have parking?
        </p>
        <p className="border-border mt-2 w-fit rounded-2xl rounded-bl-md border px-3 py-1.5">
          Yes, free for 2 hours behind the shop.
        </p>
        <p className="text-muted-foreground mt-2 text-xs">Source: Visit us</p>
      </div>

      <ul className="flex flex-wrap justify-center gap-2 px-8 pb-8">
        {PILLS.map((p) => (
          <li
            key={p}
            className="border-border bg-surface text-muted-foreground rounded-full border px-4 py-2 text-sm"
          >
            {p}
          </li>
        ))}
      </ul>
    </aside>
  );
}
