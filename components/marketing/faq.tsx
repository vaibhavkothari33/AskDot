import { ChevronDown } from "lucide-react";

export const FAQ_ITEMS = [
  {
    q: "Do I need to know anything about AI?",
    a: "No. You add your content, test the assistant, and paste one snippet. The technical parts are handled for you.",
  },
  {
    q: "What can I teach it from?",
    a: "Website pages, PDF and text files, and FAQs you write yourself.",
  },
  {
    q: "Will it make things up?",
    a: "It answers only from your content. When the answer isn't there, it shows your fallback message instead of guessing.",
  },
  {
    q: "What does it cost?",
    a: "There is a free plan with one assistant and 150 answers a month. No card is needed.",
  },
  {
    q: "Is my content used to train AI?",
    a: "No. We don't train any AI model on your content. It is used only to answer questions for your assistant.",
  },
  {
    q: "Where can I use it?",
    a: "On any website that lets you add a script. It doesn't need React or any other framework, and its styles stay separate from your page.",
  },
  {
    q: "Can other websites use my assistant?",
    a: "You list the domains where it's allowed to run. Requests from other websites are rejected.",
  },
  {
    q: "Who can see my content and conversations?",
    a: "Only your workspace. Each business's data is kept separate from every other business.",
  },
];

/** Native <details>: keyboard accessible with no JavaScript. */
export function Faq() {
  return (
    <div className="border-border divide-border mx-auto max-w-2xl divide-y border-y">
      {FAQ_ITEMS.map((i) => (
        <details key={i.q} className="group py-1">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-md py-4 text-left text-base font-medium [&::-webkit-details-marker]:hidden">
            {i.q}
            <ChevronDown
              className="text-muted-foreground size-4 shrink-0 transition-transform group-open:rotate-180"
              aria-hidden
            />
          </summary>
          <p className="text-muted-foreground pr-8 pb-4 text-sm sm:text-base">{i.a}</p>
        </details>
      ))}
    </div>
  );
}
