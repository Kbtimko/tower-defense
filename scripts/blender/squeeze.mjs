// Palette-compresses the Blender sheets in place (toon art has few colours).
// Run once after packing: node scripts/blender/squeeze.mjs
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

const DIRS = ['public/assets/sprites/towers', 'public/assets/sprites/enemies'];
const files = DIRS.flatMap(d => readdirSync(d).filter(n => n.endsWith('.png') && (d.endsWith('towers') || n.startsWith('brute3d'))).map(n => `${d}/${n}`));
let before = 0, after = 0;
for (const f of files) {
  const src = readFileSync(f);
  const out = await sharp(src).png({ palette: true, quality: 95, effort: 10, dither: 0.5 }).toBuffer();
  before += src.length; after += Math.min(src.length, out.length);
  if (out.length < src.length) writeFileSync(f, out);
}
console.log(`sheets: ${(before / 1024).toFixed(0)} KB -> ${(after / 1024).toFixed(0)} KB`);
