/**
 * Motion and layout for the hero's orbiting books. Pure functions with no DOM access, so the
 * maths can be tested: spring physics, an evenly spaced ring, and the target pose of every book
 * for each layout (orbit, grid, focus, filtered out).
 */

export const TAU = Math.PI * 2;

export const CHANNELS = ["x", "y", "z", "rx", "ry", "rz", "s", "o", "open"] as const;
export type Channel = (typeof CHANNELS)[number];
export type Pose = Record<Channel, number>;

export const STIFFNESS: Record<Channel, number> = {
  x: 120,
  y: 120,
  z: 140,
  rx: 160,
  ry: 160,
  rz: 120,
  s: 170,
  o: 90,
  open: 110,
};

export const DAMPING: Record<Channel, number> = {
  x: 17,
  y: 17,
  z: 20,
  rx: 18,
  ry: 18,
  rz: 15,
  s: 21,
  o: 19,
  open: 20,
};

export function makePose(over: Partial<Pose> = {}): Pose {
  return { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1, o: 1, open: 0, ...over };
}

const SUBSTEPS = 4;
const MAX_DT = 0.033;

/** Advances every channel one frame (semi-implicit Euler, four substeps). `dt` is in seconds. */
export function stepPose(p: Pose, v: Pose, target: Pose, dt: number): void {
  const h = Math.min(Math.max(dt, 0), MAX_DT) / SUBSTEPS;
  for (const ch of CHANNELS) {
    let pos = p[ch];
    let vel = v[ch];
    const k = STIFFNESS[ch];
    const c = DAMPING[ch];
    const t = target[ch];
    for (let i = 0; i < SUBSTEPS; i++) {
      vel += (k * (t - pos) - c * vel) * h;
      pos += vel * h;
    }
    p[ch] = pos;
    v[ch] = vel;
  }
}

/** True when a pose is at rest on its target (so a loop can stop). */
export function isSettled(p: Pose, v: Pose, target: Pose): boolean {
  return CHANNELS.every(
    (ch) => Math.abs(p[ch] - target[ch]) < 0.05 && Math.abs(v[ch]) < 0.05,
  );
}

// ---------- the ring ----------

export interface Ring {
  xs: Float64Array;
  ys: Float64Array;
  /** Distance along the ring to each sample. The last sample closes the loop. */
  cum: Float64Array;
  total: number;
  samples: number;
}

/**
 * A rounded rectangle (a superellipse with exponent .5 per axis) sampled densely. Books are
 * placed by distance along it, not by angle, so they stay evenly spaced on the straight edges
 * and the corners alike.
 */
export function buildRing(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  samples = 720,
  exponent = 0.5,
): Ring {
  const xs = new Float64Array(samples + 1);
  const ys = new Float64Array(samples + 1);
  const cum = new Float64Array(samples + 1);
  for (let i = 0; i < samples; i++) {
    const t = (i / samples) * TAU;
    const c = Math.cos(t);
    const s = Math.sin(t);
    xs[i] = cx + rx * Math.sign(c) * Math.abs(c) ** exponent;
    ys[i] = cy + ry * Math.sign(s) * Math.abs(s) ** exponent;
  }
  xs[samples] = xs[0]!;
  ys[samples] = ys[0]!;
  for (let i = 1; i <= samples; i++) {
    cum[i] = cum[i - 1]! + Math.hypot(xs[i]! - xs[i - 1]!, ys[i]! - ys[i - 1]!);
  }
  return { xs, ys, cum, total: cum[samples]!, samples };
}

/** Point at fraction `u` (0 to 1, wraps) of the ring's length. */
export function ringPoint(ring: Ring, u: number): { x: number; y: number } {
  const f = ((u % 1) + 1) % 1;
  const target = f * ring.total;
  let lo = 0;
  let hi = ring.samples;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (ring.cum[mid]! <= target) lo = mid;
    else hi = mid;
  }
  const span = ring.cum[hi]! - ring.cum[lo]!;
  const t = span > 0 ? (target - ring.cum[lo]!) / span : 0;
  return {
    x: ring.xs[lo]! + (ring.xs[hi]! - ring.xs[lo]!) * t,
    y: ring.ys[lo]! + (ring.ys[hi]! - ring.ys[lo]!) * t,
  };
}

// ---------- layout ----------

export type Mode = "orbit" | "grid";

export interface LayoutInput {
  W: number;
  H: number;
  BW: number;
  BH: number;
  mobile: boolean;
  mode: Mode;
  ring: Ring;
  /** Ring rotation in radians. */
  phase: number;
  /** Seconds, for the idle bobbing. */
  time: number;
  /** Which books match the current search and category. */
  active: boolean[];
  /** Per-book resting tilt (degrees) and depth seed (0 to 1). */
  tilts: number[];
  seeds: number[];
  /** Cursor inside the stage, in pixels, or null. */
  mouse: { x: number; y: number } | null;
  hover: number | null;
  focus: number | null;
  /** Target of the focused book's cover opening: 0 shut, about .92 open. */
  focusOpen: number;
  /** Off: no drift, bobbing, parallax or cursor tilt (reduced motion). */
  motion: boolean;
  /**
   * Half the size of the copy block in the middle of the stage. Orbiting books are kept out of
   * this rectangle so they never sit on the headline or the buttons. Null on phones, where the
   * books hug the screen edges and the copy is drawn above them.
   */
  avoid?: { hw: number; hh: number } | null;
}

export const FOCUS_OPEN = 0.92;

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const smooth = (t: number) => t * t * (3 - 2 * t);

export function gridColumns(mobile: boolean): number {
  return mobile ? 3 : 6;
}

export function gridScale(H: number, BH: number): number {
  return Math.min(0.7, (0.21 * H) / BH);
}

/**
 * Where a book starts before it is released at the headline. It starts at nearly full size,
 * not tiny: a book that grows has to be re-drawn at every size, which is what made the start of
 * the animation stutter. It fades in from behind the headline instead.
 */
export function introPose(W: number, H: number, tilt: number): Pose {
  return makePose({ x: W / 2, y: H * 0.46, z: -120, rz: tilt, s: 0.92, o: 0 });
}

/** Target pose of every book for the current state. */
export function layoutBooks(inp: LayoutInput): Pose[] {
  const { W, H, BW, BH, mobile, active, focus } = inp;
  const n = active.length;
  const m = inp.motion ? 1 : 0;
  const mx = inp.mouse ? clamp(inp.mouse.x / W, 0, 1) : 0.5;
  const my = inp.mouse ? clamp(inp.mouse.y / H, 0, 1) : 0.5;

  const rank: number[] = [];
  let count = 0;
  for (let i = 0; i < n; i++) rank[i] = active[i] ? count++ : -1;

  const out: Pose[] = [];
  for (let i = 0; i < n; i++) {
    const seed = inp.seeds[i] ?? 0.5;
    const tilt = inp.tilts[i] ?? 0;
    const depth = 0.6 + seed * 0.8;
    const hovered = inp.hover === i && focus === null;

    // books that do not match fall out of view
    if (!active[i]) {
      out.push(
        makePose({
          x: W * (0.2 + seed * 0.6),
          y: H + BH * 1.2,
          z: -60,
          rz: tilt + (i % 2 ? 40 : -40),
          s: 0.8,
          o: 0,
        }),
      );
      continue;
    }

    let pose: Pose;
    if (inp.mode === "grid") {
      const cols = gridColumns(mobile);
      const rows = Math.ceil(count / cols);
      const s = gridScale(H, BH);
      const row = Math.floor(rank[i]! / cols);
      const inRow = Math.min(cols, count - row * cols);
      const col = rank[i]! % cols;
      const cellW = BW * s * 1.2;
      const cellH = BH * s * 1.1;
      pose = makePose({
        x: W / 2 + (col - (inRow - 1) / 2) * cellW + (mx - 0.5) * -14 * depth * m,
        y: H * 0.74 + (row - (rows - 1) / 2) * cellH + (my - 0.5) * -10 * depth * m,
        z: 0,
        rx: (my - 0.5) * -10 * m,
        ry: (mx - 0.5) * 14 * m,
        rz: tilt * 0.25,
        s,
        o: 1,
      });
    } else {
      const u = inp.phase / TAU + rank[i]! / count;
      const pt = ringPoint(inp.ring, u);
      let x = pt.x;
      let y = pt.y;
      let s = 0.92 + seed * 0.16;

      // Books crossing the middle of the top or bottom edge would sit on the headline and the
      // buttons, so they rise out of view at the top and sink out of view at the bottom.
      const dx = Math.abs(x - W / 2);
      const zone = mobile ? 0.34 * W : Math.max(0.2 * W, 300);
      if (dx < zone) {
        const k = smooth(1 - dx / zone);
        const away = k * (0.17 * H + 0.35 * BH);
        y += y < H * 0.5 ? -away : away;
        s *= 1 - 0.25 * k;
      }

      // Keep the book's whole (tilted) outline out of the copy block. A book inside it is moved
      // straight away from the centre until it reaches the edge, so as the ring carries it round
      // it slides smoothly round the block instead of sticking to one side of it.
      if (inp.avoid) {
        const gap = 34;
        const ex = Math.min(
          inp.avoid.hw + (BW * s * 1.3) / 2 + gap,
          W / 2 + (BW * s * 0.35) / 2,
        );
        const ey = inp.avoid.hh + (BH * s * 1.15) / 2 + gap;
        const ddx = x - W / 2;
        let ddy = y - H / 2;
        if (Math.abs(ddx) < ex && Math.abs(ddy) < ey) {
          if (ddx === 0 && ddy === 0) ddy = -1;
          const k = Math.min(
            ex / Math.max(Math.abs(ddx), 1e-6),
            ey / Math.max(Math.abs(ddy), 1e-6),
          );
          x = W / 2 + ddx * k;
          y = H / 2 + ddy * k;
        }
      }

      x += (mx - 0.5) * -38 * depth * m;
      y += (my - 0.5) * -26 * depth * m + Math.sin(inp.time * 0.7 + i * 1.7) * 5 * m;

      // the cursor pushes nearby books aside
      if (inp.mouse && m) {
        const ddx = x - inp.mouse.x;
        const ddy = y - inp.mouse.y;
        const d = Math.hypot(ddx, ddy);
        const reach = 1.25 * BW;
        if (d > 0.01 && d < reach) {
          const push = (1 - d / reach) * 0.35 * BW;
          x += (ddx / d) * push;
          y += (ddy / d) * push;
        }
      }

      pose = makePose({
        x,
        y,
        z: (seed - 0.5) * 40,
        rx: (my - 0.5) * -16 * m,
        ry: (mx - 0.5) * 22 * m,
        rz: tilt + Math.sin(inp.time * 0.5 + i * 1.3) * 2 * m,
        s,
        o: 1,
      });
    }

    if (hovered) {
      pose.z = 70;
      pose.s *= 1.07;
      pose.rz *= 0.45;
      pose.open = 0.06;
    }
    out.push(pose);
  }

  if (focus !== null && out[focus] && active[focus]) {
    // everyone else flies outward from the centre and fades
    for (let i = 0; i < n; i++) {
      if (i === focus) continue;
      const p = out[i]!;
      const a = Math.atan2(p.y - H / 2, p.x - W / 2);
      p.x = W / 2 + Math.cos(a) * 0.62 * W;
      p.y = H / 2 + Math.sin(a) * 0.62 * H;
      p.o = 0;
      p.s = 0.7;
      p.open = 0;
      p.z = -80;
    }
    const s = mobile ? Math.min(1.7, (0.46 * H) / BH) : Math.min(1.6, (0.56 * H) / BH);
    const x = mobile ? W / 2 : Math.max(BW * s * 1.5 + 30, 0.53 * W - (BW * s) / 2 - 24);
    out[focus] = makePose({
      x: x + (mx - 0.5) * -10 * m,
      y: (mobile ? 0.34 : 0.5) * H + (my - 0.5) * -8 * m,
      z: 120,
      rx: (my - 0.5) * -6 * m,
      ry: -12 + (mx - 0.5) * 8 * m,
      rz: 0,
      s,
      o: 1,
      open: inp.focusOpen,
    });
  }
  return out;
}

/** Book sizes for a stage of this width, in pixels. */
export function bookSize(
  W: number,
  mobile: boolean,
  H?: number,
): { BW: number; BH: number; D: number } {
  // smaller on phones so the books peek in from the edges instead of covering the headline
  const byWidth = mobile ? Math.min(0.26 * W, 120) : clamp(0.128 * W, 130, 230);
  // on very wide screens the width alone would make books too big for the height
  const BW = H ? Math.min(byWidth, Math.max(110, 0.25 * H)) : byWidth;
  return { BW, BH: BW * 1.327, D: BW * 0.085 };
}

export function ringRadii(
  W: number,
  H: number,
  mobile: boolean,
): { cx: number; cy: number; rx: number; ry: number } {
  return mobile
    ? { cx: W / 2, cy: 0.52 * H, rx: 0.56 * W, ry: 0.42 * H }
    : { cx: W / 2, cy: 0.53 * H, rx: 0.42 * W, ry: 0.43 * H };
}
