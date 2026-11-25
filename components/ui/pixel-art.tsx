/**
 * Tiny pixel drawings shared by the landing page. Each drawing is a list of rows; a letter picks
 * a colour from the palette and "." is empty. Pure SVG, no images.
 */

export const PIXEL_PALETTE: Record<string, string> = {
  k: "currentColor",
  b: "var(--primary)",
  w: "#ffffff",
  p: "#e9c9a8",
};

/** 9 x 9 icons, in order: chat, document, globe, mail, clock, spark, tick. */
export const PIXEL_ICONS: string[][] = [
  // chat bubble
  [
    ".kkkkkkk.",
    "kbbbbbbbk",
    "kbwbwbwbk",
    "kbbbbbbbk",
    "kbwwwbbbk",
    ".kkkkkkk.",
    "..kbk....",
    "...k.....",
    ".........",
  ],
  // document
  [
    ".kkkkkk..",
    ".kwwwwwk.",
    ".kwbbbwk.",
    ".kwwwwwk.",
    ".kwbbbwk.",
    ".kwwwwwk.",
    ".kwbbwwk.",
    ".kkkkkkk.",
    ".........",
  ],
  // globe
  [
    "..kkkkk..",
    ".kbbwbbk.",
    "kbwbbbwbk",
    "kwwwwwwwk",
    "kbwbbbwbk",
    "kbbwbwbbk",
    ".kbbwbbk.",
    "..kkkkk..",
    ".........",
  ],
  // mail
  [
    ".........",
    "kkkkkkkkk",
    "kkwwwwwkk",
    "kwkwwwkwk",
    "kwwkwkwwk",
    "kwwwkwwwk",
    "kwwwwwwwk",
    "kkkkkkkkk",
    ".........",
  ],
  // clock
  [
    "..kkkkk..",
    ".kwwwwwk.",
    "kwwwkwwwk",
    "kwwwkwwwk",
    "kwwwkkkwk",
    "kwwwwwwwk",
    ".kwwwwwk.",
    "..kkkkk..",
    ".........",
  ],
  // spark
  [
    "....p....",
    "....p....",
    "...kpk...",
    "ppkpppkpp",
    "...kpk...",
    "....p....",
    "....p....",
    ".........",
    ".........",
  ],
  // tick
  [
    ".........",
    ".kkkkkkk.",
    ".kbbbbbk.",
    ".kbbbbwk.",
    ".kwbbwbk.",
    ".kbwwbbk.",
    ".kbbwbbk.",
    ".kkkkkkk.",
    ".........",
  ],
];

/** 9 x 9 extras: a code bracket pair, a question mark, a shield and a chain link. */
export const CODE_ICON = [
  ".........",
  "..k...k..",
  ".kb...bk.",
  "kb.....bk",
  "kb.....bk",
  ".kb...bk.",
  "..k...k..",
  ".........",
  ".........",
];
export const QUESTION_ICON = [
  "..kkkkk..",
  ".kbbbbbk.",
  "kbbwwwbbk",
  "kbbbbwbbk",
  "kbbbwbbbk",
  "kbbbbbbbk",
  ".kbbwbbk.",
  "..kkkkk..",
  ".........",
];
export const SHIELD_ICON = [
  ".kkkkkkk.",
  "kbbbbbbbk",
  "kbbbbbwbk",
  "kbbbbwbbk",
  "kbwbwbbbk",
  ".kbwbbbk.",
  "..kbbbk..",
  "...kbk...",
  "....k....",
];
export const LINK_ICON = [
  ".........",
  "....kkkk.",
  "...kb..bk",
  "...k..kbk",
  "..kkkk.k.",
  ".kbk..k..",
  "kb..bk...",
  ".kkkk....",
  ".........",
];

/** The coloured squares of a drawing, to place inside an <svg>. `colors` overrides the palette. */
export function PixelRects({
  art,
  colors,
}: {
  art: string[];
  colors?: Record<string, string>;
}) {
  return art.flatMap((row, y) =>
    [...row].map((c, x) =>
      c === "." ? null : (
        <rect
          key={`${x}-${y}`}
          x={x}
          y={y}
          width="1.02"
          height="1.02"
          fill={colors?.[c] ?? PIXEL_PALETTE[c]}
        />
      ),
    ),
  );
}

/** A drawing on its own, sized by the class name. Decorative. */
export function PixelArt({
  art,
  colors,
  className,
}: {
  art: string[];
  colors?: Record<string, string>;
  className?: string;
}) {
  const width = Math.max(...art.map((r) => r.length));
  return (
    <svg
      viewBox={`0 0 ${width} ${art.length}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={className}
    >
      <PixelRects art={art} colors={colors} />
    </svg>
  );
}
