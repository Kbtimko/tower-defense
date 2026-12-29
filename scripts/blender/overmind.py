"""The Veth Overmind, final boss of Last Light: a crowned hive queen.

blender -b --factory-startup -P scripts/blender/overmind.py -- --out DIR [--preview 1]
t1 frames wear the shell, t2 frames are after it breaks. Walk and attack come in the three
views; hatching, the break and the death are played once each, facing the camera.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(__file__))
from hive import *

A = args(); OUT = A.get('out', '/tmp/hive'); PREVIEW = 'preview' in A
FRONT = -68
# name: (variant, frames, views)
STATES = dict(move=[('t1', 8, 3), ('t2', 8, 3)], attack=[('t1', 5, 3), ('t2', 5, 3)], hatch=[('t1', 7, 1)], shatter=[('t1', 8, 1)], death=[('t2', 9, 1)])
Z = (0., 0., 0.)


def overmind():
    m = mats(shell='#5b2f86', flesh='#7d3f9e', leg='#3b2160', plate='#cfc0e6', trim='#8f78ba', face='#2a1446', crown='#f0b93c', sac='#a24fae',
             g_core='#ffd447', g_hot='#fff6cf', g_eye='#ffe27a', g_vein='#ff8a3c', g_egg='#ffb765')
    C = Critter(.03); B = C.body; C.armour = []
    def plate(ob, out, spin): C.armour.append((ob, ob.location.copy(), ob.rotation_euler.copy(), Vector(out), Vector(rad(spin)))); return ob

    # Hips and the egg sac dragged behind them.
    ball('hips', m['shell'], (-.05, 0, .92), (.52, .46, .40), B)
    sac = empty('sac', B, (-.50, 0, .90)); eggs = []
    for i, (x, z, r) in enumerate([(-.12, .06, .52), (-.56, .10, .58), (-1.00, .02, .50), (-1.36, -.12, .34)]):
        ball(f'sl{i}', m['shell' if i % 2 else 'leg'], (x - .02, 0, z - .03), (r * .72, r * 1.04, r * .98), sac)
        ball(f'sac{i}', m['sac'], (x, 0, z), (r * .62, r * .98, r * 1.0), sac)
        for s in (1, -1): eggs.append(ball(f'egg{i}{s}', m['egg'], (x + .04, s * r * .62, z + r * .62), (r * .25, r * .25, r * .25), sac, ink=.018))
    for i, (x, z, r, a) in enumerate([(-.10, .50, .46, -8), (-.56, .58, .50, -4), (-.98, .44, .42, 14)]):
        out, spin = (-.7 + i * -.4, (-1) ** i * .7, 1.1), (90, 160, 40)
        plate(ball(f'bl{i}', m['rim'], (x - .56, 0, z + .78), (r * .80, r * 1.22, r * .62), B, rot=(0, a, 0)), out, spin)
        plate(ball(f'bk{i}', m['plate'], (x - .50, 0, z + .82), (r * .74, r * 1.14, r * .66), B, rot=(0, a, 0)), out, spin)
        for s in (1, -1): plate(cone(f'bs{i}{s}', m['crown'], (x - .56, s * r * .55, z + .82 + r * .62), .085, 0, .36, B, rot=(s * -30, a - 20, 0), verts=10), (-.6 - i * .4, s * 1.1, 1.5), (s * 200, 90, 0))
    for s in (1, -1):
        plate(ball(f'hp{s}', m['plate'], (.04, s * .40, 1.04), (.34, .16, .28), B, rot=(s * -18, 0, 0)), (.1, s * 1.5, .7), (s * -170, 0, 60))
        for i, (hx, fx, fy) in enumerate([(.28, .82, .92), (-.02, .02, 1.12), (-.34, -.86, 1.0)]):
            C.leg((hx, s * .34, .92), (fx, s * fy, .10), .62, .86, .115, m['leg'], m['crown'], (.5 if (i + (s > 0)) % 2 else 0), bend=(0, s * .55, 1), claw=.30)

    # Upright torso with the core in it.
    T = empty('torso', B, (.10, 0, 1.10)); T.scale = (1.28,) * 3
    ball('waist', m['leg'], (.0, 0, .12), (.25, .24, .32), T); ball('chest', m['shell'], (.04, 0, .62), (.36, .44, .42), T, rot=(0, -8, 0))
    ball('socket', m['rim'], (.22, 0, .60), (.24, .31, .32), T)
    core = [ball('core', m['core'], (.32, 0, .60), (.20, .25, .27), T, ink=0), ball('hot', m['hot'], (.46, .0, .63), (.09, .13, .14), T, ink=0)]
    for s in (1, -1):
        for i, z in enumerate((.44, .62, .80)):
            r = limb(f'rib{s}{i}', m['bone'], .035, .02, T, .018); span(r, (.20, s * .33, z + .02), (.50, s * .10, z - .03))
        plate(ball(f'cp{s}', m['plate'], (.24, s * .22, .62), (.29, .235, .42), T, rot=(0, -6, s * 18)), (1.1, s * 1.0, .5), (0, 120, s * 140))
        plate(ball(f'ab{s}', m['trim'], (.22, s * .12, .18), (.17, .15, .18), T), (1.0, s * .7, -.1), (60, 120, 0))
        plate(ball(f'pd{s}', m['plate'], (.0, s * .52, .88), (.33, .33, .22), T, rot=(s * -30, 0, 0)), (-.1, s * 1.4, .9), (s * -200, 40, 0))
        plate(cone(f'pk{s}', m['crown'], (-.02, s * .70, 1.14), .11, 0, .46, T, rot=(s * -36, 0, 0), verts=12), (-.2, s * 1.5, 1.4), (s * 240, 0, 0))
    slit = ball('slit', m['core'], (.47, 0, .62), (.06, .035, .30), T, ink=0)

    # Head and crown.
    H = empty('head', T, (.14, 0, 1.16)); H.scale = (1.3,) * 3; ball('neck', m['leg'], (-.08, 0, -.10), (.15, .15, .20), H)
    ball('skull', m['flesh'], (.05, 0, .16), (.27, .25, .25), H); ball('mask', m['face'], (.14, 0, .13), (.20, .20, .22), H, rot=(0, -10, 0))
    eyes = []
    for s in (1, -1):
        eyes += [ball(f'e{s}', m['eye'], (.31, s * .10, .20), (.055, .085, .05), H, rot=(s * 24, 0, 0), ink=0), ball(f'e2{s}', m['eye'], (.30, s * .10, .07), (.03, .04, .03), H, ink=0)]
        cone(f'mn{s}', m['crown'], (.30, s * .09, -.10), .05, 0, .26, H, rot=(0, 150, s * -10), verts=8, ink=.02)
    for i, a in enumerate((-66, -36, 0, 36, 66)):
        L = (.62, .84, 1.02, .84, .62)[i]; y, z = sin(math.radians(a)), cos(math.radians(a))
        cone(f'cr{i}', m['crown'], (-.12 - .10 * L, y * (.17 + L / 2), .24 + z * (.10 + L / 2)), .10, 0, L, H, rot=(-a, -14, 0), verts=10)
    ball('band', m['crown'], (-.06, 0, .28), (.22, .27, .13), H, rot=(0, -14, 0), ink=.024)

    arms = {}
    for s in (1, -1):
        h = empty(f'hand{s}', T); cone(f'bl{s}', m['crown'], (0, 0, .42), .115, 0, .98, h, verts=10); ball(f'wr{s}', m['trim'], (0, 0, 0), (.12, .12, .12), h)
        arms[s] = (h, limb(f'ua{s}', m['flesh'], .12, .09, T), limb(f'la{s}', m['leg'], .10, .085, T))
    C.lights = eggs + core + eyes + [slit]

    def rig(hand, blade, lean=0, nod=0, swell=1., swing=0):
        """hand: (x, |y|, z) of the wrist and blade: where the scythe points, both in torso space."""
        H.rotation_euler = rad((0, nod - 24, swing * 5))   # chin up: the camera looks down on her
        T.rotation_euler = rad((0, lean, 0)); sac.scale = (swell, swell, swell); sac.rotation_euler = rad((0, 0, swing * 6))
        for s in (1, -1):
            hd = hand[0] if isinstance(hand[0], tuple) and s > 0 else hand[1] if isinstance(hand[0], tuple) else hand
            a = Vector((.04, s * .46, .82)); b = Vector((hd[0], s * hd[1], hd[2])); k = knee(a, b, .50, .48, (-.4, s * .9, -.2))
            span(arms[s][1], a, k); span(arms[s][2], k, b); arms[s][0].location = b
            arms[s][0].rotation_mode = 'QUATERNION'; arms[s][0].rotation_quaternion = Vector((blade[0], s * blade[1], blade[2])).to_track_quat('Z', 'Y')

    def dress(on, u=0.):
        """on: wearing the shell. u: how far the pieces have flown."""
        slit.hide_render = not on
        for ob, loc, rot, out, spin in C.armour:
            ob.hide_render = not on or u > .82; k = max(0, u)
            ob.location = loc + out * 1.25 * k + Vector((0, 0, -1.6 * k * k)); ob.rotation_euler = tuple(r + w * k for r, w in zip(rot, spin))

    def glowing(k):
        for o in core: o.scale = (k,) * 3
    REST = dict(h=(.52, .66, .50), b=(.7, -.10, .55))
    BASE = dict(loc=Z, rot=Z, l=-4., n=0., w=1., c=1., **REST)
    def apply(k): rig(k['h'], k['b'], k['l'], k['n'], k['w']); glowing(k['c']); C.pose(k['loc'], k['rot'])

    def move(p):
        b = cos(2 * tau * p); w = sin(tau * p); glowing(1 + .06 * b)
        rig((.52, .66 + .03 * w, .50 + .05 * b), REST['b'], -4 + 2 * b, -2 * b, 1 + .035 * w, w)
        C.pose((0, .03 * w, .05 * b), (2.5 * w, 1.2 * b, 2 * cos(tau * p)), gait=p, reach=.13, lift=.24)
    ATT = [(0, BASE), (.25, {**BASE, 'loc': (-.12, 0, .10), 'rot': (0., -6., 0.), 'l': -14., 'n': -10., 'h': (.18, .78, 1.42), 'b': (.10, .25, 1.)}),
           (.50, {**BASE, 'loc': (.16, 0, -.08), 'rot': (0., 6., 0.), 'l': 16., 'n': 0., 'h': (.92, .30, .34), 'b': (.95, -.15, -.55)}),
           (.75, {**BASE, 'loc': (.14, 0, -.07), 'rot': (0., 5., 0.), 'l': 13., 'n': 0., 'h': (.88, .34, .30), 'b': (.95, -.12, -.5)}), (1, BASE)]
    HATCH = [(0, BASE), (.35, {**BASE, 'loc': (.0, 0, -.16), 'l': 14., 'n': 12., 'w': .92, 'h': (.60, .40, .36), 'b': (.6, -.3, .5)}),
             (.60, {**BASE, 'loc': (.0, 0, .12), 'l': -16., 'n': -22., 'w': 1.24, 'c': 1.15, 'h': (.20, .98, 1.10), 'b': (.15, .75, .8)}),
             (.80, {**BASE, 'loc': (.0, 0, .10), 'l': -14., 'n': -18., 'w': 1.16, 'c': 1.1, 'h': (.22, .96, 1.06), 'b': (.15, .7, .8)}), (1, BASE)]
    HURT = {**BASE, 'loc': (-.08, 0, -.20), 'rot': (0., 0., 0.), 'l': 20., 'n': 26., 'h': (.56, .34, .30), 'b': (.5, -.2, -.6)}
    BREAK = [(0, BASE), (.22, {**BASE, 'loc': (0, 0, -.14), 'l': 16., 'n': 16., 'h': (.50, .26, .60), 'b': (.4, -.5, .7)}),
             (.42, {**BASE, 'loc': (-.06, 0, .10), 'l': -20., 'n': -28., 'c': 1.35, 'h': (.0, 1.0, .92), 'b': (-.1, .9, .5)}),
             (.60, {**BASE, 'loc': (-.06, 0, .08), 'l': -16., 'n': -22., 'c': 1.25, 'h': (.04, .98, .88), 'b': (-.1, .9, .4)}), (1, HURT)]
    FALL = [(0, {**BASE, 'l': -6.}), (.20, {**BASE, 'loc': (-.10, 0, .10), 'l': -26., 'n': -34., 'c': 1.3, 'h': (-.05, 1.0, 1.0), 'b': (0., .7, .8)}),
            (.45, {**BASE, 'loc': (-.05, 0, .04), 'l': -20., 'n': -26., 'c': 1.55, 'h': (.0, 1.0, .9), 'b': (0., .8, .6)}),
            (.70, {**BASE, 'loc': (.10, 0, -.52), 'rot': (4., 6., 0.), 'l': 48., 'n': 26., 'c': .8, 'w': .86, 'h': (.62, .62, .20), 'b': (.8, .3, -.4)}),
            (1, {**BASE, 'loc': (.0, 0, -.62), 'rot': (6., 8., 0.), 'l': 66., 'n': 24., 'c': .5, 'w': .78, 'h': (.60, .70, .24), 'b': (.8, .4, -.2)})]

    def attack(t): apply(keyed(ATT, t))
    def hatch(t): apply(keyed(HATCH, t))
    def shatter(t): dress(True, max(0, (t - .30) / .70)); slit.hide_render = t > .3; apply(keyed(BREAK, t))
    def death(u): C.dark(u > .74); slit.hide_render = True; k = keyed(FALL, u); apply(k); C.pose(k['loc'], k['rot'], splay=1.1 * ease((u - .45) / .4))
    return C, dress, dict(move=move, attack=attack, hatch=hatch, shatter=shatter, death=death)


reset(cell=512, px_per_unit=float(A.get('ppu', 68)), foot_px=96); C, dress, FN = overmind()
for st, forms in STATES.items():
    for form, n, views in forms:
        for row, yaw in enumerate(list(VIEWS.values()) if views == 3 else [FRONT]):
            C.root.rotation_euler = (0, 0, math.radians(yaw))
            for i in range(n):
                if PREVIEW and i not in dict(move=(1,), attack=(2,), hatch=(4,), shatter=(4, 5), death=(3, 8))[st]: continue
                C.dark(False); dress(form == 't1'); FN[st](i / n if st == 'move' else i / (n - 1)); shoot(f'{OUT}/overmind/{form}_{st}_{row}_{i}.png')
