import { Check, MessageCircle, Globe, FileText, PenLine, ListChecks } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { productConfig } from "@/lib/config";
import { cn } from "@/lib/utils";

/* Static, illustrative mocks of the product. Business names are fictional. */

function Panel({
  label,
  tone = "neutral",
  children,
  className,
}: {
  label: string;
  tone?: "neutral" | "primary";
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn("bg-dots border-border rounded-[18px] border p-3 sm:p-4", className)}
    >
      <p
        className={cn(
          "px-2 pb-3 text-sm font-medium",
          tone === "primary" ? "text-primary" : "text-muted-foreground",
        )}
      >
        {label}
      </p>
      <div className="border-border bg-surface rounded-xl border p-4 sm:p-5">
        {children}
      </div>
    </div>
  );
}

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
        "w-fit max-w-[88%] rounded-2xl px-3 py-2 text-sm",
        from === "visitor"
          ? "bg-surface-muted ml-auto rounded-br-md"
          : "border-border rounded-bl-md border",
      )}
    >
      {children}
    </p>
  );
}

/** Before / after pair: the problem and the product. */
export function BeforeAfter() {
  const open = [
    { q: "Do you deliver on Sundays?", t: "Unanswered for 3h" },
    { q: "Can I change my booking date?", t: "Unanswered for 5h" },
    { q: "Is your menu PDF up to date?", t: "Unanswered for 1d" },
  ];
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <Panel label="Your inbox today">
        <ul className="divide-border divide-y">
          {open.map((m) => (
            <li
              key={m.q}
              className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
            >
              <span className="text-sm font-medium">{m.q}</span>
              <span className="text-muted-foreground shrink-0 text-xs">{m.t}</span>
            </li>
          ))}
        </ul>
      </Panel>
      <Panel label={`With ${productConfig.name}`} tone="primary">
        <div className="space-y-3">
          <Bubble from="visitor">Do you deliver on Sundays?</Bubble>
          <Bubble from="assistant">
            Yes. We deliver within 5 miles on Sundays between 10am and 2pm.
          </Bubble>
          <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
            <Check className="size-3.5" aria-hidden /> Answered from Delivery &amp; hours
          </p>
        </div>
      </Panel>
    </div>
  );
}

/** Divided strip: the ways to add knowledge. */
export function SourceStrip() {
  const cells = [
    {
      icon: Globe,
      title: "Your website",
      body: "Paste a page address. The assistant reads the text on it.",
    },
    {
      icon: FileText,
      title: "PDF and text files",
      body: "Upload menus, manuals and policies you already have.",
    },
    {
      icon: PenLine,
      title: "Written answers",
      body: "Add FAQs and facts in your own words, one at a time.",
    },
    {
      icon: ListChecks,
      title: "Clear status",
      body: "Every source shows Pending, Processing, Completed or Failed, with a retry.",
    },
  ];
  return (
    <div className="bg-dots border-border rounded-[18px] border p-3 sm:p-4">
      <dl className="border-border bg-surface grid divide-y overflow-hidden rounded-xl border sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
        {cells.map(({ icon: Icon, title, body }) => (
          <div
            key={title}
            className="border-border hover:bg-surface-muted/60 p-6 transition-colors sm:border-b lg:border-b-0"
          >
            <span className="bg-surface-muted flex size-10 items-center justify-center rounded-xl">
              <Icon className="size-5" aria-hidden />
            </span>
            <dt className="mt-5 text-base font-semibold">{title}</dt>
            <dd className="text-muted-foreground mt-2 text-sm leading-relaxed">{body}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** The assistant admits when it does not know. */
export function FallbackDemo() {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-[1.2fr_1fr]">
      <Panel label="A question your content does not cover">
        <div className="space-y-3">
          <Bubble from="visitor">Do you cater for weddings abroad?</Bubble>
          <Bubble from="assistant">
            I couldn&rsquo;t find that. Please call us on 020 7946 0000 and we&rsquo;ll
            help.
          </Bubble>
          <p className="text-muted-foreground text-xs">
            No source shown, because none applied.
          </p>
        </div>
      </Panel>
      <Panel label="You write the fallback">
        <p className="text-sm font-medium">Fallback message</p>
        <p className="border-border bg-surface-muted mt-2 rounded-lg border px-3 py-2.5 text-sm">
          I couldn&rsquo;t find that. Please call us on 020 7946 0000 and we&rsquo;ll
          help.
        </p>
        <p className="text-muted-foreground mt-2 text-xs">
          Shown whenever the answer isn&rsquo;t in your content.
        </p>
      </Panel>
    </div>
  );
}

/** Widget customisation + conversation list. */
export function CustomiseAndConversations() {
  const swatches = ["#3978F6", "#249B68", "#171717", "#D94B4B"];
  const rows = [
    { q: "Gluten-free birthday cakes?", s: "Answered", tone: "success" as const },
    { q: "Can I collect after 6pm?", s: "Answered", tone: "success" as const },
    { q: "Do you cater abroad?", s: "Fallback", tone: "neutral" as const },
  ];
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <Panel label="Make it match your brand">
        <div className="space-y-4 text-sm">
          <div>
            <p className="font-medium">Colour</p>
            <ul className="mt-2 flex gap-2" aria-label="Example colours">
              {swatches.map((c, i) => (
                <li
                  key={c}
                  className={cn(
                    "size-7 rounded-full",
                    i === 0 &&
                      "ring-ring ring-2 ring-offset-2 ring-offset-[var(--surface)]",
                  )}
                  style={{ background: c }}
                />
              ))}
            </ul>
          </div>
          <div>
            <p className="font-medium">Welcome message</p>
            <p className="border-border bg-surface-muted mt-2 rounded-lg border px-3 py-2.5">
              Hi! Ask us anything about orders, opening hours or delivery.
            </p>
          </div>
          <div className="flex items-center justify-between">
            <p className="font-medium">Position</p>
            <span className="border-border rounded-full border px-3 py-1 text-xs">
              Bottom right
            </span>
          </div>
        </div>
      </Panel>
      <Panel label="See what customers ask">
        <ul className="divide-border divide-y">
          {rows.map((r) => (
            <li
              key={r.q}
              className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
            >
              <span className="flex min-w-0 items-center gap-2 text-sm">
                <MessageCircle
                  className="text-muted-foreground size-4 shrink-0"
                  aria-hidden
                />
                <span className="truncate font-medium">{r.q}</span>
              </span>
              <Badge tone={r.tone}>{r.s}</Badge>
            </li>
          ))}
        </ul>
        <p className="text-muted-foreground border-border mt-4 border-t pt-3 text-xs">
          Spot gaps in your content from the questions that fell back.
        </p>
      </Panel>
    </div>
  );
}
