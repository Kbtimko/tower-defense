"""Cannon tower, tiers 1-3. The base stands still; the turret turns to 16 real
headings and the barrel recoils along its own axis."""
import sys, os, math
sys.path.insert(0, os.path.dirname(__file__))
from lastlight import *

A = args(); OUT = A.get('out', '/tmp/cannon'); ONLY = A.get('only')
HEADINGS = 16
# Barrel travel per frame: rest, kick, hold, two settling frames.
RECOIL = [0, 1, .8, .45, .15]


def build(tier):
    from lastlight import _mats
    _mats.clear()
    reset(cell=192, px_per_unit=56, foot_px=26)
    hull = toon('hull', '#2f8a90'); steel = toon('steel', '#8d9cab'); dark = toon('dark', '#3a4658')
    trim = toon('trim', '#e0a23a'); ember = glow('ember', '#ff7a2f', 1.5); hot = glow('hot', '#ffd27a', 1.4)
    # Base: grows a step and gains buttresses with each tier.
    r = .86 + .07 * tier
    cone('foot', dark, (0, 0, .10), r, r * .94, .20, verts=8, bevel=.03, smooth=False, rot=(0, 0, 22.5))
    cone('deck', steel, (0, 0, .27), r * .84, r * .76, .16, verts=8, bevel=.03, smooth=False, rot=(0, 0, 22.5))
    for k in range(4 if tier < 3 else 8):
        a = math.tau * k / (4 if tier < 3 else 8) + math.pi / 4
        box(f'bolt{k}', trim if tier > 1 else dark, (math.cos(a) * r * .86, math.sin(a) * r * .86, .22),
            (.20, .24, .26 + .08 * tier), rot=(0, 0, math.degrees(a)))
    tur = empty('turret', None, (0, 0, .34)); gun = empty('gun', tur, (0, 0, .34 + .04 * tier))
    gun.rotation_euler = (0, math.radians(-9), 0)
    cone('ring', dark, (0, 0, .03), .58, .54, .12, tur, verts=24)
    slide = empty('slide', gun)

    def barrel(tag, y, z, rad, length):
        cone(f'br{tag}', steel, (.18 + length / 2, y, z), rad * 1.0, rad * .84, length, slide, rot=(0, 90, 0), verts=20)
        cone(f'muz{tag}', dark, (.18 + length, y, z), rad * 1.18, rad * 1.22, .20, slide, rot=(0, 90, 0), verts=20)
        cone(f'bore{tag}', ember, (.18 + length + .105, y, z), rad * .82, rad * .82, .02, slide, rot=(0, 90, 0), verts=20, ink=0)
        cone(f'band{tag}', trim, (.18 + length * .45, y, z), rad * 1.08, rad * 1.06, .10, slide, rot=(0, 90, 0), verts=20)

    if tier == 1:      # stubby mortar: one fat barrel, open cheeks
        ball('breech', hull, (-.12, 0, .10), (.42, .38, .36), gun)
        barrel('', 0, .10, .25, .62)
        for s in (1, -1): box(f'cheek{s}', hull, (.02, s * .43, .02), (.56, .13, .46), tur, bevel=.05).location.z += .26
    elif tier == 2:    # armoured howitzer: long barrel, gun shield, ammo drum
        box('house', hull, (-.16, 0, .12), (.72, .70, .50), gun, bevel=.10)
        barrel('', 0, .12, .25, 1.0)
        box('shieldL', hull, (.24, .36, .16), (.10, .36, .66), gun, rot=(0, -12, 24), bevel=.03)
        box('shieldR', hull, (.24, -.36, .16), (.10, .36, .66), gun, rot=(0, -12, -24), bevel=.03)
        cone('drum', trim, (-.26, .50, .10), .25, .25, .34, gun, rot=(90, 0, 0), verts=16)
        box('hatch', dark, (-.24, 0, .40), (.34, .34, .10), gun, bevel=.03)
    else:              # siege battery: twin barrels, stacked armour, burning vents
        box('house', hull, (-.20, 0, .14), (.86, .98, .56), gun, bevel=.12)
        box('crest', trim, (-.16, 0, .47), (.60, .24, .16), gun, bevel=.05)
        for s in (1, -1):
            barrel(str(s), s * .27, .14, .22, 1.02)
            box(f'pauld{s}', hull, (-.12, s * .60, .22), (.70, .20, .62), gun, rot=(s * -12, 0, 0), bevel=.06)
            cone(f'stack{s}', dark, (-.52, s * .28, .58), .13, .10, .52, gun, rot=(0, -16, 0), verts=12)
            cone(f'fire{s}', hot, (-.592, s * .28, .84), .08, .08, .02, gun, rot=(0, -16, 0), verts=12, ink=0)
            box(f'vent{s}', ember, (-.12, s * .715, .26), (.40, .02, .12), gun, rot=(s * -12, 0, 0), ink=0, bevel=0)
    return tur, slide, gun


for tier in (1, 2, 3):
    tur, slide, gun = build(tier)
    for h in range(HEADINGS):
        tur.rotation_euler = (0, 0, math.tau * h / HEADINGS)
        for f, k in enumerate(RECOIL):
            if ONLY and f'{tier}_{h}_{f}' not in ONLY.split(','): continue
            slide.location.x = -.24 * k; tur.location.x = 0
            gun.rotation_euler = (0, math.radians(-9 - 5 * k), 0)
            shoot(f'{OUT}/t{tier}_{h:02d}_{f}.png')
