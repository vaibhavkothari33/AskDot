import { ArrowRight, Code, FilePlus2, MessagesSquare } from "lucide-react";

const STEPS = [
  {
    icon: FilePlus2,
    title: "Add what you know",
    body: "Paste your website address, upload PDFs, or write answers yourself. You can see the status of every source.",
  },
  {
    icon: MessagesSquare,
    title: "Test it",
    body: "Ask your assistant real questions in a preview. It answers from your content and shows where each answer came from.",
  },
  {
    icon: Code,
    title: "Paste one snippet",
    body: "Add your domain, copy the snippet, and put it on your site. Conversations appear in your dashboard.",
  },
];

/** Three numbered cards with a small arrow joining them on wide screens. */
export function Steps() {
  return (
    <ol className="mt-14 grid gap-4 md:grid-cols-3 md:gap-8">
      {STEPS.map(({ icon: Icon, title, body }, i) => (
        <li
          key={title}
          className="border-border bg-surface hover:border-foreground/25 relative rounded-[18px] border p-6 transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="bg-surface-muted flex size-10 items-center justify-center rounded-xl">
              <Icon className="size-5" aria-hidden />
            </span>
            <span className="text-muted-foreground text-sm tabular-nums">
              <span className="sr-only">Step </span>0{i + 1}
            </span>
          </div>
          <h3 className="mt-6 text-lg font-semibold tracking-tight">{title}</h3>
          <p className="text-muted-foreground mt-2 text-sm leading-relaxed">{body}</p>
          {i < STEPS.length - 1 && (
            <span
              aria-hidden
              className="border-border bg-background text-muted-foreground absolute top-1/2 -right-[22px] z-10 hidden size-7 -translate-y-1/2 items-center justify-center rounded-full border md:flex"
            >
              <ArrowRight className="size-3.5" />
            </span>
          )}
        </li>
      ))}
    </ol>
  );
}
