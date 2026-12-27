// Visual style per map ID. Every theme renders its tower slots as a "ringed
// emplacement" — a cleared platform ringed by themed studs with a build marker
// — so the buildable set reads clearly on open terrain. Only the palette differs.
const STYLE_BY_MAP = {
  0: 'rocky_outcrop',
  1: 'rocky_outcrop',
  2: 'rocky_outcrop',
  5: 'rocky_outcrop',
  3: 'metal_grille',
  6: 'metal_grille',
  4: 'debris_pad',
  7: 'debris_pad',
  8: 'organic_disc',
  9: 'scorched_pad',
};

// Palette fields: pad (cleared platform), padEdge (inner rim), stud (ring
// element), studSeam (stud shadow/seam), marker (centered "+" build glyph).
const PALETTES = {
  // Sandbagged dirt emplacement (planet / rocky surfaces).
  rocky_outcrop: { pad: 0x7a5c3a, padEdge: 0x4a3824, stud: 0xc9ad7e, studSeam: 0x4a3a24, marker: 0xefdcab },
  // Bolted steel deck hardpoint (station).
  metal_grille:  { pad: 0x39424c, padEdge: 0x1c2228, stud: 0x8aa6bc, studSeam: 0x20272e, marker: 0x9fe0ff },
  // Clamped rock mining pad (open space / asteroids).
  debris_pad:    { pad: 0x3a3026, padEdge: 0x1e1814, stud: 0xb8956a, studSeam: 0x2a2018, marker: 0xffc070 },
  // Bioluminescent nest socket (organic homeworld).
  organic_disc:  { pad: 0x123a34, padEdge: 0x06201c, stud: 0x2fd0a0, studSeam: 0x0a2a24, marker: 0xff8af0 },
  // Basalt platform ringed by magma studs (volcanic).
  scorched_pad:  { pad: 0x2a1d18, padEdge: 0x120a08, stud: 0xff7a30, studSeam: 0x3a1408, marker: 0xffd060 },
};

const TWO_PI = Math.PI * 2;

// Rim alpha once a tower is seated. The pad keeps a shadow and a disc so the
// tower reads as standing on something, but the rim drops back so it stops
// competing with the sprite for attention.
const OCCUPIED_EDGE_ALPHA = 0.35;
const EMPTY_EDGE_ALPHA = 0.8;

export function PLATFORM_STYLE_FOR_MAP(mapId) {
  return STYLE_BY_MAP[mapId] ?? 'rocky_outcrop';
}

/**
 * Render every tower slot as a themed ringed emplacement. Empty slots get the
 * full treatment — stud ring and a centered "+" build marker; occupied slots
 * get shadow + disc + a faint rim only, so the tower reads clearly on top.
 *
 * @param {Phaser.GameObjects.Graphics} gfx
 * @param {{cx:number,cy:number,radius:number,occupied:boolean}[]} slots
 * @param {number} mapId
 */
export function renderPlatforms(gfx, slots, mapId) {
  if (!slots || slots.length === 0) return;
  const pal = PALETTES[PLATFORM_STYLE_FOR_MAP(mapId)];
  for (const slot of slots) {
    drawEmplacementPad(gfx, slot, pal);
  }
}

// Pads that are part of the backdrop only need the build mark, lying on the pad
// (flattened like the camera sees it); a built pad needs nothing.
export function renderPadMarkers(gfx, slots) {
  gfx.lineStyle(3.5, 0xffc861, 0.95);
  for (const { cx, cy, occupied } of slots ?? []) {
    if (occupied) continue;
    gfx.lineBetween(cx - 7, cy - 3, cx + 7, cy - 3);
    gfx.lineBetween(cx, cy - 8.4, cx, cy + 2.4);
  }
}

// Ringed emplacement: a cleared platform ringed by themed studs + build marker.
// Occupied slots drop the studs and the marker — both are build affordances
// with nothing left to afford once a tower sits there.
function drawEmplacementPad(gfx, slot, pal) {
  const { cx, cy, radius: r } = slot;
  const occupied = !!slot.occupied;
  // Drop shadow
  gfx.fillStyle(0x000000, 0.40);
  gfx.fillCircle(cx + 1, cy + 2, r + 2);
  // Cleared platform
  gfx.fillStyle(pal.pad, 1);
  gfx.fillCircle(cx, cy, r * 0.82);
  gfx.lineStyle(1.5, pal.padEdge, occupied ? OCCUPIED_EDGE_ALPHA : EMPTY_EDGE_ALPHA);
  gfx.strokeCircle(cx, cy, r * 0.80);
  if (occupied) return;
  // Stud ring around the rim
  const studs = 11;
  const sr = r * 0.30;
  for (let i = 0; i < studs; i++) {
    const a = (i / studs) * TWO_PI;
    const bx = cx + Math.cos(a) * r;
    const by = cy + Math.sin(a) * r;
    gfx.fillStyle(pal.studSeam, 1);
    gfx.fillCircle(bx, by, sr + 1.2);
    gfx.fillStyle(pal.stud, 1);
    gfx.fillCircle(bx, by, sr);
  }
  // Build marker
  gfx.lineStyle(3, pal.marker, 1);
  gfx.lineBetween(cx - r * 0.32, cy, cx + r * 0.32, cy);
  gfx.lineBetween(cx, cy - r * 0.32, cx, cy + r * 0.32);
}
