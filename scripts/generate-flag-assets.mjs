// Copies the supported flag SVGs from node_modules/country-flag-icons/3x2
// into public/flags/ so flags render as plain <img> assets instead of a
// lazy JS chunk. Run after `npm install` (or whenever the supported list in
// src/lib/countryFlags.ts changes):  node scripts/generate-flag-assets.mjs
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const libSource = fs.readFileSync(path.join(root, "src/lib/countryFlags.ts"), "utf8");
const listMatch = libSource.match(/SUPPORTED_FLAG_CODES\s*=\s*\[([\s\S]*?)\]/);
if (!listMatch) throw new Error("SUPPORTED_FLAG_CODES not found in src/lib/countryFlags.ts");
const codes = [...listMatch[1].matchAll(/"([A-Z]{2})"/g)].map((m) => m[1]);
if (codes.length === 0) throw new Error("No flag codes parsed");

const srcDir = path.join(root, "node_modules/country-flag-icons/3x2");
const outDir = path.join(root, "public/flags");
fs.mkdirSync(outDir, { recursive: true });

let copied = 0;
for (const code of codes) {
  const src = path.join(srcDir, `${code}.svg`);
  if (!fs.existsSync(src)) throw new Error(`Missing flag source: ${src}`);
  fs.copyFileSync(src, path.join(outDir, `${code}.svg`));
  copied++;
}
console.log(`Copied ${copied} flag SVGs to public/flags/`);
