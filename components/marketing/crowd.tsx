import Image from "next/image";
import { Reveal } from "@/components/motion/reveal";

export interface CrowdBubble {
  /** Horizontal position as a percentage of the illustration width. */
  x: number;
  text: string;
  /** Vertical stagger so bubbles don't sit in a rigid line. */
  raise?: boolean;
  /** Reveal stagger in ms. */
  delay?: number;
}

/**
 * Line-art crowd with real HTML speech bubbles on top (editable, accessible).
 * crowd-floor.png is the artwork as transparent ink (see docs); dark mode inverts it.
 */
export function Crowd({
  bubbles,
  className = "max-w-5xl",
  eager = false,
}: {
  bubbles: CrowdBubble[];
  className?: string;
  /** Load immediately (use when the illustration is above the fold). */
  eager?: boolean;
}) {
  return (
    <div className={`relative mx-auto w-full pt-20 sm:pt-24 ${className}`}>
      {bubbles.map((b) => (
        <div
          key={b.text}
          className={`absolute z-10 hidden -translate-x-1/2 md:block ${b.raise ? "top-2" : "top-10"}`}
          style={{ left: `${b.x}%` }}
        >
          <Reveal delay={b.delay ?? 0}>
            <p className="border-border bg-surface relative w-max max-w-[12rem] rounded-2xl border px-3.5 py-2 text-center text-[13px] leading-snug">
              {b.text}
              <span
                aria-hidden
                className="border-border bg-surface absolute top-full left-1/2 -mt-1.5 size-3 -translate-x-1/2 rotate-45 border-r border-b"
              />
            </p>
          </Reveal>
        </div>
      ))}
      <Image
        src="/illustrations/crowd-floor.png"
        alt="Illustration of small business owners, such as a baker, a florist and a plumber, standing with customers who hold phones"
        width={2172}
        height={632}
        sizes="(min-width: 1024px) 1024px, 100vw"
        loading={eager ? "eager" : "lazy"}
        className="block h-auto w-full dark:invert"
      />
    </div>
  );
}
