import { PixelArt } from "@/components/ui/pixel-art";
import { DOT_COLORS, dotArt, type DotPose } from "@/lib/dot";
import { cn } from "@/lib/utils";

/**
 * The mascot. Decorative: whatever sits next to it carries the meaning.
 * `blink` makes the neutral pose close its eyes now and then (not for reduced motion).
 */
export function Dot({
  pose = "neutral",
  blink = false,
  className,
}: {
  pose?: DotPose;
  blink?: boolean;
  className?: string;
}) {
  if (!blink) {
    return <PixelArt art={dotArt(pose)} colors={DOT_COLORS} className={className} />;
  }
  return (
    <span className={cn("relative inline-block", className)} aria-hidden="true">
      <PixelArt
        art={dotArt("neutral")}
        colors={DOT_COLORS}
        className="dot-open size-full"
      />
      <PixelArt
        art={dotArt("blink")}
        colors={DOT_COLORS}
        className="dot-shut absolute inset-0 size-full"
      />
    </span>
  );
}
