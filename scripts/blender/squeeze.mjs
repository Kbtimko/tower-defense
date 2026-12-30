// Palette-compresses freshly packed Blender sheets in place (toon art has few colours).
// Run once after packing, naming the folder, because squeezing twice loses quality:
//   node scripts/blender/squeeze.mjs units
//   node scripts/blender/squeeze.mjs enemies brute3d
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

const [folder, prefix = ''] = process.argv.slice(2);
if (!folder) throw new Error('usage: squeeze.mjs <folder under public/assets/sprites> [file prefix]');
const dir = `public/assets/sprites/${folder}`;
const files = readdirSync(dir).filter(n => n.endsWith('.png') && n.startsWith(prefix)).map(n => `${dir}/${n}`);
const sizes = await Promise.all(files.map(async f => {
  const src = readFileSync(f);
  const out = await sharp(src).png({ palette: true, quality: 95, effort: 10, dither: 0.5 }).toBuffer();
  if (out.length < src.length) writeFileSync(f, out);
  return [src.length, Math.min(src.length, out.length)];
}));
const kb = i => (sizes.reduce((n, s) => n + s[i], 0) / 1024).toFixed(0);
console.log(`${files.length} sheets: ${kb(0)} KB -> ${kb(1)} KB`);
