import { Dot } from "@/components/brand/dot";
import { PixelArt } from "@/components/ui/pixel-art";
import { DOT_COLORS } from "@/lib/dot";

/** A small pixel chevron, pointing right. */
const CHEVRON = ["bb...", ".bb..", "..bb.", "...bb", "..bb.", ".bb..", "bb..."];

function Arrows({ className, down }: { className?: string; down?: boolean }) {
  return (
    <span
      className={`flex items-center ${down ? "flex-col gap-1" : "gap-1.5"} ${className ?? ""}`}
    >
      {[0, 1, 2].map((i) => (
        <span key={i} className="signin-arrow" style={{ animationDelay: `${i * 0.18}s` }}>
          <PixelArt
            art={CHEVRON}
            colors={DOT_COLORS}
            className={down ? "w-2 rotate-90" : "w-2.5"}
          />
        </span>
      ))}
    </span>
  );
}

function Bubble() {
  return (
    <span className="border-border bg-surface relative rounded-full border px-3 py-1 text-xs font-medium whitespace-nowrap shadow-sm">
      Psst, here!
      <span
        className="border-border bg-surface absolute -bottom-[5px] left-1/2 size-2 -translate-x-1/2 rotate-45 border-r border-b"
        aria-hidden
      />
    </span>
  );
}

/**
 * Dot pointing at whatever it wraps (the sign-in button). Beside the button where the screen has
 * room, above it otherwise. Purely decorative: it takes no clicks and screen readers skip it.
 * Hovering the button makes Dot wave. Movement stops for people who prefer reduced motion.
 */
export function SignInPointer({ children }: { children: React.ReactNode }) {
  return (
    <div className="group/signin relative">
      {/* narrow screens: above, pointing down */}
      <div
        className="pointer-events-none mb-2 flex flex-col items-center gap-2 min-[1600px]:hidden"
        aria-hidden="true"
      >
        <Bubble />
        <Dot className="signin-bob w-14" blink />
        <Arrows down />
      </div>

      {/* wide screens: to the left, pointing right */}
      <div
        className="pointer-events-none absolute top-6 right-full mr-3 hidden -translate-y-1/2 items-center gap-2 min-[1600px]:flex"
        aria-hidden="true"
      >
        <span className="signin-bob relative flex flex-col items-center gap-2">
          <Bubble />
          <span className="relative w-20">
            <Dot
              pose="point"
              className="w-full transition-opacity group-has-[button:hover]/signin:opacity-0"
            />
            <Dot
              pose="wave"
              className="absolute inset-0 w-full opacity-0 transition-opacity group-has-[button:hover]/signin:opacity-100"
            />
          </span>
        </span>
        <Arrows className="mt-8" />
      </div>

      {children}
    </div>
  );
}
