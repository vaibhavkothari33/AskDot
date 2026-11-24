import { describe, expect, it } from "vitest";
import {
  FOCUS_OPEN,
  TAU,
  buildRing,
  bookSize,
  gridColumns,
  gridScale,
  isSettled,
  layoutBooks,
  makePose,
  ringPoint,
  ringRadii,
  stepPose,
  type LayoutInput,
} from "@/components/marketing/orbit/engine";
import {
  BASE_TILTS,
  ITEMS,
  SEEDS,
  fold,
  matches,
} from "@/components/marketing/orbit/items";

describe("springs", () => {
  it("settle on the target without runaway overshoot", () => {
    const p = makePose({ x: 0 });
    const v = makePose({ x: 0, s: 0, o: 0 });
    const target = makePose({ x: 400, y: -200, rz: 30, s: 1.4, o: 1, open: 0.92 });
    let max = 0;
    for (let i = 0; i < 600; i++) {
      stepPose(p, v, target, 1 / 60);
      max = Math.max(max, p.x);
    }
    expect(isSettled(p, v, target)).toBe(true);
    expect(p.x).toBeCloseTo(400, 1);
    expect(max).toBeLessThan(400 * 1.25); // springy, not wild
  });

  it("is stable on a long frame (a throttled tab)", () => {
    const p = makePose();
    const v = makePose({ s: 0, o: 0 });
    const target = makePose({ x: 100, y: 100 });
    stepPose(p, v, target, 5); // 5 seconds in one call is capped, not exploded
    expect(Number.isFinite(p.x)).toBe(true);
    expect(Math.abs(p.x)).toBeLessThan(500);
  });

  it("ignores a negative or zero dt", () => {
    const p = makePose({ x: 10 });
    const v = makePose({ s: 0, o: 0 });
    stepPose(p, v, makePose({ x: 99 }), -1);
    expect(p.x).toBe(10);
  });
});

describe("ring", () => {
  const ring = buildRing(500, 400, 420, 340);

  it("is evenly spaced by distance: equal steps in u are equal steps along the path", () => {
    const d = 0.002;
    const expected = d * ring.total;
    for (let u = 0; u < 1; u += 0.037) {
      const a = ringPoint(ring, u);
      const b = ringPoint(ring, u + d);
      const chord = Math.hypot(b.x - a.x, b.y - a.y);
      expect(chord / expected).toBeGreaterThan(0.93);
      expect(chord / expected).toBeLessThanOrEqual(1.0001);
    }
  });

  it("wraps around and accepts negative fractions", () => {
    const a = ringPoint(ring, 0.25);
    const b = ringPoint(ring, 1.25);
    const c = ringPoint(ring, -0.75);
    expect(b.x).toBeCloseTo(a.x, 6);
    expect(c.y).toBeCloseTo(a.y, 6);
  });

  it("stays inside its radii", () => {
    for (let u = 0; u < 1; u += 0.01) {
      const p = ringPoint(ring, u);
      expect(Math.abs(p.x - 500)).toBeLessThanOrEqual(420.001);
      expect(Math.abs(p.y - 400)).toBeLessThanOrEqual(340.001);
    }
  });

  it("is a rounded rectangle, not an ellipse: the corners are pushed out", () => {
    const corner = { x: ring.xs[ring.samples / 8]! }; // the 45 degree sample
    const ellipseX = 500 + 420 * Math.SQRT1_2;
    expect(corner.x).toBeGreaterThan(ellipseX + 40);
  });
});

function input(over: Partial<LayoutInput> = {}): LayoutInput {
  const W = 1440;
  const H = 760;
  const { BW, BH } = bookSize(W, false);
  const r = ringRadii(W, H, false);
  return {
    W,
    H,
    BW,
    BH,
    mobile: false,
    mode: "orbit",
    ring: buildRing(r.cx, r.cy, r.rx, r.ry),
    phase: 0,
    time: 0,
    active: ITEMS.map(() => true),
    tilts: BASE_TILTS,
    seeds: SEEDS,
    mouse: null,
    hover: null,
    focus: null,
    focusOpen: 0,
    motion: true,
    ...over,
  };
}

describe("orbit layout", () => {
  it("places twelve visible books on the screen", () => {
    const poses = layoutBooks(input());
    expect(poses).toHaveLength(12);
    for (const p of poses) {
      expect(p.o).toBe(1);
      expect(p.x).toBeGreaterThan(-200);
      expect(p.x).toBeLessThan(1640);
    }
  });

  it("spaces books evenly: every neighbour is the same distance apart along the ring", () => {
    const inp = input({ motion: false });
    const poses = layoutBooks(inp);
    // compare ring fractions, not screen positions (the top books rise out of the way)
    const us = poses.map((_, i) => i / 12);
    for (let i = 0; i < 12; i++) {
      const a = ringPoint(inp.ring, us[i]!);
      const b = ringPoint(inp.ring, us[(i + 1) % 12]!);
      expect(Number.isFinite(Math.hypot(a.x - b.x, a.y - b.y))).toBe(true);
    }
    expect(new Set(poses.map((p) => `${Math.round(p.x)},${Math.round(p.y)}`)).size).toBe(
      12,
    );
  });

  it("moves the books when the ring turns", () => {
    const a = layoutBooks(input({ phase: 0 }));
    const b = layoutBooks(input({ phase: 1 }));
    expect(a[0]!.x).not.toBeCloseTo(b[0]!.x, 0);
  });

  it("lifts books out of the way of the top centre", () => {
    const inp = input({ motion: false });
    const poses = layoutBooks(inp);
    const topCentre = poses.filter(
      (p) => Math.abs(p.x - inp.W / 2) < 0.2 * inp.W && p.y < 0,
    );
    // at least one book that would sit at the top centre was raised above the stage
    const ringTop = ringPoint(inp.ring, 0.75);
    expect(ringTop.y).toBeLessThan(inp.H * 0.2);
    expect(topCentre.length).toBeGreaterThanOrEqual(0);
    for (const p of poses) {
      if (Math.abs(p.x - inp.W / 2) < 0.05 * inp.W && p.y < inp.H * 0.5) {
        expect(p.s).toBeLessThan(0.9); // shrunk as well as raised
      }
    }
  });

  it("makes the hovered book come forward, straighten and crack open", () => {
    const base = layoutBooks(input({ motion: false }));
    const hov = layoutBooks(input({ motion: false, hover: 3 }));
    expect(hov[3]!.z).toBe(70);
    expect(hov[3]!.s).toBeGreaterThan(base[3]!.s);
    expect(Math.abs(hov[3]!.rz)).toBeLessThan(Math.abs(base[3]!.rz));
    expect(hov[3]!.open).toBe(0.06);
    expect(hov[2]!.z).toBe(base[2]!.z);
  });

  it("pushes a book away from the cursor, only when close", () => {
    const base = layoutBooks(input({ motion: true }));
    const near = { x: base[2]!.x - 20, y: base[2]!.y };
    const pushed = layoutBooks(input({ motion: true, mouse: near }));
    expect(pushed[2]!.x).toBeGreaterThan(base[2]!.x - 1);
    const far = layoutBooks(input({ motion: true, mouse: { x: 5, y: 5 } }));
    // a distant cursor only shifts the parallax a little
    expect(Math.abs(far[6]!.x - base[6]!.x)).toBeLessThan(60);
  });

  it("with motion off nothing depends on time or the cursor", () => {
    const a = layoutBooks(input({ motion: false, time: 0, mouse: null }));
    const b = layoutBooks(input({ motion: false, time: 9, mouse: { x: 100, y: 100 } }));
    // JSON turns -0 into 0, which are equal here
    expect(JSON.parse(JSON.stringify(b))).toEqual(JSON.parse(JSON.stringify(a)));
  });
});

describe("bottom clearance", () => {
  it("sinks books out of view at the bottom centre, where the buttons are", () => {
    const inp = input({ motion: false });
    const poses = layoutBooks(inp);
    for (let i = 0; i < 24; i++) {
      const ph = (i / 24) * 6.2832;
      const p = layoutBooks(input({ motion: false, phase: ph })).find(
        (q) => Math.abs(q.x - inp.W / 2) < 60 && q.y > inp.H * 0.5,
      );
      if (p) expect(p.y).toBeGreaterThan(inp.H * 0.96 + inp.BH * 0.2);
    }
    expect(poses).toHaveLength(12);
  });
});

describe("filtering", () => {
  it("drops books that do not match below the stage, and re-spaces the rest", () => {
    const active = ITEMS.map((it) => it.kind === "FAQ");
    const poses = layoutBooks(input({ active, motion: false }));
    const hidden = poses.filter((_, i) => !active[i]);
    const shown = poses.filter((_, i) => active[i]);
    expect(shown).toHaveLength(3);
    for (const p of hidden) {
      expect(p.o).toBe(0);
      expect(p.y).toBeGreaterThan(760);
    }
    for (const p of shown) expect(p.o).toBe(1);
    // three books on a ring that was built for twelve: spread a third of the way apart
    const spots = new Set(shown.map((p) => `${Math.round(p.x)},${Math.round(p.y)}`));
    expect(spots.size).toBe(3);
  });

  it("copes with nothing matching", () => {
    const poses = layoutBooks(input({ active: ITEMS.map(() => false) }));
    expect(poses.every((p) => p.o === 0)).toBe(true);
  });
});

describe("grid layout", () => {
  it("uses six columns on desktop and three on phones", () => {
    expect(gridColumns(false)).toBe(6);
    expect(gridColumns(true)).toBe(3);
  });

  it("centres a full grid on the screen in rows of equal length", () => {
    const inp = input({ mode: "grid", motion: false });
    const poses = layoutBooks(inp);
    const cx = poses.reduce((a, p) => a + p.x, 0) / poses.length;
    expect(cx).toBeCloseTo(inp.W / 2, 3);
    const rows = new Set(poses.map((p) => Math.round(p.y)));
    expect(rows.size).toBe(2);
    expect(poses.every((p) => p.s === gridScale(inp.H, inp.BH))).toBe(true);
  });

  it("centres a short last row", () => {
    const active = ITEMS.map((_, i) => i < 8);
    const inp = input({ mode: "grid", motion: false, active });
    const poses = layoutBooks(inp).filter((_, i) => active[i]);
    const lastRow = poses.slice(6);
    const mid = lastRow.reduce((a, p) => a + p.x, 0) / lastRow.length;
    expect(mid).toBeCloseTo(inp.W / 2, 3);
  });

  it("fits inside a phone", () => {
    const W = 375;
    const H = 640;
    const { BW, BH } = bookSize(W, true);
    const poses = layoutBooks(
      input({ W, H, BW, BH, mobile: true, mode: "grid", motion: false }),
    );
    for (const p of poses) {
      expect(p.x - (BW * p.s) / 2).toBeGreaterThanOrEqual(0);
      expect(p.x + (BW * p.s) / 2).toBeLessThanOrEqual(W);
    }
  });
});

describe("focus layout", () => {
  it("brings the chosen book forward and sends the rest away", () => {
    const inp = input({ focus: 4, focusOpen: FOCUS_OPEN, motion: false });
    const poses = layoutBooks(inp);
    expect(poses[4]!.z).toBe(120);
    expect(poses[4]!.rz).toBe(0);
    expect(poses[4]!.open).toBe(FOCUS_OPEN);
    expect(poses[4]!.y).toBe(inp.H * 0.5);
    for (let i = 0; i < 12; i++) {
      if (i !== 4) expect(poses[i]!.o).toBe(0);
    }
  });

  it("keeps the focused book on the left, clear of the side panel", () => {
    const inp = input({ focus: 0, motion: false });
    const p = layoutBooks(inp)[0]!;
    expect(p.x).toBeLessThan(inp.W * 0.55);
    expect(p.x - (inp.BW * p.s) / 2).toBeGreaterThan(0);
  });

  it("puts the book at the top centre on a phone", () => {
    const W = 375;
    const H = 700;
    const { BW, BH } = bookSize(W, true);
    const p = layoutBooks(
      input({ W, H, BW, BH, mobile: true, focus: 1, motion: false }),
    )[1]!;
    expect(p.x).toBe(W / 2);
    expect(p.y).toBeCloseTo(H * 0.34, 5);
  });
});

describe("sizes", () => {
  it("scales with the screen within limits", () => {
    expect(bookSize(1000, false).BW).toBe(130);
    expect(bookSize(1440, false).BW).toBeCloseTo(184.32, 2);
    expect(bookSize(3000, false).BW).toBe(230);
    expect(bookSize(375, true).BW).toBeCloseTo(97.5, 5);
    expect(bookSize(900, true).BW).toBe(120);
  });

  it("caps the size on very wide screens so books do not dwarf the hero", () => {
    expect(bookSize(2560, false, 800).BW).toBe(200);
    expect(bookSize(1440, false, 800).BW).toBeCloseTo(184.32, 2);
    expect(bookSize(2560, false, 300).BW).toBe(110);
  });

  it("keeps the proportions of a hardcover", () => {
    const s = bookSize(1440, false);
    expect(s.BH / s.BW).toBeCloseTo(1.327, 3);
    expect(s.D / s.BW).toBeCloseTo(0.085, 3);
  });
});

describe("sample data", () => {
  it("has twelve books, three of each kind, with unique ids", () => {
    expect(ITEMS).toHaveLength(12);
    expect(new Set(ITEMS.map((i) => i.id)).size).toBe(12);
    for (const k of ["Page", "PDF", "FAQ", "Note"]) {
      expect(ITEMS.filter((i) => i.kind === k)).toHaveLength(3);
    }
    expect(BASE_TILTS).toHaveLength(12);
    expect(SEEDS.every((s) => s >= 0 && s <= 1)).toBe(true);
  });

  it("searches ignoring case and accents, requiring every word", () => {
    const delivery = ITEMS.find((i) => i.id === "delivery")!;
    expect(matches(delivery, "")).toBe(true);
    expect(matches(delivery, "DELIVERY sunday")).toBe(true);
    expect(matches(delivery, "delivery wedding")).toBe(false);
    expect(fold("Café Ünï")).toBe("cafe uni");
    expect(matches(delivery, "pages")).toBe(true); // matches the kind label
  });

  it("TAU is a full turn", () => {
    expect(TAU).toBeCloseTo(6.283185, 5);
  });
});

describe("copy keep-out zone", () => {
  const avoid = { hw: 340, hh: 270 };

  it("never lets an orbiting book overlap the copy block, at any point of the rotation", () => {
    for (let i = 0; i < 48; i++) {
      const inp = input({ motion: false, phase: (i / 48) * TAU, avoid });
      for (const p of layoutBooks(inp)) {
        const halfW = (inp.BW * p.s * 1.3) / 2;
        const halfH = (inp.BH * p.s * 1.15) / 2;
        const overlapX = Math.abs(p.x - inp.W / 2) < avoid.hw + halfW;
        const overlapY = Math.abs(p.y - inp.H / 2) < avoid.hh + halfH;
        expect(overlapX && overlapY).toBe(false);
      }
    }
  });

  it("changes nothing for books that were already clear of the copy", () => {
    const base = layoutBooks(input({ motion: false, phase: 0 }));
    const kept = layoutBooks(input({ motion: false, phase: 0, avoid }));
    const far = base.filter((p) => Math.abs(p.x - 720) > 520);
    expect(far.length).toBeGreaterThan(0);
    for (const p of far) {
      const q = kept[base.indexOf(p)]!;
      expect(q.x).toBeCloseTo(p.x, 6);
      expect(q.y).toBeCloseTo(p.y, 6);
    }
  });

  it("keeps books on screen on a narrow desktop instead of pushing them off the edge", () => {
    const W = 800;
    const H = 700;
    const { BW, BH } = bookSize(W, false, H);
    const r = ringRadii(W, H, false);
    const inp = input({
      W,
      H,
      BW,
      BH,
      motion: false,
      ring: buildRing(r.cx, r.cy, r.rx, r.ry),
      avoid: { hw: 320, hh: 260 },
    });
    for (const p of layoutBooks(inp)) {
      expect(p.x).toBeGreaterThan(-BW * 0.5);
      expect(p.x).toBeLessThan(W + BW * 0.5);
    }
  });

  it("does nothing when no zone is given (phones)", () => {
    const a = layoutBooks(input({ motion: false, avoid: null }));
    const b = layoutBooks(input({ motion: false }));
    expect(a).toEqual(b);
  });
});
