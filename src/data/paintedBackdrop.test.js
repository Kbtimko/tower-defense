// @vitest-environment node
// On a painted map the game draws neither road nor pads, so a backdrop rendered from an older
// layout would send enemies over open ground. Check the shipped picture against the map data.
import { describe, it, expect } from 'vitest';
import sharp from 'sharp';
import { MAPS } from './maps.js';
import { PathManager } from '../systems/PathManager.js';

const W = 1280, H = 720;

async function load(map) {
  const file = `public/assets/backgrounds/${map.backgroundImage.replace(/\.png$/, '.webp')}`;
  const { data } = await sharp(file).resize(W, H, { fit: 'fill' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const px = (x, y) => { const i = (Math.round(y) * W + Math.round(x)) * 3; return [data[i], data[i + 1], data[i + 2]]; };
  return { px, light: (x, y) => { const [r, g, b] = px(x, y); return 0.3 * r + 0.59 * g + 0.11 * b; } };
}

describe.each(MAPS.filter(m => m.roadRenderer === 'painted').map(m => [m.id, m]))('painted backdrop of map %i', (_id, map) => {
  const pm = new PathManager(map.waypoints, map.towerSlots, W, H);

  it('has the pale road under the path, darker at its edges', async () => {
    const { light } = await load(map);
    let good = 0, all = 0, miss = 0, worst = 0;   // worst: longest stretch, in px, where the picture disagrees
    // Where a road crosses itself, the ground beside one stretch is the other stretch.
    const far = (x, y, i) => pm.path.every((q, j) => Math.abs(j - i) < 12 || Math.hypot(q.x - x, q.y - y) > 34);
    for (let i = 1; i < pm.path.length - 1; i++) {
      const p = pm.path[i], a = pm.path[i - 1], b = pm.path[i + 1];
      if (p.x < 110 || p.x > W - 80) continue;   // hive burrow and gate stand over the ends
      const d = Math.hypot(b.x - a.x, b.y - a.y), nx = -(b.y - a.y) / d, ny = (b.x - a.x) / d;
      const mid = (light(p.x, p.y) + light(p.x + nx * 8, p.y + ny * 8) + light(p.x - nx * 8, p.y - ny * 8)) / 3;
      all++;
      const edge = s => !far(p.x + s * nx, p.y + s * ny, i) || mid > light(p.x + s * nx, p.y + s * ny) + 12;
      if (edge(30) && edge(-30)) { good++; miss = 0; }
      else { miss += Math.hypot(p.x - a.x, p.y - a.y); worst = Math.max(worst, miss); }
    }
    expect(all).toBeGreaterThan(50);
    expect(good / all).toBeGreaterThan(0.9);
    // One moved bend is a small share of a long road, so the ratio alone lets it through.
    expect(worst, 'longest mismatched stretch, px').toBeLessThan(40);
  });

  it('has a pad with amber corner lights at every tower slot', async () => {
    const { px } = await load(map);
    pm.buildZones.forEach((z, i) => {
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        let amber = 0;
        for (let dx = 12; dx <= 30; dx++) for (let dy = 8; dy <= 24; dy++) {
          const [r, g, b] = px(z.cx + sx * dx, z.cy + sy * dy - 3);
          if (r > 200 && r - b > 90 && g > 110) amber++;
        }
        expect(amber, `pad ${i} corner ${sx},${sy}`).toBeGreaterThan(3);
      }
    });
  });
});
