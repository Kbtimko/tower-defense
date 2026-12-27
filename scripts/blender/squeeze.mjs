// Palette-compresses the pilot sheets in place (toon art has few colours).
// Run once after pack.py: node scripts/blender/squeeze.mjs
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

const DIR = 'public/assets/sprites/pilot';
let before = 0, after = 0;
for (const f of readdirSync(DIR).filter(n => n.endsWith('.png'))) {
  const src = readFileSync(`${DIR}/${f}`);
  const out = await sharp(src).png({ palette: true, quality: 95, effort: 10, dither: 0.5 }).toBuffer();
  before += src.length; after += Math.min(src.length, out.length);
  if (out.length < src.length) writeFileSync(`${DIR}/${f}`, out);
}
console.log(`pilot sheets: ${(before / 1024).toFixed(0)} KB -> ${(after / 1024).toFixed(0)} KB`);
