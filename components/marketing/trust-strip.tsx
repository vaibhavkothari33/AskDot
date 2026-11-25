import {
  LINK_ICON,
  PIXEL_ICONS,
  PixelArt,
  QUESTION_ICON,
  SHIELD_ICON,
} from "@/components/ui/pixel-art";

const ITEMS = [
  {
    icon: SHIELD_ICON,
    title: "Only your content",
    body: "Answers come from what you added, never from guesses.",
  },
  {
    icon: LINK_ICON,
    title: "Free to start",
    body: "One assistant and 150 answers a month. No card.",
  },
  {
    icon: QUESTION_ICON,
    title: "Honest when unsure",
    body: "It shows your fallback message instead of making things up.",
  },
  {
    icon: PIXEL_ICONS[5]!,
    title: "Live in minutes",
    body: "One snippet. No AI expertise needed.",
  },
];

/** A quiet row under the hero that says what the product promises, before the details. */
export function TrustStrip() {
  return (
    <section aria-label="What you get" className="mx-auto w-full max-w-6xl px-4 sm:px-6">
      <ul className="border-border bg-surface grid divide-y overflow-hidden rounded-[18px] border sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
        {ITEMS.map(({ icon, title, body }) => (
          <li
            key={title}
            className="border-border flex gap-3.5 p-5 sm:border-b lg:border-b-0"
          >
            <span className="bg-surface-muted text-foreground flex size-9 shrink-0 items-center justify-center rounded-lg">
              <PixelArt art={icon} className="size-6" />
            </span>
            <div>
              <p className="text-sm font-semibold">{title}</p>
              <p className="text-muted-foreground mt-1 text-[13px] leading-relaxed">
                {body}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
