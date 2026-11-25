import { PIXEL_ICONS, PixelArt } from "@/components/ui/pixel-art";
import { PixelSky } from "@/components/marketing/pixel-sky";
import { Reveal } from "@/components/motion/reveal";

/**
 * "Who it's for": three cards, each with a little pixel sky, a list of the questions an assistant
 * might answer for that kind of business, and a status line. The businesses are illustrative.
 */

const [CHAT, DOCUMENT, GLOBE, MAIL, CLOCK, SPARK, TICK] = PIXEL_ICONS as [
  string[],
  string[],
  string[],
  string[],
  string[],
  string[],
  string[],
];

interface Row {
  art: string[];
  color: string;
  title: string;
  text: string;
}

const CASES: {
  label: string;
  source: string;
  sky: "day" | "noon" | "dusk";
  rows: Row[];
}[] = [
  {
    label: "for a restaurant",
    source: "Answered from your menu",
    sky: "day",
    rows: [
      {
        art: CLOCK,
        color: "#3978f6",
        title: "Opening hours",
        text: "Open until 10pm tonight.",
      },
      {
        art: DOCUMENT,
        color: "#d9694a",
        title: "Menu",
        text: "Yes, there are vegan mains.",
      },
      {
        art: CHAT,
        color: "#249b68",
        title: "Bookings",
        text: "Call us for groups of eight.",
      },
    ],
  },
  {
    label: "for a clinic",
    source: "Answered from your FAQs",
    sky: "noon",
    rows: [
      {
        art: MAIL,
        color: "#8a63d2",
        title: "Appointments",
        text: "Book online or by phone.",
      },
      {
        art: GLOBE,
        color: "#3978f6",
        title: "Directions",
        text: "Two minutes from the station.",
      },
      {
        art: TICK,
        color: "#249b68",
        title: "Insurance",
        text: "We list the plans we accept.",
      },
    ],
  },
  {
    label: "for an online shop",
    source: "Answered from your policies",
    sky: "dusk",
    rows: [
      {
        art: SPARK,
        color: "#d9694a",
        title: "Delivery",
        text: "Orders ship within two days.",
      },
      {
        art: DOCUMENT,
        color: "#8a63d2",
        title: "Returns",
        text: "30 days, unused, with receipt.",
      },
      { art: CHAT, color: "#3978f6", title: "Sizing", text: "Here is the size guide." },
    ],
  },
];

export function UseCases() {
  return (
    <ul className="mt-10 grid grid-cols-1 gap-4 sm:mt-14 md:grid-cols-3">
      {CASES.map((c, i) => (
        <li key={c.label}>
          <Reveal delay={i * 90}>
            <div className="relative overflow-hidden rounded-[28px]">
              <PixelSky tone={c.sky} />
              <div className="relative pt-24 pl-6 sm:pt-28 sm:pl-8">
                <div className="bg-surface-muted rounded-tl-[22px] p-2">
                  <ul className="space-y-1 pt-2">
                    {c.rows.map((r) => (
                      <li key={r.title} className="flex items-center gap-3 px-3 py-2.5">
                        <PixelArt
                          art={r.art}
                          colors={{ b: r.color, k: r.color }}
                          className="size-7 shrink-0"
                        />
                        <span className="min-w-0">
                          <span className="block text-sm font-medium">{r.title}</span>
                          <span className="text-muted-foreground block text-[13px] leading-snug">
                            {r.text}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                  <p className="bg-surface border-border mt-2 flex items-center gap-2 rounded-2xl border px-4 py-3 text-[13px]">
                    <span
                      className="bg-success size-2 shrink-0 rounded-full"
                      aria-hidden
                    />
                    {c.source}
                  </p>
                </div>
              </div>
            </div>
            <h3 className="mt-4 text-xl font-semibold tracking-[-0.02em]">{c.label}</h3>
          </Reveal>
        </li>
      ))}
    </ul>
  );
}
