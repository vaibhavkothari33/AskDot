import { Check, FileText, Globe, MessageCircle, PenLine, RotateCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/* Small, static pictures of the product, shown inside the feature cards. The business is fictional. */

function Bubble({
  from,
  children,
}: {
  from: "visitor" | "assistant";
  children: React.ReactNode;
}) {
  return (
    <p
      className={cn(
        "w-fit max-w-[90%] rounded-2xl px-3.5 py-2.5 text-[15px] leading-snug",
        from === "visitor"
          ? "bg-primary text-primary-foreground ml-auto rounded-br-md"
          : "bg-surface-muted rounded-bl-md",
      )}
    >
      {children}
    </p>
  );
}

const mono = "font-mono text-xs text-muted-foreground";

/** The problem: questions waiting in an inbox. */
export function InboxMock() {
  const rows = [
    { q: "Do you deliver on Sundays?", t: "waiting 3h" },
    { q: "Can I change my booking date?", t: "waiting 5h" },
    { q: "Is your menu PDF up to date?", t: "waiting 1d" },
  ];
  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <p className="text-[15px] font-medium">Inbox</p>
        <span className={mono}>3 unanswered</span>
      </div>
      <ul className="space-y-2">
        {rows.map((r) => (
          <li
            key={r.q}
            className="bg-surface-muted flex items-center justify-between gap-3 rounded-xl px-4 py-3"
          >
            <span className="min-w-0 text-[15px] leading-snug font-medium">{r.q}</span>
            <span className={cn(mono, "shrink-0")}>{r.t}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The answer: an instant reply that cites its page. */
export function AnswerMock() {
  return (
    <div className="space-y-3">
      <Bubble from="visitor">Do you deliver on Sundays?</Bubble>
      <Bubble from="assistant">
        Yes. We deliver within 5 miles on Sundays between 10am and 2pm.
      </Bubble>
      <p className="text-muted-foreground flex items-center gap-1.5 px-1 text-xs">
        <Check className="text-success size-3.5" aria-hidden />
        Answered from{" "}
        <span className="text-foreground font-medium">Delivery &amp; hours</span>
      </p>
    </div>
  );
}

/** Knowledge: a website that has been read. */
export function WebsiteMock() {
  const pages = ["/delivery", "/cakes", "/allergens", "/contact"];
  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <span className="flex min-w-0 items-center gap-2.5">
          <span className="bg-surface-muted flex size-8 shrink-0 items-center justify-center rounded-lg">
            <Globe className="size-4" aria-hidden />
          </span>
          <span className="truncate text-[15px] font-medium">
            larkspur-bakery.example
          </span>
        </span>
        <Badge tone="success">Completed</Badge>
      </div>
      <ul className="bg-surface-muted divide-border/70 divide-y rounded-xl px-4">
        {pages.map((p) => (
          <li key={p} className="flex items-center justify-between py-2.5">
            <span className="font-mono text-[13px]">{p}</span>
            <span className={mono}>read</span>
          </li>
        ))}
      </ul>
      <p className={cn(mono, "mt-3")}>24 pages read</p>
    </div>
  );
}

/** Knowledge: uploaded documents with their status. */
export function FilesMock() {
  const files = [
    {
      name: "spring-menu.pdf",
      meta: "4 pages",
      s: "Completed",
      tone: "success" as const,
    },
    {
      name: "wedding-brochure.pdf",
      meta: "12 pages",
      s: "Processing",
      tone: "primary" as const,
    },
    { name: "price-list.txt", meta: "1 page", s: "Completed", tone: "success" as const },
  ];
  return (
    <ul className="space-y-2">
      {files.map((f) => (
        <li
          key={f.name}
          className="bg-surface-muted flex items-center justify-between gap-3 rounded-xl px-4 py-3"
        >
          <span className="flex min-w-0 items-center gap-3">
            <FileText className="text-muted-foreground size-4 shrink-0" aria-hidden />
            <span className="min-w-0">
              <span className="block truncate text-[15px] font-medium">{f.name}</span>
              <span className={mono}>{f.meta}</span>
            </span>
          </span>
          <Badge tone={f.tone}>{f.s}</Badge>
        </li>
      ))}
    </ul>
  );
}

/** Knowledge: a written answer being added. */
export function WrittenMock() {
  return (
    <div className="space-y-3 text-sm">
      <div>
        <p className="text-muted-foreground mb-1.5 text-xs">Question</p>
        <p className="bg-surface-muted rounded-xl px-4 py-3 text-[15px]">
          Do you take phone orders?
        </p>
      </div>
      <div>
        <p className="text-muted-foreground mb-1.5 text-xs">Answer</p>
        <p className="bg-surface-muted rounded-xl px-4 py-3 text-[15px] leading-snug">
          Yes. Call us between 8am and 4pm, Tuesday to Saturday.
        </p>
      </div>
      <div className="flex justify-end pt-1">
        <span className="bg-foreground text-background inline-flex h-10 items-center gap-2 rounded-full px-4 text-[13px] font-medium">
          <PenLine className="size-3.5" aria-hidden />
          Add answer
        </span>
      </div>
    </div>
  );
}

/** Knowledge: the four states a source can be in. */
export function StatusMock() {
  const rows = [
    {
      name: "old-prices.pdf",
      note: "Could not read file",
      s: "Failed",
      tone: "danger" as const,
      retry: true,
    },
    {
      name: "opening-hours",
      note: "Written answer",
      s: "Completed",
      tone: "success" as const,
    },
    {
      name: "wedding-brochure.pdf",
      note: "Reading document",
      s: "Processing",
      tone: "primary" as const,
    },
    {
      name: "larkspur-bakery.example/menu",
      note: "Waiting to start",
      s: "Pending",
      tone: "neutral" as const,
    },
  ];
  return (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li
          key={r.name}
          className="bg-surface-muted flex items-center justify-between gap-3 rounded-xl px-4 py-3"
        >
          <span className="min-w-0">
            <span className="block truncate text-[15px] font-medium">{r.name}</span>
            <span className={mono}>{r.note}</span>
          </span>
          <span className="flex shrink-0 items-center gap-2">
            {r.retry && (
              <span className="text-muted-foreground flex items-center gap-1 text-xs">
                <RotateCw className="size-3" aria-hidden />
                Retry
              </span>
            )}
            <Badge tone={r.tone}>{r.s}</Badge>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Trust: a question the content does not cover. */
export function FallbackAnswerMock() {
  return (
    <div className="space-y-3">
      <Bubble from="visitor">Do you cater for weddings abroad?</Bubble>
      <Bubble from="assistant">
        I couldn&rsquo;t find that. Please call us on 020 7946 0000 and we&rsquo;ll help.
      </Bubble>
      <p className="text-muted-foreground px-1 text-xs">
        No source shown, because none applied.
      </p>
    </div>
  );
}

/** Trust: the owner writes the fallback. */
export function FallbackEditorMock() {
  return (
    <div className="space-y-3">
      <p className="text-[15px] font-medium">Fallback message</p>
      <p className="bg-surface-muted rounded-xl px-4 py-3 text-[15px] leading-snug">
        I couldn&rsquo;t find that. Please call us on 020 7946 0000 and we&rsquo;ll help.
      </p>
      <p className="text-muted-foreground text-xs">
        Shown whenever the answer isn&rsquo;t in your content.
      </p>
    </div>
  );
}

/** Widget: colour, welcome message, position. */
export function BrandMock() {
  const swatches = ["#3978F6", "#249B68", "#171717", "#D94B4B"];
  return (
    <div className="space-y-5 text-sm">
      <div>
        <p className="text-[15px] font-medium">Colour</p>
        <ul className="mt-3 flex gap-3" aria-label="Example colours">
          {swatches.map((c, i) => (
            <li
              key={c}
              className={cn(
                "size-8 rounded-full",
                i === 0 && "ring-ring ring-2 ring-offset-2 ring-offset-[var(--surface)]",
              )}
              style={{ background: c }}
            />
          ))}
        </ul>
      </div>
      <div>
        <p className="text-[15px] font-medium">Welcome message</p>
        <p className="bg-surface-muted mt-3 rounded-xl px-4 py-3 text-[15px] leading-snug">
          Hi! Ask us anything about orders, opening hours or delivery.
        </p>
      </div>
      <div className="flex items-center justify-between">
        <p className="text-[15px] font-medium">Position</p>
        <span className="bg-surface-muted rounded-full px-3.5 py-1.5 text-xs">
          Bottom right
        </span>
      </div>
    </div>
  );
}

/** Widget: what customers asked. */
export function ConversationsMock() {
  const rows = [
    { q: "Gluten-free birthday cakes?", s: "Answered", tone: "success" as const },
    { q: "Can I collect after 6pm?", s: "Answered", tone: "success" as const },
    { q: "Do you cater abroad?", s: "Fallback", tone: "neutral" as const },
  ];
  return (
    <div>
      <ul className="space-y-2">
        {rows.map((r) => (
          <li
            key={r.q}
            className="bg-surface-muted flex items-center justify-between gap-3 rounded-xl px-4 py-3"
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <MessageCircle
                className="text-muted-foreground size-4 shrink-0"
                aria-hidden
              />
              <span className="text-[15px] leading-snug font-medium">{r.q}</span>
            </span>
            <Badge tone={r.tone}>{r.s}</Badge>
          </li>
        ))}
      </ul>
      <p className="text-muted-foreground mt-4 text-xs">
        Spot gaps in your content from the questions that fell back.
      </p>
    </div>
  );
}
