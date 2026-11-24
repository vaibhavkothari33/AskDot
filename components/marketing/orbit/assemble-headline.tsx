"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { styles } from "./styles";

/**
 * The hero headline assembles itself out of tiny pixel icons. A row of seven icons pops in, then
 * the letters wipe in one at a time while the icons are consumed from the left, each squashing
 * into an ink stroke. Letters and the remaining icons stay one centred group, so the line
 * glides as it fills and ends perfectly centred.
 *
 * Smoothness: nothing here ever changes the layout. Every letter sits in its final position from
 * the start and only fades and clips in; the centring glide and the icons move by `transform`
 * alone, which the browser animates without recomputing the page. Positions are measured once
 * (and again on resize or when the font loads).
 */

const ICON_COUNT = 7;
/** Seconds between the first measurement and the first letter, so the icons are seen first. */
const START = 0.45;
/** Seconds between letters. */
const STEP = 0.055;
/** How many letters after an icon is consumed it keeps its squash animation. */
const DYING_WINDOW = 7;
/** Icon geometry, in em of the headline font. */
const ICON = 0.6;
const GAP = 0.12;
const LEAD = 0.28;

type Token = { kind: "char"; ch: string } | { kind: "mini" };

const chars = (text: string): Token[] => [...text].map((ch) => ({ kind: "char", ch }));

export const HEADLINE_LINES: { tokens: Token[]; muted?: boolean }[] = [
  { tokens: chars("Add an AI assistant") },
  { tokens: [...chars("to your "), { kind: "mini" }, ...chars(" website")] },
  { tokens: chars("in minutes."), muted: true },
];

export const HEADLINE_TEXT = "Add an AI assistant to your website in minutes.";

interface Flat {
  line: number;
  /** Index inside its line. */
  at: number;
  token: Token;
  /** Which letter (not counting spaces) reveals this token. Spaces ride with the next letter. */
  letter: number;
}

function flatten(): { items: Flat[]; letters: number } {
  const items: Flat[] = [];
  let letters = 0;
  HEADLINE_LINES.forEach((l, line) => {
    l.tokens.forEach((token, at) => {
      items.push({ line, at, token, letter: letters });
      if (!(token.kind === "char" && token.ch === " ")) letters += 1;
    });
  });
  return { items, letters };
}

const { items: FLAT, letters: TOTAL } = flatten();
const BY_LINE = HEADLINE_LINES.map((_, i) => FLAT.filter((t) => t.line === i));

/** Icons left after `revealed` letters. */
const iconsLeft = (revealed: number) =>
  Math.ceil((ICON_COUNT * (TOTAL - revealed)) / TOTAL);

/** The letter count at which icon `k` (0 is the leftmost) is consumed. */
const DEATH: number[] = Array.from({ length: ICON_COUNT }, (_, k) => {
  for (let r = 0; r <= TOTAL; r++) if (iconsLeft(r) <= ICON_COUNT - 1 - k) return r;
  return TOTAL;
});

// ---------------------------------------------------------------- pixel icons

const PALETTE: Record<string, string> = {
  k: "currentColor",
  b: "var(--primary)",
  w: "#ffffff",
  p: "#e9c9a8",
};

/** 9 x 9 pixel art. `.` is empty. */
const ICONS: string[][] = [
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

function PixelIcon({
  art,
  index,
  x,
  intro,
  dying,
}: {
  art: string[];
  index: number;
  /** Left edge in px, relative to the line. */
  x: number;
  intro: boolean;
  dying: boolean;
}) {
  return (
    <svg
      viewBox="0 0 9 9"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={styles.icon}
      data-intro={intro}
      data-dying={dying}
      style={{ "--x": `${x.toFixed(2)}px`, "--k": index } as CSSProperties}
    >
      {art.flatMap((row, y) =>
        [...row].map((c, xx) =>
          c === "." ? null : (
            <rect
              key={`${xx}-${y}`}
              x={xx}
              y={y}
              width="1.02"
              height="1.02"
              fill={PALETTE[c]}
            />
          ),
        ),
      )}
    </svg>
  );
}

// ---------------------------------------------------------------- the headline

interface Metrics {
  /** Font size in px. */
  fs: number;
  /** Per line: full width, and the left edge of each token. */
  lines: { full: number; lefts: number[] }[];
}

interface Props {
  /** Rendered in place of the little book token. */
  mini: ReactNode;
  /** Called once, when the headline is about 70% assembled, so the rest of the copy can follow. */
  onProgress?: () => void;
}

export function AssembleHeadline({ mini, onProgress }: Props) {
  const h1Ref = useRef<HTMLHeadingElement>(null);
  const tokenEls = useRef<(HTMLSpanElement | null)[]>([]);
  const trackEls = useRef<(HTMLSpanElement | null)[]>([]);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [revealed, setRevealed] = useState(0);
  /** True a moment after the last letter, once the last icon has finished squashing away. */
  const [settled, setSettled] = useState(false);
  const progress = useRef(onProgress);
  useEffect(() => {
    progress.current = onProgress;
  }, [onProgress]);

  // measure the final layout (and again if the width or the font changes)
  useEffect(() => {
    const h1 = h1Ref.current;
    if (!h1) return;
    const measure = () => {
      const fs = parseFloat(getComputedStyle(h1).fontSize) || 40;
      const lines = HEADLINE_LINES.map((l, li) => {
        const track = trackEls.current[li];
        const lefts = BY_LINE[li]!.map((t) => {
          const el = tokenEls.current[FLAT.indexOf(t)];
          return el ? el.offsetLeft : 0;
        });
        return { full: track ? track.offsetWidth : 0, lefts };
      });
      setMetrics((prev) => {
        const same =
          prev &&
          prev.fs === fs &&
          prev.lines.every(
            (p, i) =>
              p.full === lines[i]!.full &&
              p.lefts.every((v, j) => v === lines[i]!.lefts[j]),
          );
        return same ? prev : { fs, lines };
      });
    };
    const ro = new ResizeObserver(measure);
    ro.observe(h1);
    const fonts = document.fonts;
    void fonts?.ready.then(measure);
    fonts?.addEventListener?.("loadingdone", measure);
    return () => {
      ro.disconnect();
      fonts?.removeEventListener?.("loadingdone", measure);
    };
  }, []);

  // the timeline starts once there is something to animate
  const ready = metrics !== null;
  useEffect(() => {
    if (!ready) return;
    // The clock is the sum of frame times, each capped. If the page stalls, the animation
    // pauses with it and carries on from the same letter; it never jumps ahead to catch up.
    let clock = 0;
    let prev = performance.now();
    let raf = 0;
    let last = -1;
    let fired = false;
    let settle: ReturnType<typeof setTimeout> | undefined;
    const tick = (now: number) => {
      clock += Math.min((now - prev) / 1000, 0.04);
      prev = now;
      const want = Math.min(TOTAL, Math.max(0, Math.floor((clock - START) / STEP) + 1));
      // at most two letters per frame, even if the clock moved a lot
      const r = last < 0 ? want : Math.min(want, last + 2);
      if (r !== last) {
        last = r;
        setRevealed(r);
      }
      if (!fired && r >= TOTAL * 0.7) {
        fired = true;
        progress.current?.();
      }
      if (r < TOTAL) raf = requestAnimationFrame(tick);
      else if (!settle) settle = setTimeout(() => setSettled(true), 700);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      if (settle) clearTimeout(settle);
    };
  }, [ready]);

  const left = iconsLeft(revealed);
  const done = revealed >= TOTAL;

  /** Where the typed text of a line ends, in px, for `r` letters revealed. */
  const edgeOf = (line: number, r: number): number => {
    if (!metrics) return 0;
    const m = metrics.lines[line]!;
    const next = BY_LINE[line]!.findIndex((t) => t.letter >= r);
    return next === -1 ? m.full : (m.lefts[next] ?? 0);
  };
  /** The line being typed when `r` letters are revealed. */
  const lineOf = (r: number): number =>
    FLAT.find((t) => t.letter === r)?.line ?? HEADLINE_LINES.length - 1;

  const fs = metrics?.fs ?? 40;
  const step = (ICON + GAP) * fs;
  const activeLine = done ? -1 : lineOf(revealed);

  return (
    <h1
      ref={h1Ref}
      className="mt-5 text-[clamp(30px,8.4vw,42px)] leading-[1.02] font-semibold tracking-[-0.045em] md:text-[clamp(40px,4.4vw,72px)]"
    >
      <span className="sr-only">{HEADLINE_TEXT}</span>
      <noscript>
        <style>{`.${styles.ch}{opacity:1!important;clip-path:none!important}.${styles.icon}{display:none!important}.${styles.word},.${styles.rise}{opacity:1!important;transform:none!important;filter:none!important}`}</style>
      </noscript>
      <span aria-hidden="true" className="block">
        {HEADLINE_LINES.map((l, li) => {
          const m = metrics?.lines[li];
          // the typed text plus the icons that trail it are one group, centred on the line
          const typed = li === activeLine ? edgeOf(li, revealed) : 0;
          const iconsW = left > 0 ? left * ICON * fs + (left - 1) * GAP * fs : 0;
          const groupW = typed + (typed > 0 && left > 0 ? LEAD * fs : 0) + iconsW;
          const shift = m && li === activeLine ? (m.full - groupW) / 2 : 0;
          const iconStart = typed + (typed > 0 ? LEAD * fs : 0);

          return (
            <span
              key={li}
              className={cn(styles.line, l.muted && "text-muted-foreground")}
            >
              <span
                ref={(el) => {
                  trackEls.current[li] = el;
                }}
                className={styles.track}
                style={{ transform: `translate3d(${shift.toFixed(2)}px,0,0)` }}
              >
                {BY_LINE[li]!.map((t) => {
                  const gi = FLAT.indexOf(t);
                  return (
                    <span
                      key={gi}
                      ref={(el) => {
                        tokenEls.current[gi] = el;
                      }}
                      className={styles.ch}
                      data-on={t.letter < revealed}
                    >
                      {t.token.kind === "mini"
                        ? mini
                        : t.token.ch === " "
                          ? " "
                          : t.token.ch}
                    </span>
                  );
                })}

                {metrics &&
                  !settled &&
                  ICONS.map((art, k) => {
                    const alive = k >= ICON_COUNT - left;
                    const dyingNow = !alive && revealed - DEATH[k]! < DYING_WINDOW;
                    if (!alive && !dyingNow) return null;
                    if (alive && li !== activeLine) return null;
                    if (!alive) {
                      // the consumed icon stays where it was and squashes into a stroke
                      const r = Math.max(0, DEATH[k]! - 1);
                      if (lineOf(r) !== li) return null;
                      const e = edgeOf(li, r);
                      const x = e + (e > 0 ? LEAD * fs : 0);
                      return (
                        <PixelIcon
                          key={k}
                          art={art}
                          index={k}
                          x={x}
                          intro={false}
                          dying
                        />
                      );
                    }
                    const slot = k - (ICON_COUNT - left);
                    return (
                      <PixelIcon
                        key={k}
                        art={art}
                        index={k}
                        x={iconStart + slot * step}
                        intro={revealed === 0}
                        dying={false}
                      />
                    );
                  })}
              </span>
            </span>
          );
        })}
      </span>
    </h1>
  );
}
