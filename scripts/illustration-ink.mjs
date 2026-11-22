// Turns white-background line art into transparent "ink" (RGBA), cropped for use.
// Run from the repo root: node scripts/illustration-ink.mjs
// Uses `sharp` (installed with Next.js). Original files are never modified.
import { statSync } from "node:fs";
import sharp from "sharp";

const JOBS = [
  {
    src: "public/illustrations/crowd.png",
    out: "public/illustrations/crowd-floor.png",
    // Remove the drawn ground line and crop at it: the page supplies the floor
    // (the footer separator or a CSS border), so people stand directly on it.
    crop: "floor",
  },
  {
    src: "public/illustrations/knowledge.png",
    out: "public/illustrations/knowledge-ink.png",
    // Trim empty margins around the drawing, keep a little breathing room.
    crop: "trim",
    padding: 16,
    maxWidth: 900,
  },
];

// Ink colour #171717 (matches --foreground). Darkness becomes opacity; luminance at or
// above FLOOR (paper white and faint noise) becomes fully transparent.
const FLOOR = 235;

async function toInk(src) {
  const { data, info } = await sharp(src)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const out = Buffer.alloc(width * height * 4);
  for (let i = 0, j = 0; i < data.length; i += 3, j += 4) {
    const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    const a =
      lum >= FLOOR ? 0 : Math.min(255, Math.round(((FLOOR - lum) / FLOOR) * 255 * 1.15));
    out[j] = 0x17;
    out[j + 1] = 0x17;
    out[j + 2] = 0x17;
    out[j + 3] = a;
  }
  return { out, width, height };
}

function firstFullWidthRow(out, width, height) {
  for (let y = 0; y < height; y++) {
    let dark = 0;
    for (let x = 0; x < width; x++) if (out[(y * width + x) * 4 + 3] > 100) dark++;
    if (dark > width * 0.5) return y;
  }
  return height;
}

function inkBounds(out, width, height) {
  let minX = width,
    minY = height,
    maxX = 0,
    maxY = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (out[(y * width + x) * 4 + 3] > 40) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  return { minX, minY, maxX, maxY };
}

for (const job of JOBS) {
  const { out, width, height } = await toInk(job.src);
  let region = { left: 0, top: 0, width, height };

  if (job.crop === "floor") {
    region = { left: 0, top: 0, width, height: firstFullWidthRow(out, width, height) };
  } else if (job.crop === "trim") {
    const b = inkBounds(out, width, height);
    const pad = job.padding ?? 0;
    const left = Math.max(0, b.minX - pad);
    const top = Math.max(0, b.minY - pad);
    region = {
      left,
      top,
      width: Math.min(width, b.maxX + pad + 1) - left,
      height: Math.min(height, b.maxY + pad + 1) - top,
    };
  }

  let pipeline = sharp(out, { raw: { width, height, channels: 4 } }).extract(region);
  if (job.maxWidth && region.width > job.maxWidth)
    pipeline = pipeline.resize({ width: job.maxWidth });
  const info = await pipeline.png({ compressionLevel: 9 }).toFile(job.out);
  console.log(
    `wrote ${job.out} ${info.width}x${info.height} ${(statSync(job.out).size / 1024).toFixed(0)} KB`,
  );
}
