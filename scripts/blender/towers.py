"""Every tower weapon, T1 to T4B, for the one shared platform.

blender -b --factory-startup -P scripts/blender/towers.py -- --out DIR [--type ice] [--tier t3] [--preview 1]
Aiming weapons point along +X. Static ones face the camera (-Y). z=0 is the platform's deck.
Preview renders one frame per look with the platform in shot.
"""
import sys, os, math, json
sys.path.insert(0, os.path.dirname(__file__))
from lastlight import *
import lastlight

A = args(); OUT = A.get('out', '/tmp/towers'); PREVIEW = 'preview' in A
CELL, PPU, FOOT = 256, 56, 40   # px at 2x; game px are half
DECK = .34
TIERS = ('t1', 't2', 't3', 't4a', 't4b')
HEADINGS = range(-4, 5)         # x 22.5 degrees: down, through right, to up
KICK = [0, 1, .4]               # rest, then the two attack frames
IDLE_N = 6
# How much each weapon fills the platform.
SIZE = dict(archer=1.25, cannon=1.04, sniper=1.18, mage=1.28, ice=1.24, barracks=1.08)
AIMING = ('archer', 'cannon', 'sniper')


def mats():
    lastlight._mats.clear()
    return dict(
        hull=toon('hull', '#2f8a90'), steel=toon('steel', '#8d9cab'), dark=toon('dark', '#3a4658'),
        trim=toon('trim', '#e0a23a'), amber=glow('amber', '#ffc23d', 1.2), ember=glow('ember', '#ff7a2f', 1.5),
        red=glow('red', '#ff3355', 1.3), violet=glow('violet', '#dd3bff', 1.1), lilac=toon('lilac', '#b04be0'),
        ice=toon('ice', '#6fdcf2'), frost=toon('frost', '#c9f4ff'), cyan=glow('cyan', '#3ff0ff', 1.1),
        gold=toon('gold', '#ffcf4a'), blue=toon('blue', '#4f8fe0'), void=glow('void', '#141b2b'))


def platform(m):
    r = .93
    cone('foot', m['dark'], (0, 0, .10), r, r * .94, .20, verts=8, bevel=.03, smooth=False, rot=(0, 0, 22.5))
    cone('deck', m['steel'], (0, 0, .26), r * .86, r * .80, .16, verts=8, bevel=.03, smooth=False, rot=(0, 0, 22.5))
    cone('well', m['dark'], (0, 0, .335), r * .60, r * .60, .02, verts=8, smooth=False, rot=(0, 0, 22.5), ink=.015)
    for k in range(4):
        a = math.tau * k / 4 + math.pi / 4
        box(f'clamp{k}', m['trim'], (math.cos(a) * r * .84, math.sin(a) * r * .84, .22), (.20, .30, .28), rot=(0, 0, math.degrees(a)))


def tube(tag, mat, x0, x1, y, z, r0, r1, parent, verts=18, **k):
    """Cylinder along +X from x0 to x1."""
    return cone(tag, mat, ((x0 + x1) / 2, y, z), r0, r1, x1 - x0, parent, rot=(0, 90, 0), verts=verts, **k)


def crystal(tag, mat, loc, r, h, parent=None, rot=(0, 0, 0), ink=.028):
    """Six-sided shard standing on loc, thickest a third of the way up."""
    e = empty(tag, parent, loc); e.rotation_euler = [math.radians(a) for a in rot]
    cone(tag + 'a', mat, (0, 0, h * .15), r * .62, r, h * .30, e, verts=6, smooth=False, ink=ink)
    cone(tag + 'b', mat, (0, 0, h * .65), r, .01, h * .70, e, verts=6, smooth=False, ink=ink)
    return e


def ring(tag, mat, loc, R, r, parent=None, rot=(0, 0, 0), ink=.022):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=36, minor_segments=8)
    ob = bpy.context.object; ob.name = tag
    if parent: ob.parent = parent
    ob.location = loc; ob.rotation_euler = [math.radians(a) for a in rot]
    return finish(ob, mat, ink)


def rod(tag, mat, a, b, r, parent=None, r2=None, ink=.022):
    o = limb(tag, mat, r, r2 or r, parent, ink); span(o, a, b); return o


# --- Aiming weapons. Each returns (turret, muzzle (reach, height), pose(kick, frame)). ---

def mount(m, h, r=.40, hull='dark'):
    cone('ped', m[hull], (0, 0, DECK + h / 2), r, r * .74, h, verts=16)
    t = empty('turret', None, (0, 0, DECK + h))
    cone('race', m['steel'], (0, 0, .03), r * .92, r * .92, .10, t, verts=20)
    return t


def archer(m, t):
    i = TIERS.index(t)
    tur = mount(m, [.34, .40, .42, .42, .52][i], .36)
    gun = empty('gun', tur, (0, 0, .26)); slide = empty('slide', gun)
    strings = []

    def bow(tag, y, z, x, spread, sweep, thick):
        """Two limbs swept back from x, a string, and a bolt with a glowing head."""
        tips = []
        for s in (1, -1):
            mid = (x + .04, y + s * spread * .55, z); tip = (x - sweep, y + s * spread, z)
            rod(f'l{tag}{s}', m['hull'], (x, y + s * .06, z), mid, thick, gun, thick * .85)
            rod(f'm{tag}{s}', m['trim'], mid, tip, thick * .85, gun, thick * .5)
            tips.append(tip)
        ss = [rod(f's{tag}{s}', m['amber'], tips[s], (x - sweep, y, z), .022, gun, ink=0) for s in (0, 1)]
        bolt = empty(f'bolt{tag}', gun)
        tube(f'shaft{tag}', m['steel'], x - sweep, x + .34, y, z + .06, .035, .035, bolt, verts=8, ink=.018)
        tube(f'head{tag}', m['amber'], x + .34, x + .56, y, z + .06, .095, .005, bolt, verts=8, ink=.022)
        strings.append((ss, tips, (x, y, z, sweep), bolt))

    if t == 't1':
        box('stock', m['hull'], (-.05, 0, 0), (.90, .20, .18), gun); box('grip', m['dark'], (-.44, 0, .02), (.24, .30, .28), gun)
        bow('a', 0, .10, .30, .56, .30, .065); tip = .86
    elif t == 't2':
        box('stock', m['hull'], (-.05, 0, 0), (1.05, .26, .22), gun); box('grip', m['dark'], (-.48, 0, .04), (.30, .40, .36), gun)
        bow('a', 0, .13, .36, .74, .40, .08); tip = .92
        tube('scope', m['dark'], -.36, .10, 0, .38, .10, .12, gun); tube('lens', m['amber'], .10, .12, 0, .38, .095, .095, gun, ink=0)
    elif t == 't3':
        box('stock', m['hull'], (-.10, 0, 0), (.95, .62, .24), gun, bevel=.06); box('mag', m['trim'], (-.34, 0, .32), (.38, .50, .34), gun, bevel=.05)
        for k, y in enumerate((.24, 0, -.24)): bow(str(k), y, .14, .34 + (.10 if y == 0 else 0), .80 if y == 0 else .30, .42 if y == 0 else .3, .08 if y == 0 else .001)
        tip = .98
    elif t == 't4a':   # Volley: twin stacked bows feeding from a bolt rack
        for s in (1, -1):
            box(f'stock{s}', m['hull'], (-.05, s * .34, 0), (1.0, .28, .24), gun, bevel=.05)
            bow(str(s), s * .34, .14, .36, .50, .34, .085)
        box('bridge', m['dark'], (-.34, 0, .06), (.40, .80, .36), gun, bevel=.05)
        box('rack', m['hull'], (-.40, 0, .46), (.44, .86, .36), gun, rot=(0, -18, 0), bevel=.06)
        for y in (-.30, -.10, .10, .30): tube(f'spare{y}', m['amber'], -.24, -.08, y, .56, .07, .01, gun, verts=8)
        tip = .92
    else:              # Marksman: one long rail bow
        box('stock', m['hull'], (.05, 0, 0), (1.45, .24, .24), gun, bevel=.05); box('grip', m['dark'], (-.60, 0, .06), (.36, .44, .44), gun, bevel=.05)
        for s in (1, -1): box(f'rail{s}', m['steel'], (.42, s * .13, .12), (1.0, .06, .12), gun)
        bow('a', 0, .16, .62, .92, .56, .10); tip = 1.18
        tube('scope', m['dark'], -.52, .16, 0, .46, .12, .14, gun); tube('lens', m['amber'], .16, .18, 0, .46, .115, .115, gun, ink=0)
        for s in (1, -1): box(f'fin{s}', m['trim'], (-.62, s * .28, .30), (.30, .06, .42), gun, rot=(s * -20, 0, 0))

    def pose(k, f):
        gun.location.x = -.08 * k
        for ss, tips, (x, y, z, sweep), bolt in strings:
            nock = x - sweep - (.16 if k < .3 else -.10 * k)
            for o, p in zip(ss, tips): span(o, p, (nock, y, z))
            bolt.location.x = 0 if k < .3 else -9    # gone until reloaded
    return tur, (tip, [.34, .40, .42, .42, .52][i] + .40), pose


def cannon(m, t):
    tur = mount(m, .10, .60)
    rise = {'t1': 9, 't2': 9, 't3': 9, 't4a': 30, 't4b': 5}[t]
    gun = empty('gun', tur, (0, 0, .36)); slide = empty('slide', gun); spin = None

    def barrel(tag, y, z, rad, length):
        tube(f'br{tag}', m['steel'], .18, .18 + length, y, z, rad, rad * .84, slide, 20)
        tube(f'muz{tag}', m['dark'], .08 + length, .28 + length, y, z, rad * 1.18, rad * 1.22, slide, 20)
        tube(f'bore{tag}', m['ember'], .28 + length, .30 + length, y, z, rad * .84, rad * .84, slide, 20, ink=0)
        tube(f'band{tag}', m['trim'], .13 + length * .45, .23 + length * .45, y, z, rad * 1.08, rad * 1.06, slide, 20)

    if t == 't1':
        ball('breech', m['hull'], (-.12, 0, .10), (.42, .38, .36), gun); barrel('', 0, .10, .25, .60); tip = .9
        for s in (1, -1): box(f'cheek{s}', m['hull'], (.02, s * .43, .28), (.56, .13, .46), tur, bevel=.05)
    elif t == 't2':
        box('house', m['hull'], (-.16, 0, .12), (.72, .70, .50), gun, bevel=.10); barrel('', 0, .12, .25, .92); tip = 1.2
        for s in (1, -1): box(f'shield{s}', m['hull'], (.24, s * .36, .16), (.10, .36, .66), gun, rot=(0, -12, s * 24), bevel=.03)
        cone('drum', m['trim'], (-.26, .50, .10), .25, .25, .34, gun, rot=(90, 0, 0), verts=16)
        box('hatch', m['dark'], (-.24, 0, .40), (.34, .34, .10), gun, bevel=.03)
    elif t == 't3':
        box('house', m['hull'], (-.20, 0, .14), (.86, .98, .56), gun, bevel=.12); box('crest', m['trim'], (-.16, 0, .47), (.60, .24, .16), gun, bevel=.05); tip = 1.2
        for s in (1, -1):
            barrel(str(s), s * .27, .14, .22, .92)
            box(f'pauld{s}', m['hull'], (-.12, s * .60, .22), (.70, .20, .62), gun, rot=(s * -12, 0, 0), bevel=.06)
            cone(f'stack{s}', m['dark'], (-.52, s * .28, .58), .13, .10, .52, gun, rot=(0, -16, 0), verts=12)
            cone(f'fire{s}', m['ember'], (-.592, s * .28, .84), .08, .08, .02, gun, rot=(0, -16, 0), verts=12, ink=0)
    elif t == 't4a':   # Artillery: one enormous mortar, tilted at the sky
        ball('breech', m['hull'], (-.10, 0, .10), (.56, .52, .52), gun); barrel('', 0, .10, .40, .66); tip = .86
        for s in (1, -1):
            box(f'arm{s}', m['hull'], (-.02, s * .60, .40), (.66, .18, .80), tur, bevel=.08); box(f'cap{s}', m['trim'], (-.02, s * .60, .82), (.40, .22, .10), tur)
            tube(f'piston{s}', m['steel'], -.10, .50, s * .42, -.10, .08, .08, gun, 10)
        for k, y in enumerate((-.24, 0, .24)):
            cone(f'shell{k}', m['trim'], (-.74, y, .22), .11, .11, .34, tur, verts=12); cone(f'nose{k}', m['ember'], (-.74, y, .47), .11, .01, .18, tur, verts=12)
    else:              # Rapid Cannon: six-barrel rotary
        box('house', m['hull'], (-.26, 0, .16), (.74, .64, .58), gun, bevel=.12); spin = empty('spin', slide, (0, 0, .16)); tip = 1.18
        tube('hub', m['dark'], .08, .30, 0, .16, .34, .34, slide, 18); tube('core', m['dark'], .2, 1.08, 0, 0, .09, .09, spin, 10)
        for k in range(6):
            a = math.tau * k / 6; y, z = math.cos(a) * .21, math.sin(a) * .21
            tube(f'b{k}', m['steel'], .28, 1.16, y, z, .085, .085, spin, 10); tube(f'o{k}', m['ember'], 1.16, 1.18, y, z, .06, .06, spin, 10, ink=0)
        tube('clamp', m['trim'], .80, .92, 0, .16, .33, .33, slide, 18)
        for s in (1, -1): cone(f'drum{s}', m['trim'], (-.22, s * .52, .10), .30, .30, .28, gun, rot=(90, 0, 0), verts=16)

    def pose(k, f):
        slide.location.x = -.24 * k if not spin else -.08 * k
        gun.rotation_euler = (0, math.radians(-rise - 5 * k), 0)
        if spin: spin.rotation_euler = (math.radians(20 * f), 0, 0)
    a = math.radians(rise)
    return tur, (tip * math.cos(a), .46 + tip * math.sin(a) + .10), pose


def sniper(m, t):
    h = {'t1': .44, 't2': .48, 't3': .52, 't4a': .56, 't4b': .44}[t]
    for k in range(3):   # tripod, so it never reads as a cannon
        a = math.tau * k / 3 + math.pi / 2
        rod(f'leg{k}', m['dark'], (math.cos(a) * .52, math.sin(a) * .52, DECK + .02), (0, 0, DECK + h), .075, r2=.06)
    tur = empty('turret', None, (0, 0, DECK + h)); cone('head', m['steel'], (0, 0, .02), .22, .20, .14, tur, verts=16)
    gun = empty('gun', tur, (0, 0, .22)); slide = empty('slide', gun)

    def scope(x, z, r, l):
        tube('scope', m['dark'], x, x + l, 0, z, r, r * 1.2, gun); tube('eye', m['red'], x + l, x + l + .02, 0, z, r * 1.0, r * 1.0, gun, ink=0)
        cone('dot', m['red'], (x + l * .5, 0, z + r + .02), r * .6, r * .6, .03, gun, verts=12, ink=0)
    if t == 't1':
        box('body', m['hull'], (-.18, 0, 0), (.62, .22, .24), gun); tube('br', m['steel'], .10, 1.10, 0, .02, .06, .05, slide, 12); scope(-.24, .24, .08, .30); tip = 1.1
    elif t == 't2':
        box('body', m['hull'], (-.20, 0, 0), (.72, .28, .30), gun, bevel=.05); tube('br', m['steel'], .14, 1.26, 0, .02, .075, .06, slide, 12)
        tube('brake', m['dark'], 1.18, 1.40, 0, .02, .12, .12, slide, 12); box('butt', m['dark'], (-.66, 0, -.02), (.28, .18, .30), gun); scope(-.34, .30, .11, .44); tip = 1.4
    elif t == 't3':
        box('body', m['hull'], (-.22, 0, .02), (.80, .40, .38), gun, bevel=.07); tube('br', m['steel'], .14, 1.34, 0, .02, .085, .07, slide, 12)
        for s in (1, -1): box(f'rail{s}', m['hull'], (.62, s * .13, .02), (.86, .07, .16), slide); box(f'fin{s}', m['trim'], (-.52, s * .30, .16), (.42, .07, .34), gun, rot=(s * -24, 0, 0))
        tube('brake', m['dark'], 1.26, 1.50, 0, .02, .14, .14, slide, 12); ball('orb', m['dark'], (-.18, 0, .36), (.22, .22, .20), gun); tube('eye', m['red'], .0, .05, 0, .38, .12, .10, gun, ink=.02); tip = 1.5
    elif t == 't4a':   # Assassin: split rail with a red charge line under a dark cowl
        for s in (1, -1): box(f'rail{s}', m['dark'], (.72, s * .12, .04), (1.72, .10, .22), slide, bevel=.04)
        box('charge', m['red'], (.74, 0, .06), (1.60, .10, .10), slide, ink=0, bevel=0)
        cone('cowl', m['dark'], (-.24, 0, .10), .44, .10, .62, gun, rot=(0, 72, 0), verts=6, smooth=False)
        box('body', m['hull'], (-.30, 0, -.04), (.66, .40, .30), gun, bevel=.06); tube('eye', m['red'], .02, .06, 0, .34, .10, .08, gun, ink=.02)
        for s in (1, -1): box(f'cape{s}', m['dark'], (-.60, s * .28, .06), (.62, .06, .40), gun, rot=(s * 26, 0, s * 14))
        tip = 1.58
    else:              # Rapid Fire: twin short barrels and a big drum
        box('body', m['hull'], (-.16, 0, .04), (.72, .56, .40), gun, bevel=.08); tip = 1.06
        for s in (1, -1): tube(f'br{s}', m['steel'], .14, .92, s * .16, .04, .075, .07, slide, 12); tube(f'brake{s}', m['dark'], .86, 1.06, s * .16, .04, .12, .12, slide, 12); tube(f'tip{s}', m['red'], 1.06, 1.08, s * .16, .04, .08, .08, slide, 12, ink=0)
        cone('drum', m['trim'], (-.16, 0, .40), .30, .30, .26, gun, verts=18); cone('lid', m['red'], (-.16, 0, .54), .14, .14, .02, gun, verts=18, ink=0)

    def pose(k, f):
        slide.location.x = -.20 * k; gun.location.x = -.05 * k; gun.rotation_euler = (0, math.radians(-3 * k), 0)
    return tur, (tip, h + .24), pose


# --- Static weapons. Each returns pose(phase 0..1, cast 0..1). ---

def mage(m, t):
    i = TIERS.index(t); H = [.62, .74, .92, .92, .92][i]
    cone('base', m['dark'], (0, 0, DECK + .10), .50, .42, .20, verts=12); cone('spire', m['hull'], (0, 0, DECK + .18 + H / 2), .30, .17, H, verts=8, smooth=False)
    cone('neck', m['trim'], (0, 0, DECK + .20 + H), .22, .24, .09, verts=16)
    n = [2, 3, 4, 4, 4][i]
    for k in range(n):
        a = math.tau * k / n + math.pi / n - math.pi / 2
        box(f'but{k}', m['hull'], (math.cos(a) * .36, math.sin(a) * .36, DECK + .28), (.26, .12, .40), rot=(0, 24, math.degrees(a)))
    top = DECK + H + [.52, .56, .62, .74, .60][i]; R = [.20, .23, .27, .36, .24][i]
    orb = empty('orb', None, (0, 0, top)); ball('o', m['lilac'], (0, 0, 0), (R, R, R), orb); ball('hot', m['violet'], (0, -R * .55, R * .30), (R * .55,) * 3, orb, ink=0)
    rings = []
    if i >= 1: rings.append(ring('r1', m['trim'], (0, 0, DECK + .20 + H * .55), .42, .045))
    if i >= 2: rings.append(ring('r2', m['violet'], (0, 0, DECK + .20 + H * .80), .34, .04))
    if i == 2 or t == 't4a':
        for k in range(3 if i == 2 else 4):
            c = 3 if i == 2 else 4; a = math.tau * k / c + math.pi / 4; s = 1 if i == 2 else 1.35
            p = lambda r, z: (math.cos(a) * r, math.sin(a) * r, DECK + H + z)
            rod(f'c{k}', m['hull'], p(.16, .16), p(.40 * s, .44 * s), .06); rod(f'd{k}', m['trim'], p(.40 * s, .44 * s), p(.30 * s, .86 * s), .05, r2=.02)
    sats = []
    if t == 't4a': sats = [ball(f'sat{k}', m['violet'], (0, 0, 0), (.09,) * 3) for k in range(3)]
    if t == 't4b':   # Frost Mage: ice crown around a violet heart
        for k in range(6):
            a = math.tau * k / 6 + .26; crystal(f'cr{k}', m['ice'] if k % 2 else m['frost'], (math.cos(a) * .22, math.sin(a) * .22, DECK + H + .20), .12, .78 if k % 2 else .56, rot=(-math.degrees(math.sin(a)) * .5, math.degrees(math.cos(a)) * .5, 0))
        for k in range(4): a = math.tau * k / 4; crystal(f'bs{k}', m['ice'], (math.cos(a) * .48, math.sin(a) * .48, DECK + .04), .12, .42)
        orb.location.z = top + .42

    z0 = orb.location.z
    def pose(p, c):
        w = math.tau * p; orb.location.z = z0 + .05 * math.sin(w) + .10 * c; orb.scale = (1 + .35 * c,) * 3
        for k, r in enumerate(rings): r.location.z = DECK + .20 + H * (.55 + .25 * k) + .05 * math.sin(w + 2 + k * 2) + .14 * c; r.rotation_euler = (.16 * math.sin(w + k), .16 * math.cos(w + k), 0); r.scale = (1 + .2 * c,) * 3
        for k, s in enumerate(sats): a = w / 3 + math.tau * k / 3; s.location = (math.cos(a) * .66, math.sin(a) * .66, top + .12 * math.sin(a * 2))
    return pose


def ice(m, t):
    i = TIERS.index(t); R = [.44, .50, .54, .60, .54][i]; H = [.36, .42, .46, .30, .46][i]
    cone('tank', m['dark'], (0, 0, DECK + H / 2), R, R * .82, H, verts=10, smooth=False); ring('col', m['steel'], (0, 0, DECK + H), R * .74, .06)
    for k in range([3, 4, 6, 6, 5][i]):
        a = math.tau * k / [3, 4, 6, 6, 5][i] - math.pi / 2
        box(f'win{k}', m['cyan'], (math.cos(a) * R * .93, math.sin(a) * R * .93, DECK + H * .5), (.06, .16, H * .5), rot=(0, 0, math.degrees(a)), ink=.03, bevel=0)
    top = DECK + H; core = empty('core', None, (0, 0, top)); sats = []
    def lean(tag, mat, a, r, h, w, tilt, z=0): return crystal(tag, m[mat], (math.cos(a) * r, math.sin(a) * r, z), w, h, core, rot=(-tilt * math.sin(a), tilt * math.cos(a), 0))
    if i >= 1:
        for s in (1, -1): rod(f'pipe{s}', m['hull'], (s * R * .9, -.10, DECK + .10), (s * R * .78, -.05, top + .14), .08); ball(f'elb{s}', m['trim'], (s * R * .78, -.05, top + .16), (.11,) * 3)
    if t == 't1': lean('m', 'ice', 0, 0, .74, .19, 0); lean('a', 'frost', -.5, .16, .42, .12, 24); lean('b', 'frost', -2.5, .16, .38, .11, 24)
    elif t == 't2':
        lean('m', 'ice', 0, 0, .96, .23, 0)
        for k in range(4): lean(f'a{k}', 'frost' if k % 2 else 'ice', math.tau * k / 4 - .8, .22, .54, .14, 26)
    elif t == 't3':
        lean('m', 'ice', 0, 0, 1.18, .27, 0)
        for k in range(6): lean(f'a{k}', 'frost' if k % 2 else 'ice', math.tau * k / 6 - .8, .26, .56, .14, 30)
        sats = [crystal(f'sat{k}', m['frost'], (0, 0, 0), .10, .32) for k in range(3)]
    elif t == 't4a':   # Permafrost: a glacier that swallowed the machine
        lean('m', 'ice', 0, 0, 1.34, .42, 0); lean('n', 'frost', -.6, .34, 1.0, .28, 7); lean('o', 'ice', -2.4, .36, .84, .27, 9); lean('p', 'frost', 1.6, .30, .92, .26, 6)
        for k in range(7): a = math.tau * k / 7 - .4; lean(f'f{k}', 'frost' if k % 2 else 'ice', a, .58, .40, .19, 16, -H * .75)
    else:              # Shatter: a burst frozen mid-explosion
        ball('heart', m['cyan'], (0, 0, .34), (.24,) * 3, core)
        for k in range(9):
            a = math.tau * k / 9 - .3; lean(f's{k}', 'ice' if k % 2 else 'frost', a, .10, .92 if k % 2 else .70, .13, 62 if k % 2 else 34, .30)
        lean('up', 'ice', 0, 0, .96, .15, 0, .34)

    def pose(p, c):
        w = math.tau * p; s = 1 + .02 * math.sin(w) + .16 * c; core.scale = (s, s, s + .06 * c)
        for k, o in enumerate(sats): a = w / 3 + math.tau * k / 3; o.location = (math.cos(a) * .62, math.sin(a) * .62, top + .44 + .06 * math.sin(w + k)); o.scale = (1 + .4 * c,) * 3
    return pose


def barracks(m, t):
    i = TIERS.index(t); flags = []; lamps = []
    W, D, H = [(.86, .74, .50), (1.0, .82, .58), (1.06, .86, .62), (1.10, .86, .66), (1.12, .90, .46)][i]
    box('hall', m['hull'], (0, .04, DECK + H / 2), (W, D, H), bevel=.09)
    y = .04 - D / 2
    def door(w, h, mat='amber'): box('jamb', m['steel'], (0, y - .01, DECK + h / 2 + .02), (w + .16, .10, h + .10)); box('door', m['void'], (0, y - .07, DECK + h / 2), (w, .02, h), ink=0, bevel=0); box('sill', m[mat], (0, y - .08, DECK + h + .01), (w, .04, .05), ink=0, bevel=0)
    def flag(x, yy, z, h, s=1.0, mat='gold'):
        rod(f'pole{x}', m['steel'], (x, yy, z), (x, yy, z + h), .03); flags.append([box(f'fl{x}{k}', m[mat], (x + s * (.10 + k * .15), yy, z + h - .12), (.17, .03, .22 - .03 * k), ink=.022, bevel=0) for k in range(3)])
    if t == 't1':
        box('roof', m['steel'], (0, .04, DECK + H + .05), (W * .84, D * .84, .12), bevel=.04); door(.28, .34); flag(.26, .16, DECK + H, .62)
    elif t == 't2':
        box('roof', m['steel'], (0, .04, DECK + H + .06), (W * .9, D * .9, .14), bevel=.05); door(.32, .40)
        for s in (1, -1): box(f'bag{s}', m['trim'], (s * .38, y - .12, DECK + .12), (.30, .20, .24), bevel=.07)
        box('hut', m['hull'], (-.22, .12, DECK + H + .24), (.42, .42, .28), bevel=.05); box('slit', m['amber'], (-.22, -.10, DECK + H + .26), (.26, .02, .07), ink=0, bevel=0); flag(.30, .18, DECK + H, .74)
    elif t == 't3':
        door(.34, .42); box('roof', m['dark'], (0, .04, DECK + H + .04), (W * .96, D * .96, .10), bevel=.03)
        for s in (1, -1):
            cone(f'tow{s}', m['hull'], (s * .50, -.22, DECK + .48), .22, .20, .96, verts=8, smooth=False); cone(f'cap{s}', m['trim'], (s * .50, -.22, DECK + 1.0), .27, .27, .12, verts=8, smooth=False)
            box(f'slit{s}', m['amber'], (s * .50, -.43, DECK + .72), (.12, .04, .18), ink=0, bevel=0)
        box('keep', m['hull'], (0, .16, DECK + H + .28), (.56, .48, .44), bevel=.06); flag(0, .16, DECK + H + .50, .62)
    elif t == 't4a':   # Vanguard: a shield wall with a sky watch
        door(.30, .36, 'gold')
        cone('shield', m['blue'], (0, y - .10, DECK + .78), .40, .40, .12, rot=(90, 0, 0), verts=6, smooth=False); cone('boss', m['gold'], (0, y - .20, DECK + .78), .18, .18, .10, rot=(90, 0, 0), verts=6, smooth=False)
        for s in (1, -1):
            box(f'wing{s}', m['blue'], (s * .66, -.14, DECK + .46), (.16, .60, .92), rot=(0, s * 10, 0), bevel=.06); box(f'edge{s}', m['gold'], (s * .74, -.14, DECK + .96), (.18, .62, .10), rot=(0, s * 10, 0))
            tube(f'aa{s}', m['steel'], 0, .01, s * .2, 0, .001, .001, None, 6, ink=0); rod(f'gun{s}', m['steel'], (s * .20, .14, DECK + H + .18), (s * .28, -.06, DECK + H + .80), .06)
        box('keep', m['hull'], (0, .16, DECK + H + .12), (.60, .48, .30), bevel=.06); flag(0, .30, DECK + H + .26, .80, mat='blue')
    else:              # Rapid Response: open hangar, launch rails, beacons
        door(.62, .34)
        for s in (1, -1):
            box(f'pod{s}', m['trim'], (s * .34, .10, DECK + H + .24), (.30, .52, .44), rot=(-24, 0, 0), bevel=.10); box(f'visor{s}', m['amber'], (s * .34, -.17, DECK + H + .34), (.20, .03, .12), rot=(-24, 0, 0), ink=0, bevel=0)
            for d in (0, 1): rod(f'rail{s}{d}', m['steel'], (s * (.20 + .28 * d), -.36, DECK + H + .02), (s * (.20 + .28 * d), .42, DECK + H + .36), .035)
            rod(f'mast{s}', m['dark'], (s * .60, .20, DECK), (s * .60, .20, DECK + 1.10), .05); lamps.append(ball(f'lamp{s}', m['ember'], (s * .60, .20, DECK + 1.16), (.10,) * 3))
            box(f'str{s}', m['trim'], (s * .48, y - .04, DECK + .18), (.12, .08, .34), ink=.02)

    def pose(p, c):
        for fl in flags:
            for k, o in enumerate(fl): o.rotation_euler = (0, 0, .5 * math.sin(math.tau * p - k * 1.1)); o.location.y = o.get('y0', o.location.y); o['y0'] = o.location.y; o.location.y += .05 * k * math.sin(math.tau * p - k)
        for k, o in enumerate(lamps): o.scale = (1.35 if (p * 2 + k * .5) % 1 < .5 else .8,) * 3
    return pose


BUILD = dict(archer=archer, cannon=cannon, sniper=sniper, mage=mage, ice=ice, barracks=barracks)
muzzles = {}
if A.get('type') == 'platform':
    reset(CELL, PPU, FOOT); platform(mats()); shoot(f'{OUT}/platform.png')
else:
    for kind in ([A['type']] if 'type' in A else BUILD):
        for t in ([A['tier']] if 'tier' in A else TIERS):
            reset(CELL, PPU, FOOT); m = mats()
            if PREVIEW: platform(m)
            before = set(bpy.data.objects)
            r = BUILD[kind](m, t)
            size = SIZE[kind]; root = empty('root', None, (0, 0, DECK * (1 - size))); root.scale = (size,) * 3   # grows from the deck
            for o in set(bpy.data.objects) - before - {root}:
                if o.parent is None: o.parent = root
            if kind in AIMING:
                tur, (reach, z), pose = r
                # Ground reach and screen lift in game px, for EntitySprite.muzzleOffset.
                muzzles[t] = dict(reach=round(reach * size * PPU / 2), lift=round((DECK + z * size) * math.cos(math.radians(ELEVATION)) * PPU / 2))
                for h in ([-1] if PREVIEW else HEADINGS):
                    tur.rotation_euler = (0, 0, math.radians(22.5 * h))
                    for f, k in enumerate(KICK[:1] if PREVIEW else KICK):
                        pose(k, f); shoot(f'{OUT}/{kind}/{t}_{"idle" if f == 0 else "attack"}_{h % 16}_{max(0, f - 1)}.png')
            else:
                for f in range(1 if PREVIEW else IDLE_N): r(f / IDLE_N, 0); shoot(f'{OUT}/{kind}/{t}_idle_0_{f}.png')
                if not PREVIEW and kind != 'barracks':
                    for f, c in enumerate((1, .6, .25)): r(0, c); shoot(f'{OUT}/{kind}/{t}_attack_0_{f}.png')
        if muzzles: print('MUZZLES', kind, json.dumps(muzzles)); muzzles = {}
