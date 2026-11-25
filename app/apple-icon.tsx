import { ImageResponse } from "next/og";
import { DOT_COLORS, dotArt, runs } from "@/lib/dot";

/** Home-screen icon on phones: Dot on a plain tile (iOS does not keep transparency). */
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  const art = dotArt("neutral");
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#f5f4f0",
      }}
    >
      <svg width="144" height="144" viewBox="0 0 16 16">
        {(["k", "b", "w"] as const).flatMap((letter) =>
          runs(art, letter).map(([x, y, w]) => (
            <rect
              key={`${letter}${x}-${y}`}
              x={x}
              y={y}
              width={w}
              height={1}
              fill={DOT_COLORS[letter]}
            />
          )),
        )}
      </svg>
    </div>,
    size,
  );
}
