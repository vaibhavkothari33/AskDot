import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { dotArt, dotMonoSvg, dotSvg, runs, type DotPose } from "@/lib/dot";

const POSES: DotPose[] = ["neutral", "blink", "thinking", "puzzled", "wave", "point"];

describe("Dot", () => {
  it("is a square icon with every row the same width", () => {
    const art = dotArt("neutral");
    expect(art).toHaveLength(16);
    expect(art.every((r) => r.length === 16)).toBe(true);
  });

  it("every pose is distinct, rectangular and fully outlined (nothing touches the edge)", () => {
    const seen = new Set(POSES.map((p) => dotArt(p).join("\n")));
    expect(seen.size).toBe(POSES.length);
    for (const pose of POSES) {
      const art = dotArt(pose);
      expect(new Set(art.map((r) => r.length)).size, pose).toBe(1);
      const edge = [art[0], art.at(-1), ...art.map((r) => r[0]! + r.at(-1)!)].join("");
      expect(edge, pose).not.toMatch(/[bw]/);
    }
  });

  it("has two eyes, and they flatten when blinking", () => {
    const eyes = (p: DotPose) => runs(dotArt(p), "w").length;
    expect(eyes("neutral")).toBe(10); // two eyes, five rows each
    expect(eyes("blink")).toBe(2);
  });

  it("the favicon file is exactly what the drawing produces", () => {
    const file = readFileSync("app/icon.svg", "utf8").replace(/\r\n/g, "\n");
    expect(file.trim()).toBe(dotSvg("neutral").trim());
  });

  it("the single-colour version follows the surrounding colour", () => {
    const svg = dotMonoSvg(28);
    expect(svg).toContain('fill="currentColor"');
    expect(svg).not.toMatch(/#[0-9a-f]{6}/i);
  });
});
