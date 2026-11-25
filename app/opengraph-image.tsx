import { ImageResponse } from "next/og";
import { productConfig } from "@/lib/config";
import { DOT_COLORS, dotArt, runs } from "@/lib/dot";

/** The picture shown when the site is shared on social networks and in chat apps. */
export const alt = `${productConfig.name}: add an AI assistant to your website in minutes`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const BOOKS = [
  { color: "#3978f6", x: 640, y: 110, rotate: -9, title: "Delivery" },
  { color: "#171717", x: 780, y: 60, rotate: 7, title: "Menu" },
  { color: "#e9c9a8", x: 920, y: 150, rotate: -5, title: "FAQ" },
  { color: "#5f8a6c", x: 700, y: 330, rotate: 8, title: "About" },
  { color: "#d9694a", x: 860, y: 350, rotate: -8, title: "Prices" },
  { color: "#1d3f94", x: 1000, y: 330, rotate: 6, title: "Cakes" },
];

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        position: "relative",
        background: "#f5f4f0",
        color: "#171717",
        fontFamily: "sans-serif",
      }}
    >
      {BOOKS.map((b) => (
        <div
          key={b.title}
          style={{
            position: "absolute",
            left: b.x,
            top: b.y,
            width: 150,
            height: 200,
            borderRadius: 10,
            background: b.color,
            transform: `rotate(${b.rotate}deg)`,
            display: "flex",
            alignItems: "flex-end",
            padding: 14,
            color: b.color === "#e9c9a8" ? "#171717" : "#ffffff",
            fontSize: 24,
            fontWeight: 700,
            boxShadow: "0 14px 30px rgba(58,44,28,0.25)",
          }}
        >
          {b.title}
        </div>
      ))}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "0 0 0 72px",
          width: 600,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            fontSize: 40,
            fontWeight: 700,
            marginBottom: 36,
          }}
        >
          <svg width="56" height="56" viewBox="0 0 16 16" style={{ marginRight: 14 }}>
            {(["k", "b", "w"] as const).flatMap((letter) =>
              runs(dotArt("neutral"), letter).map(([x, y, w]) => (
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
          {productConfig.name.toLowerCase()}
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            fontSize: 68,
            fontWeight: 700,
            lineHeight: 1.05,
            letterSpacing: -2,
          }}
        >
          <span>Add an AI assistant</span>
          <span>to your website</span>
          <span style={{ color: "#737373" }}>in minutes.</span>
        </div>
        <div style={{ display: "flex", fontSize: 28, color: "#737373", marginTop: 34 }}>
          Answers from your own content, with sources.
        </div>
      </div>
    </div>,
    size,
  );
}
