// Bundles widget/src/index.ts into public/widget.js (one small file, no dependencies, no React).
// Run: node scripts/build-widget.mjs   (npm run dev and npm run build run it automatically)
import { statSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { readFileSync } from "node:fs";
import { build } from "esbuild";

const OUT = "public/widget.js";

await build({
  entryPoints: ["widget/src/index.ts"],
  outfile: OUT,
  bundle: true,
  minify: true,
  format: "iife",
  target: ["es2019"],
  legalComments: "none",
  logLevel: "warning",
});

const raw = statSync(OUT).size;
const gz = gzipSync(readFileSync(OUT)).length;
console.log(
  `widget.js ${(raw / 1024).toFixed(1)} KB (${(gz / 1024).toFixed(1)} KB gzipped)`,
);
