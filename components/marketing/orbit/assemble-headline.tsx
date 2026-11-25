import type { CSSProperties, ReactNode } from "react";
import { PIXEL_ICONS, PixelRects } from "@/components/ui/pixel-art";
import { cn } from "@/lib/utils";
import { styles } from "./styles";

/**
 * The hero headline: each word's place is first held by a pixel icon, then the icon floats up and
 * away while the word rises into place from below.
 *
 * Pure CSS (see orbit.css): only `transform` and `opacity` move, so the browser can animate it
 * off the main thread and it stays smooth while the books behind are being drawn. Nothing is
 * measured, nothing changes the layout, and without JavaScript it still plays.
 */

type Word = string | { mini: true };

const LINES: { words: Word[]; muted?: boolean }[] = [
  { words: ["Add", "an", "AI", "assistant"] },
  { words: ["to", "your", { mini: true }, "website"] },
  { words: ["in", "minutes."], muted: true },
];

export const HEADLINE_TEXT = "Add an AI assistant to your website in minutes.";

/** Position of each word in the whole headline, which sets when it takes its turn. */
const FIRST_INDEX = LINES.map((_, i) =>
  LINES.slice(0, i).reduce((n, l) => n + l.words.length, 0),
);

export function AssembleHeadline({ mini }: { mini: ReactNode }) {
  return (
    <div className="mt-5 text-[clamp(30px,8.4vw,42px)] leading-[1.02] font-semibold tracking-[-0.045em] md:text-[clamp(40px,4.4vw,72px)]">
      {/* The real heading: plain text for search engines and screen readers. The animated copy
          below is decoration only, so the heading is never split into pieces. */}
      <h1 className="sr-only">{HEADLINE_TEXT}</h1>
      <span aria-hidden="true" className="block">
        {LINES.map((line, li) => (
          <span
            key={li}
            className={cn(styles.line, line.muted && "text-muted-foreground")}
          >
            {line.words.map((word, wi) => {
              const i = FIRST_INDEX[li]! + wi;
              return (
                <span key={wi}>
                  {wi > 0 && " "}
                  <span className={styles.word} style={{ "--i": i } as CSSProperties}>
                    <span className={styles.clip}>
                      <span className={styles.rise}>
                        {typeof word === "string" ? word : mini}
                      </span>
                    </span>
                    <svg
                      viewBox="0 0 9 9"
                      shapeRendering="crispEdges"
                      className={styles.icon}
                    >
                      <PixelRects art={PIXEL_ICONS[i % PIXEL_ICONS.length]!} />
                    </svg>
                  </span>
                </span>
              );
            })}
          </span>
        ))}
      </span>
    </div>
  );
}
