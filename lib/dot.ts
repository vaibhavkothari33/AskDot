/**
 * Dot, the Askdot mascot: a pixel chat bubble with two tall eyes. Defined once here and drawn
 * everywhere from these rows (site, favicon, share image, widget). Pure, with no imports, so the
 * widget bundle can use it too.
 *
 * Letters: "b" body, "w" eyes, "k" outline, "." empty.
 */

export const DOT_COLORS = { k: "#171717", b: "#3978f6", w: "#ffffff" };

export type DotPose = "neutral" | "blink" | "thinking" | "puzzled" | "wave" | "point";

/** First and last filled column of each body row, on a 14 x 14 grid. The tail is bottom left. */
const BODY: [number, number][] = [
  [3, 10],
  [2, 11],
  [1, 12],
  [0, 13],
  [0, 13],
  [0, 13],
  [0, 13],
  [0, 13],
  [0, 13],
  [1, 12],
  [2, 12],
  [2, 11],
  [1, 3],
  [1, 2],
];

type Rect = [x: number, y: number, width: number, height: number];

/** Eye rectangles in body coordinates. */
const EYES: Record<DotPose, Rect[]> = {
  neutral: [
    [4, 3, 2, 5],
    [8, 3, 2, 5],
  ],
  blink: [
    [4, 6, 2, 1],
    [8, 6, 2, 1],
  ],
  thinking: [
    [5, 2, 2, 4],
    [9, 2, 2, 4],
  ],
  puzzled: [
    [4, 2, 2, 7],
    [8, 4, 2, 3],
  ],
  wave: [
    [4, 3, 2, 5],
    [8, 3, 2, 5],
  ],
  // looking towards what it points at
  point: [
    [6, 3, 2, 5],
    [10, 3, 2, 5],
  ],
};

/** Extra blue pixels around the body, in canvas coordinates of the larger drawing. */
const EXTRAS: Partial<Record<DotPose, Rect[]>> = {
  thinking: [
    [16, 5, 1, 1],
    [17, 3, 1, 1],
    [18, 1, 2, 2],
  ],
  puzzled: [
    [17, 1, 3, 1],
    [19, 2, 1, 1],
    [18, 3, 2, 1],
    [18, 5, 1, 1],
  ],
  wave: [
    [17, 5, 2, 3],
    [16, 8, 1, 2],
  ],
  // an arm reaching out to the right, with one finger further than the hand
  point: [
    [15, 11, 3, 2],
    [18, 11, 2, 1],
  ],
};

/**
 * The drawing as rows of letters. Neutral and blink are tight 16 x 16 squares (good for icons);
 * the poses with something beside them use a larger 21 x 20 canvas.
 */
export function dotArt(pose: DotPose = "neutral"): string[] {
  const extras = EXTRAS[pose];
  const wide = extras !== undefined;
  const width = wide ? 21 : 16;
  const height = wide ? 20 : 16;
  const left = 1;
  const top = wide ? 4 : 1;
  const grid = Array.from({ length: height }, () => Array<string>(width).fill("."));

  const fill = ([x, y, w, h]: Rect, letter: string, dx = 0, dy = 0) => {
    for (let row = y + dy; row < y + dy + h; row++) {
      for (let col = x + dx; col < x + dx + w; col++) grid[row]![col] = letter;
    }
  };

  BODY.forEach(([from, to], y) => fill([from, y, to - from + 1, 1], "b", left, top));
  for (const eye of EYES[pose]) fill(eye, "w", left, top);
  for (const extra of extras ?? []) fill(extra, "b");

  // a one-pixel outline around everything that is filled
  const filled = (x: number, y: number) => grid[y]?.[x] === "b" || grid[y]?.[x] === "w";
  return grid.map((row, y) =>
    row
      .map((cell, x) =>
        cell === "." &&
        (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1))
          ? "k"
          : cell,
      )
      .join(""),
  );
}

/** Horizontal runs of one letter, as [x, y, width]: fewer rectangles than one per pixel. */
export function runs(art: string[], letter: string): [number, number, number][] {
  const out: [number, number, number][] = [];
  art.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] !== letter) continue;
      let end = x;
      while (row[end + 1] === letter) end++;
      out.push([x, y, end - x + 1]);
      x = end;
    }
  });
  return out;
}

/** A complete SVG file of Dot, used for the favicon. */
export function dotSvg(pose: DotPose = "neutral"): string {
  const art = dotArt(pose);
  const paths = (Object.keys(DOT_COLORS) as (keyof typeof DOT_COLORS)[]).map((letter) => {
    const d = runs(art, letter)
      .map(([x, y, w]) => `M${x} ${y}h${w}v1h-${w}z`)
      .join("");
    return `<path fill="${DOT_COLORS[letter]}" d="${d}"/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${art[0]!.length} ${art.length}" shape-rendering="crispEdges">${paths.join("")}</svg>\n`;
}

/**
 * Single-colour Dot for places that must follow someone else's colour (the widget launcher on a
 * customer's site): the body takes the current text colour and the eyes are holes.
 */
export function dotMonoSvg(size: number): string {
  const art = dotArt("neutral");
  const d = runs(art, "b")
    .map(([x, y, w]) => `M${x} ${y}h${w}v1h-${w}z`)
    .join("");
  return `<svg width="${size}" height="${size}" viewBox="0 0 16 16" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true"><path d="${d}"/></svg>`;
}
