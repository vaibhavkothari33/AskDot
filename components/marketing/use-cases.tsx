import { PIXEL_ICONS, PixelArt } from "@/components/ui/pixel-art";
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

const SKIES = {
  day: {
    top: "#12aef0",
    bottom: "#bfe9ff",
    hill: "#35c26b",
    near: "#d6f25a",
    cloud: "#ffc2dd",
  },
  noon: {
    top: "#1f9bff",
    bottom: "#c8efff",
    hill: "#22b58a",
    near: "#8be86a",
    cloud: "#ffe477",
  },
  dusk: {
    top: "#5b7cf0",
    bottom: "#ffd9c4",
    hill: "#7a8fe0",
    near: "#f2a77a",
    cloud: "#ffb3c7",
  },
};

/** A blocky sky with a cloud and two stepped hills. Drawn in SVG so it stays crisp at any size. */
function PixelSky({ tone }: { tone: keyof typeof SKIES }) {
  const c = SKIES[tone];
  // column heights of the two hills, left to right, in "pixels"
  const far = [9, 11, 14, 15, 14, 12, 9, 7, 6, 6, 7, 9, 11, 12, 11, 9, 8, 7, 6, 5];
  const near = [4, 4, 5, 6, 7, 7, 6, 5, 4, 3, 3, 3, 4, 4, 5, 5, 4, 3, 3, 3];
  return (
    <svg
      viewBox="0 0 40 44"
      preserveAspectRatio="xMidYMin slice"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className="absolute inset-0 h-full w-full"
    >
      <rect width="40" height="44" fill={c.top} />
      {/* dithered fade towards the horizon */}
      {Array.from({ length: 40 }, (_, x) => (
        <g key={x}>
          <rect
            x={x}
            y={x % 2 ? 11 : 12}
            width="1.02"
            height="1"
            fill={c.bottom}
            opacity="0.5"
          />
          <rect
            x={x}
            y={x % 3 ? 14 : 15}
            width="1.02"
            height="30"
            fill={c.bottom}
            opacity="0.55"
          />
          <rect x={x} y={19 + (x % 2)} width="1.02" height="26" fill={c.bottom} />
        </g>
      ))}
      {/* cloud */}
      <g>
        <rect x="26" y="3" width="6" height="1" fill="#fffdf5" />
        <rect x="23" y="4" width="12" height="1" fill="#fffdf5" />
        <rect x="21" y="5" width="16" height="2" fill="#fffdf5" />
        <rect x="21" y="7" width="16" height="1" fill={c.cloud} />
        <rect x="24" y="8" width="5" height="1" fill={c.cloud} />
        <rect x="31" y="8" width="4" height="1" fill={c.cloud} />
      </g>
      {far.map((h, i) => (
        <rect
          key={`f${i}`}
          x={i * 2}
          y={44 - h - 6}
          width="2.02"
          height={h + 6}
          fill={c.hill}
        />
      ))}
      {near.map((h, i) => (
        <rect key={`n${i}`} x={i * 2} y={44 - h} width="2.02" height={h} fill={c.near} />
      ))}
    </svg>
  );
}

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
