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
export function PixelSky({
  tone,
  columns = 40,
}: {
  tone: keyof typeof SKIES;
  /** Width of the drawing in pixels. Use more for wide banners. */
  columns?: number;
}) {
  const c = SKIES[tone];
  // a cloud for every 40 columns
  const clouds = Array.from({ length: Math.ceil(columns / 40) }, (_, i) => i * 40);
  // column heights of the two hills, left to right, in "pixels"
  const far = [9, 11, 14, 15, 14, 12, 9, 7, 6, 6, 7, 9, 11, 12, 11, 9, 8, 7, 6, 5];
  const near = [4, 4, 5, 6, 7, 7, 6, 5, 4, 3, 3, 3, 4, 4, 5, 5, 4, 3, 3, 3];
  return (
    <svg
      viewBox={`0 0 ${columns} 44`}
      preserveAspectRatio="xMidYMin slice"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className="absolute inset-0 h-full w-full"
    >
      <rect width={columns} height="44" fill={c.top} />
      {/* dithered fade towards the horizon */}
      {Array.from({ length: columns }, (_, x) => (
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
      {clouds.map((offset) => (
        <g key={offset} transform={`translate(${offset} 0)`}>
          <rect x="26" y="3" width="6" height="1" fill="#fffdf5" />
          <rect x="23" y="4" width="12" height="1" fill="#fffdf5" />
          <rect x="21" y="5" width="16" height="2" fill="#fffdf5" />
          <rect x="21" y="7" width="16" height="1" fill={c.cloud} />
          <rect x="24" y="8" width="5" height="1" fill={c.cloud} />
          <rect x="31" y="8" width="4" height="1" fill={c.cloud} />
        </g>
      ))}
      {Array.from({ length: Math.ceil(columns / 2) }, (_, i) => far[i % far.length]!).map(
        (h, i) => (
          <rect
            key={`f${i}`}
            x={i * 2}
            y={44 - h - 6}
            width="2.02"
            height={h + 6}
            fill={c.hill}
          />
        ),
      )}
      {Array.from(
        { length: Math.ceil(columns / 2) },
        (_, i) => near[i % near.length]!,
      ).map((h, i) => (
        <rect key={`n${i}`} x={i * 2} y={44 - h} width="2.02" height={h} fill={c.near} />
      ))}
    </svg>
  );
}
