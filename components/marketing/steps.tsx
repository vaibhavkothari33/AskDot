import { CODE_ICON, PIXEL_ICONS, PixelArt } from "@/components/ui/pixel-art";

const STEPS = [
  {
    icon: PIXEL_ICONS[1]!,
    title: "Add what you know",
    body: "Paste your website address, upload PDFs, or write answers yourself. You can see the status of every source.",
  },
  {
    icon: PIXEL_ICONS[0]!,
    title: "Test it",
    body: "Ask your assistant real questions in a preview. It answers from your content and shows where each answer came from.",
  },
  {
    icon: CODE_ICON,
    title: "Paste one snippet",
    body: "Add your domain, copy the snippet, and put it on your site. Conversations appear in your dashboard.",
  },
];

/** Three big cards, numbered. */
export function Steps() {
  return (
    <ol className="mt-10 grid grid-cols-1 gap-4 sm:mt-14 md:grid-cols-3">
      {STEPS.map(({ icon, title, body }, i) => (
        <li
          key={title}
          className="flex min-h-[300px] flex-col rounded-[28px] bg-[color-mix(in_srgb,var(--foreground)_5%,var(--background))] p-6 sm:rounded-[36px] sm:p-9"
        >
          <div className="flex items-start justify-between">
            <span className="bg-surface flex size-12 items-center justify-center rounded-2xl">
              <PixelArt art={icon} className="size-7" />
            </span>
            <span className="text-muted-foreground font-mono text-sm tabular-nums">
              <span className="sr-only">Step </span>0{i + 1}
            </span>
          </div>
          <h3 className="mt-auto pt-10 text-2xl leading-tight font-semibold tracking-[-0.03em] sm:text-[28px]">
            {title}
          </h3>
          <p className="text-foreground/65 mt-3 text-base leading-snug text-pretty sm:text-lg">
            {body}
          </p>
        </li>
      ))}
    </ol>
  );
}
