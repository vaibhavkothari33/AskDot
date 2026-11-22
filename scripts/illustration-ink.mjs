// Turns the white-background line art into transparent "ink" (RGBA).
// Run from the repo root: node scripts/illustration-ink.mjs
// Uses `sharp` (installed with Next.js). The original file is not modified.
import { statSync } from "node:fs";
import sharp from "sharp";

const SRC = "public/illustrations/crowd.png";
const OUT = "public/illustrations/crowd-floor.png";

const { data, info } = await sharp(SRC)
  .removeAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });
const { width, height } = info;
const out = Buffer.alloc(width * height * 4);

// Ink colour #171717 (matches --foreground). Darkness becomes opacity; luminance at or
// above FLOOR (paper white and faint noise) becomes fully transparent.
const FLOOR = 235;
for (let i = 0, j = 0; i < data.length; i += 3, j += 4) {
  const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
  const a =
    lum >= FLOOR ? 0 : Math.min(255, Math.round(((FLOOR - lum) / FLOOR) * 255 * 1.15));
  out[j] = 0x17;
  out[j + 1] = 0x17;
  out[j + 2] = 0x17;
  out[j + 3] = a;
}

// Remove the drawn ground line: crop at its first row so the page supplies the floor
// (the footer separator or a CSS border). People then stand directly on that line.
let floor = height;
for (let y = 0; y < height; y++) {
  let dark = 0;
  for (let x = 0; x < width; x++) if (out[(y * width + x) * 4 + 3] > 100) dark++;
  if (dark > width * 0.5) {
    floor = y;
    break;
  }
}

await sharp(out, { raw: { width, height, channels: 4 } })
  .extract({ left: 0, top: 0, width, height: floor })
  .png({ compressionLevel: 9 })
  .toFile(OUT);
console.log(
  `wrote ${OUT} ${width}x${floor} ${(statSync(OUT).size / 1024).toFixed(0)} KB`,
);
