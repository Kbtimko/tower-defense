"""The Veth hive: drone, skitter, mender, colossus, phantom and titan (the brute has its own script).

blender -b --factory-startup -P scripts/blender/hive.py -- --out DIR [--unit drone,titan] [--preview 1]
Everything faces +X. Preview renders one frame of each state and view.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(__file__))
from lastlight import *
import lastlight

A = args(); OUT = A.get('out', '/tmp/hive'); PREVIEW = 'preview' in A
CELL = 384   # roomy: the packer trims every frame
VIEWS = {'side': -28, 'down': -76, 'up': 76}   # off square, so both sides' legs stay in sight
FRAMES = dict(move=8, attack=7, death=8)
LONG_WALK = dict(titan=12)   # its stride is slow, so 8 frames would stutter
PPU = dict(drone=46, skitter=40, mender=60, colossus=51, phantom=38, titan=59)   # px per unit at 2x
sin, cos, pi, tau = math.sin, math.cos, math.pi, math.tau


def mats(**c):
    lastlight._mats.clear()
    m = {k: toon(k, v) for k, v in dict(rim='#231b33', bone='#e2cf9e', **{k: v for k, v in c.items() if not k.startswith('g_')}).items()}
    m.update({k[2:]: glow(k, v, 1.3) for k, v in c.items() if k.startswith('g_')})
    return m


def rad(v): return [math.radians(a) for a in v]


def ease(u): u = max(0, min(1, u)); return u * u * (3 - 2 * u)


def lerp(a, b, u): return a + (b - a) * u if not isinstance(a, tuple) else tuple(lerp(x, y, u) for x, y in zip(a, b))


def keyed(keys, t):
    """keys: (time, dict of floats/tuples). Linear between poses, so fast parts stay fast."""
    for (t0, a), (t1, b) in zip(keys, keys[1:]):
        if t <= t1: return {k: lerp(a[k], b[k], (t - t0) / (t1 - t0)) for k in a}
    return keys[-1][1]


class Critter:
    """A body on two-bone legs. Feet are planted in world space; the body moves over them."""

    def __init__(self, ink=.03):
        self.ink = ink; self.root = empty('root'); self.body = empty('body', self.root); self.legs = []; self.lights = []

    def leg(self, hip, foot, l1, l2, r, mat, tip, phase, bend=None, claw=.22):
        s = 1 if hip[1] > 0 else -1; n = len(self.legs); B = self.body; k = self.ink
        self.legs.append(dict(hip=hip, foot=foot, l1=l1, l2=l2, phase=phase, s=s, bend=bend or (0, s * .5, 1),
                              up=limb(f'lu{n}', mat, r, r * .8, B, k), lo=limb(f'll{n}', mat, r * .85, r * .5, B, k),
                              tip=cone(f'lt{n}', tip, (0, 0, 0), r * .95, 0, claw, B, ink=k * .8, verts=10)))

    def pose(self, loc=(0, 0, 0), rot=(0, 0, 0), gait=None, reach=.2, lift=.16, curl=0, splay=0, step=None):
        self.body.location = loc; self.body.rotation_euler = rad(rot); bpy.context.view_layer.update()
        inv = self.body.matrix_world.inverted() @ self.root.matrix_world
        for i, g in enumerate(self.legs):
            hip = Vector(g['hip']); x, y, z = g['foot']; s = g['s']
            if gait is not None:
                p = (gait + g['phase']) % 1
                if p < .6: x += reach * (1 - 2 * p / .6)
                else:
                    e = ease((p - .6) / .4); x += reach * (2 * e - 1); z += lift * sin(pi * (p - .6) / .4)
            if step and i in step: dx, dy, dz = step[i]; x += dx; y += s * dy; z += dz
            f = inv @ Vector((x * (1 + splay * .25), y * (1 + splay * .35), z))
            if curl: # dead bugs fold their legs over the belly, in body space
                f = f.lerp(hip + Vector((x * .10, -s * .06, -.34 * (g['l1'] + g['l2']))), curl)
            k = knee(hip, f, g['l1'], g['l2'], g['bend'])
            d = (f - k).normalized(); a = f - d * .10
            span(g['up'], hip, k); span(g['lo'], k, a)
            g['tip'].location = f - d * .06; g['tip'].rotation_mode = 'QUATERNION'; g['tip'].rotation_quaternion = d.to_track_quat('Z', 'Y')

    def dark(self, out):
        for o in self.lights: o.hide_render = out


def prism(name, mat, pts, thick, parent, ink=.03, bow=0):
    """A flat outline (x, y) with thickness: wings and fins."""
    import bmesh
    bm = bmesh.new(); top = [bm.verts.new((x, y, thick / 2 + bow * abs(y))) for x, y in pts]; bot = [bm.verts.new((x, y, -thick / 2 + bow * abs(y))) for x, y in pts]
    bm.faces.new(top); bm.faces.new(bot[::-1]); n = len(pts)
    for i in range(n): bm.faces.new((top[i], bot[i], bot[(i + 1) % n], top[(i + 1) % n]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); ob.parent = parent
    return finish(ob, mat, ink, smooth=False)


def flip_death(C, u, h, roll=168):
    """Knocked over backwards onto its shell; the legs fold in and the lights go out."""
    k = ease(u / .6); C.dark(u > .62)
    C.pose(loc=(-.10 * k, 0, h * k + .55 * sin(pi * min(1, u / .6))), rot=(roll * k + (6 * sin(pi * (u - .6) / .4) if u > .6 else 0), 0, 0), curl=ease(u / .75))


# --- Drone: a one-eyed shell on four legs -------------------------------------

def drone():
    m = mats(shell='#3d6a70', plate='#5d9390', leg='#2c4652', g_eye='#46ff72', g_core='#d6ffd0')
    C = Critter(); B = C.body
    ball('belly', m['leg'], (0, 0, .52), (.46, .42, .28), B)
    ball('shell', m['shell'], (-.06, 0, .66), (.54, .50, .38), B, rot=(0, -8, 0))
    for i, (x, z, s) in enumerate([(-.36, .80, .30), (.02, .95, .34)]):
        ball(f'lip{i}', m['rim'], (x - .02, 0, z - .02), (s * 1.02, s * 1.18, s * .52), B, rot=(0, -42 + i * 34, 0), ink=.02)
        ball(f'pl{i}', m['plate'], (x + .03, 0, z + .03), (s * .88, s * 1.05, s * .54), B, rot=(0, -42 + i * 34, 0))
    ball('socket', m['rim'], (.40, 0, .62), (.20, .36, .33), B)
    C.lights = [ball('eye', m['eye'], (.50, 0, .62), (.17, .27, .25), B, ink=0), ball('pupil', m['core'], (.62, .05, .68), (.06, .09, .085), B, ink=0)]
    for s in (1, -1):
        C.leg((.24, s * .34, .58), (.66, s * .66, .10), .44, .52, .115, m['leg'], m['plate'], 0 if s > 0 else .5, claw=.28)
        C.leg((-.26, s * .34, .58), (-.58, s * .66, .10), .42, .50, .105, m['leg'], m['plate'], .5 if s > 0 else 0)
    ATT = [(0, dict(loc=(0, 0, 0), rot=(0, 0, 0), f=(0., 0., 0.))), (.34, dict(loc=(-.16, 0, .06), rot=(0, -26, 0), f=(-.10, .06, .62))),
           (.52, dict(loc=(.24, 0, -.06), rot=(0, 14, 0), f=(.34, -.30, .10))), (.70, dict(loc=(.20, 0, -.05), rot=(0, 10, 0), f=(.30, -.28, .0))), (1, dict(loc=(0, 0, 0), rot=(0, 0, 0), f=(0., 0., 0.)))]

    def attack(t): k = keyed(ATT, t); C.pose(k['loc'], k['rot'], step={0: k['f'], 2: k['f']})
    def move(p): b = cos(2 * tau * p); C.pose((0, 0, .035 * b), (3 * sin(tau * p), 2 * b, 3 * cos(tau * p)), gait=p, reach=.21, lift=.20)
    return C, move, attack, lambda u: flip_death(C, u, 1.18)


# --- Skitter: all legs, fast and low -------------------------------------------

def skitter():
    m = mats(shell='#e0691f', plate='#ff9a3d', leg='#a8431a', g_eye='#fff07a', g_vein='#ffd23c')
    C = Critter(.028); B = C.body
    ball('thorax', m['leg'], (.12, 0, .46), (.26, .24, .18), B)
    ball('abdomen', m['shell'], (-.42, 0, .62), (.46, .30, .27), B, rot=(0, 24, 0))
    for i, (x, z) in enumerate([(-.24, .76), (-.48, .86), (-.70, .92)]):
        ball(f'pl{i}', m['plate'], (x, 0, z - .03), (.17, .23 - i * .035, .11), B, rot=(0, 20, 0), ink=.02)
    cone('sting', m['bone'], (-.93, 0, .90), .09, 0, .30, B, rot=(0, -62, 0), verts=10)
    head = empty('head', B, (.38, 0, .46)); ball('skull', m['shell'], (.04, 0, .03), (.19, .20, .15), head)
    for s in (1, -1):
        C.lights.append(ball(f'eye{s}', m['eye'], (.17, s * .10, .08), (.055, .065, .055), head, ink=0))
        cone(f'fang{s}', m['bone'], (.25, s * .09, -.08), .05, 0, .22, head, rot=(0, 118, s * -14), verts=8, ink=.02)
        for i, (hx, fx, fy) in enumerate([(.26, .66, .62), (.10, .06, .80), (-.04, -.60, .68)]):
            C.leg((hx, s * .18, .48), (fx, s * fy, .06), .46, .56, .065, m['leg'], m['plate'], (.5 if (i + (s > 0)) % 2 else 0), bend=(0, s * .45, 1), claw=.18)
    ATT = [(0, dict(loc=(0, 0, 0), rot=(0, 0, 0), h=0., f=(0., 0., 0.))), (.30, dict(loc=(-.24, 0, .02), rot=(0, -14, 0), h=-20., f=(.0, .0, .40))),
           (.50, dict(loc=(.34, 0, .10), rot=(0, 12, 0), h=16., f=(.36, -.22, .16))), (.68, dict(loc=(.28, 0, .0), rot=(0, 8, 0), h=10., f=(.30, -.2, 0.))), (1, dict(loc=(0, 0, 0), rot=(0, 0, 0), h=0., f=(0., 0., 0.)))]

    def attack(t): k = keyed(ATT, t); head.rotation_euler = rad((0, k['h'], 0)); C.pose(k['loc'], k['rot'], step={0: k['f'], 3: k['f']})
    def move(p): b = cos(2 * tau * p); C.pose((0, 0, .03 * b), (0, 3 * b, 6 * sin(tau * p)), gait=p, reach=.30, lift=.20)
    return C, move, attack, lambda u: flip_death(C, u, .98)


# --- Mender: a hooded grub that carries a glowing sac ---------------------------

def mender():
    m = mats(shell='#4d7d5b', plate='#8fc49a', leg='#35543f', mask='#f0e2bd', sac='#43d584', g_sac2='#a6ffc4', g_eye='#20372b', g_tip='#7dffae')
    C = Critter(); B = C.body
    ball('hips', m['leg'], (-.10, 0, .56), (.36, .32, .26), B)
    ball('torso', m['shell'], (.18, 0, .82), (.29, .29, .36), B, rot=(0, 22, 0))
    sac = empty('sac', B, (-.30, 0, 1.02))
    ball('bulb', m['sac'], (0, 0, .06), (.46, .45, .44), sac)
    cells = [ball(f'cell{i}', m['sac2'], v, (r, r, r), sac, ink=0) for i, (v, r) in enumerate([((.16, .22, .34), .125), ((.10, -.24, .32), .11), ((-.24, .04, .36), .13), ((-.30, .28, .10), .10), ((-.28, -.28, .10), .11), ((.02, .0, .46), .08)])]
    for s in (1, -1): limb_ = limb(f'strap{s}', m['leg'], .055, .055, B, .02); span(limb_, (.20, s * .24, .92), (-.36, s * .43, .98))
    head = empty('head', B, (.40, 0, 1.16))
    ball('hood', m['shell'], (-.05, 0, .05), (.27, .27, .25), head); ball('mask', m['mask'], (.10, 0, .02), (.20, .23, .24), head, rot=(0, -8, 0))
    for s in (1, -1):
        ball(f'eye{s}', m['eye'], (.275, s * .10, .06), (.045, .06, .085), head, ink=0)
        C.leg((.02, s * .24, .54), (.30, s * .42, .08), .32, .34, .10, m['leg'], m['plate'], 0 if s > 0 else .5, claw=.18)
        C.leg((-.28, s * .24, .54), (-.44, s * .44, .08), .32, .34, .10, m['leg'], m['plate'], .5 if s > 0 else 0, claw=.18)
    arms = {s: (limb(f'au{s}', m['shell'], .085, .065, B), limb(f'al{s}', m['plate'], .07, .05, B), ball(f'at{s}', m['tip'], (0, 0, 0), (.095, .095, .095), B, ink=.025)) for s in (1, -1)}
    C.lights = cells + [arms[s][2] for s in (1, -1)]

    def reach(h, swell=1, nod=0):
        sac.scale = (swell,) * 3; head.rotation_euler = rad((0, nod, 0))
        for s in (1, -1):
            a = Vector((.24, s * .27, 1.02)); b = Vector((h[0], s * h[1], h[2])); k = knee(a, b, .36, .36, (0, s * .9, -.5))
            span(arms[s][0], a, k); span(arms[s][1], k, b); arms[s][2].location = b
    ATT = [(0, dict(loc=(0, 0, 0), rot=(0, 0, 0), h=(.60, .36, 1.02), w=1., n=0.)), (.32, dict(loc=(-.10, 0, .03), rot=(0, -14, 0), h=(.10, .52, 1.56), w=1.14, n=-10.)),
           (.52, dict(loc=(.12, 0, -.03), rot=(0, 14, 0), h=(.90, .12, .92), w=.92, n=8.)), (.70, dict(loc=(.10, 0, -.02), rot=(0, 10, 0), h=(.84, .14, .90), w=.95, n=6.)), (1, dict(loc=(0, 0, 0), rot=(0, 0, 0), h=(.60, .36, 1.02), w=1., n=0.))]

    def attack(t): k = keyed(ATT, t); reach(k['h'], k['w'], k['n']); C.pose(k['loc'], k['rot'])
    def move(p):
        b = cos(2 * tau * p); reach((.60, .36, 1.02 + .04 * b), 1 + .035 * sin(2 * tau * p), 3 * b); C.pose((0, 0, .035 * b), (4 * sin(tau * p), 2 * b, 3 * cos(tau * p)), gait=p, reach=.17, lift=.16)
    def death(u):
        k = ease(u / .65); C.dark(u > .6); reach(lerp((.60, .36, 1.02), (.62, .62, .74), k), 1 + .22 * sin(pi * min(1, u / .5)) - .30 * ease((u - .4) / .4), 34 * k)
        C.pose((.08 * k, 0, -.40 * k), (14 * k, 20 * k, 0), splay=1.2 * k)
    return C, move, attack, death


# --- Colossus: a scorpion the size of a truck ------------------------------------

def colossus():
    m = mats(shell='#7a2a5c', plate='#c04585', leg='#4b2347', g_vein='#ff6fb0', g_eye='#ffd0e6', g_sting='#ff4f9c')
    C = Critter(.03); B = C.body
    ball('belly', m['leg'], (0, 0, .58), (.74, .50, .34), B)
    for i, (x, z, s, r) in enumerate([(-.58, .74, .44, -30), (-.16, .92, .56, -10), (.32, .88, .54, 14)]):
        ball(f'lip{i}', m['rim'], (x - .03, 0, z - .03), (s * .78, s * 1.20, s * .60), B, rot=(0, r, 0))
        C.lights.append(ball(f'vein{i}', m['vein'], (x + .005, 0, z + .005), (s * .68, s * 1.12, s * .64), B, rot=(0, r, 0), ink=0))
        ball(f'pl{i}', m['plate'], (x + .05, 0, z + .04), (s * .64, s * 1.08, s * .66), B, rot=(0, r, 0))
    for s in (1, -1):
        for i, x in enumerate((-.42, .0, .40)): cone(f'sp{s}{i}', m['bone'], (x, s * .50, 1.08), .085, 0, .28, B, rot=(s * -46, 0, 0), verts=10)
    head = empty('head', B, (.78, 0, .66)); ball('skull', m['shell'], (.02, 0, .02), (.26, .30, .20), head)
    for s in (1, -1):
        for i, (y, z) in enumerate(((.10, .10), (.20, .06))): C.lights.append(ball(f'eye{s}{i}', m['eye'], (.23 - i * .05, s * y, z), (.05, .05, .045), head, ink=0))
        for i, (hx, fx, fy) in enumerate([(.34, .58, .84), (-.02, -.02, .94), (-.40, -.66, .84)]):
            C.leg((hx, s * .40, .58), (fx, s * fy, .10), .44, .56, .125, m['leg'], m['bone'], (.5 if (i + (s > 0)) % 2 else 0), bend=(0, s * .6, 1), claw=.24)
    claw = {}
    for s in (1, -1):
        h = empty(f'claw{s}', B); a = ball(f'palm{s}', m['plate'], (.05, 0, 0), (.25, .19, .17), h)
        cone(f'fa{s}', m['shell'], (.36, s * .09, .03), .10, 0, .42, h, rot=(0, 90, s * -10), verts=12); t = cone(f'fb{s}', m['shell'], (.32, s * -.10, .03), .08, 0, .34, h, rot=(0, 90, s * 14), verts=12)
        claw[s] = (h, limb(f'cu{s}', m['leg'], .12, .10, B), limb(f'cl{s}', m['leg'], .11, .10, B))
    N = 7; tail = [ball(f'tl{i}', m['plate' if i % 2 else 'shell'], (0, 0, 0), (.21 - i * .015, .20 - i * .015, .19 - i * .014), B) for i in range(N)]
    st = empty('sting', B); C.lights.append(ball('bulb', m['sting'], (0, 0, 0), (.17, .15, .15), st, ink=.03)); cone('needle', m['bone'], (0, 0, .24), .09, 0, .32, st, verts=12)

    def rig(h, curl, lashx=0, sway=0, drop=0):
        """h: claw hand (x, |y|, z); curl: how far the tail arches over the back."""
        for s in (1, -1):
            a = Vector((.52, s * .36, .62)); b = Vector((h[0], s * h[1], h[2])); k = knee(a, b, .38, .36, (.1, s * .9, .3))
            span(claw[s][1], a, k); span(claw[s][2], k, b); claw[s][0].location = b; claw[s][0].rotation_euler = rad((0, 0, s * -12))
        x, y, z, a = -.78, 0, .74, 168
        for i, o in enumerate(tail):
            o.location = (x, y, z); a -= curl; L = .235
            x += cos(math.radians(a)) * L * .92 + lashx * .055; z += sin(math.radians(a)) * L * .92 * (1 - drop) - drop * .05; y += sway * .012 * (i + 1)
        st.location = (x, y, z); d = Vector((cos(math.radians(a - curl)), 0, sin(math.radians(a - curl)))); st.rotation_mode = 'QUATERNION'; st.rotation_quaternion = d.to_track_quat('Z', 'Y')
    R = dict(loc=(0, 0, 0), rot=(0, 0, 0), h=(1.02, .52, .46), c=21., l=0.)
    ATT = [(0, R), (.34, dict(loc=(-.12, 0, .05), rot=(0, -10, 0), h=(.90, .74, .84), c=17., l=-.6)), (.54, dict(loc=(.14, 0, -.05), rot=(0, 9, 0), h=(1.16, .34, .34), c=23., l=2.2)),
           (.70, dict(loc=(.12, 0, -.04), rot=(0, 7, 0), h=(1.12, .36, .36), c=23., l=2.0)), (1, R)]

    def attack(t): k = keyed(ATT, t); rig(k['h'], k['c'], k['l']); C.pose(k['loc'], k['rot'])
    def move(p):
        b = cos(2 * tau * p); rig((1.02, .52 + .03 * sin(tau * p), .46 + .03 * b), 21 + 1.2 * b, 0, sin(tau * p)); C.pose((0, 0, .03 * b), (2 * sin(tau * p), 1.5 * b, 2 * cos(tau * p)), gait=p, reach=.20, lift=.20)
    def death(u):
        k = ease(u / .6); C.dark(u > .6); rig(lerp((1.02, .52, .46), (1.10, .78, .56), k), lerp(21, 13, ease(u / .75)), 0, 2.5 * k, .85 * ease(u / .75)); C.pose((0, 0, .10 * sin(pi * min(1, u / .3)) - .30 * k), (13 * k, 6 * k, 0), splay=1.1 * k)
    return C, move, attack, death


# --- Phantom: a manta that swims through the air ----------------------------------

def phantom():
    m = mats(shell='#6a3fb0', plate='#a070ea', leg='#3c2670', g_edge='#c79bff', g_eye='#f6e9ff')
    C = Critter(.03); B = C.body; H = .62
    ball('trunk', m['shell'], (0, 0, H), (.50, .21, .17), B); ball('back', m['plate'], (.02, 0, H + .07), (.38, .15, .14), B)
    ball('head', m['shell'], (.46, 0, H + .02), (.20, .21, .14), B)
    wing = {}
    for s in (1, -1):
        C.lights.append(ball(f'eye{s}', m['eye'], (.58, s * .10, H + .08), (.075, .055, .05), B, ink=0))
        cone(f'horn{s}', m['plate'], (.68, s * .17, H + .0), .055, 0, .30, B, rot=(0, 80, s * 12), verts=10, ink=.025)
        i = empty(f'wi{s}', B, (0, s * .12, H + .02)); o = empty(f'wo{s}', i, (0, s * .50, 0))
        prism(f'in{s}', m['shell'], [(.36, 0), (.30, s * .52), (-.30, s * .52), (-.36, 0)], .06, i); prism(f'ii{s}', m['plate'], [(.22, s * .04), (.18, s * .50), (-.04, s * .50), (-.08, s * .04)], .085, i, ink=0)
        prism(f'ou{s}', m['shell'], [(.30, 0), (.16, s * .42), (-.26, s * .76), (-.22, s * .36), (-.30, 0)], .055, o); prism(f'oi{s}', m['plate'], [(.18, 0), (.09, s * .34), (-.14, s * .56), (-.04, 0)], .08, o, ink=0)
        wing[s] = (i, o)
    N = 6; tail = [ball(f'tl{i}', m['shell'], (0, 0, 0), (.13 - i * .012, .075 - i * .008, .075 - i * .008), B, ink=.026) for i in range(N)]
    tip = ball('barb', m['edge'], (0, 0, 0), (.11, .07, .07), B, ink=.025); C.lights.append(tip)

    def flap(a, b, wave, droop=0):
        for s in (1, -1): wing[s][0].rotation_euler = rad((s * a, 0, 0)); wing[s][1].rotation_euler = rad((s * b, 0, 0))
        for i, o in enumerate(tail + [tip]): o.location = (-.50 - i * .115, .05 * sin(wave - i * .8) * i * .5, H + .03 * sin(wave - i * .9) * i - droop * i * .06)
    def move(p): w = tau * p; flap(26 * sin(w) + 4, 30 * sin(w - .9), w); C.body.location = (0, 0, -.07 * sin(w)); C.body.rotation_euler = rad((0, 4 * cos(w), 0))
    def death(u):
        k = ease(u / .7); C.dark(u > .6); flap(lerp(0, 62, k), lerp(0, 38, k), 2 * u, k); C.body.location = (-.05 * k, 0, .10 * sin(pi * min(1, u / .5)) - (H - .22) * k * k); C.body.rotation_euler = rad((70 * sin(pi * min(1, u / .75)), 26 * sin(pi * k), 80 * k))
    return C, move, None, death


# --- Titan: the boss. A horned siege beast -----------------------------------------

def titan():
    m = mats(shell='#3f5078', plate='#6c84b0', leg='#33405f', horn='#eadbb4', g_vein='#ff4a36', g_eye='#ffd23c', g_maw='#ff5a2a')
    C = Critter(.032); B = C.body
    ball('hips', m['leg'], (-.62, 0, .82), (.46, .44, .40), B); ball('chest', m['shell'], (.18, 0, 1.02), (.64, .60, .54), B, rot=(0, -10, 0))
    for i, (x, z, s, r) in enumerate([(-.86, .96, .44, -58), (-.52, 1.24, .56, -34), (-.06, 1.44, .66, -14), (.40, 1.42, .56, 12)]):
        ball(f'lip{i}', m['rim'], (x - .04, 0, z - .04), (s * .74, s * 1.12, s * .42), B, rot=(0, r, 0))
        C.lights.append(ball(f'vein{i}', m['vein'], (x, 0, z), (s * .64, s * 1.04, s * .46), B, rot=(0, r, 0), ink=0))
        ball(f'pl{i}', m['plate'], (x + .05, 0, z + .05), (s * .60, s * 1.0, s * .48), B, rot=(0, r, 0))
        for s2 in ((1, -1) if i else (0,)): cone(f'spk{i}{s2}', m['horn'], (x - .02, s2 * s * .52, z + s * .52), .10, 0, .40, B, rot=(s2 * -26, r * .6 - 12, 0), verts=12)
    for s in (1, -1):
        ball(f'pad{s}', m['plate'], (.34, s * .66, 1.16), (.36, .28, .34), B, rot=(s * -18, 0, 0)); cone(f'ps{s}', m['horn'], (.34, s * .88, 1.40), .11, 0, .38, B, rot=(s * -38, 0, 0), verts=12)
        C.leg((.36, s * .56, .98), (.52, s * .74, .15), .52, .50, .215, m['leg'], m['shell'], 0 if s > 0 else .5, bend=(-1, s * .5, 0), claw=.24)
        C.leg((-.64, s * .36, .80), (-.66, s * .52, .14), .44, .42, .20, m['leg'], m['shell'], .6 if s > 0 else .1, bend=(1, s * .4, 0), claw=.22)
    toes = [[ball(f'to{i}{k}', m['horn'], (0, 0, 0), (.09, .075, .07), C.root, ink=.022) for k in (-1, 0, 1)] for i in range(4)]; feet = [ball(f'ft{i}', m['leg'], (0, 0, 0), (.27, .24, .15), C.root) for i in range(4)]
    head = empty('head', B, (.92, 0, 1.08)); head.scale = (1.12,) * 3
    ball('skull', m['shell'], (.04, 0, .06), (.36, .32, .27), head); ball('brow', m['plate'], (.02, 0, .20), (.33, .30, .17), head, rot=(0, 10, 0)); ball('snout', m['shell'], (.32, 0, -.02), (.22, .21, .15), head)
    jaw = empty('jaw', head, (.02, 0, -.10)); ball('jawb', m['leg'], (.22, 0, -.08), (.28, .21, .10), jaw); C.lights.append(ball('maw', m['maw'], (.24, 0, .02), (.24, .17, .07), jaw, ink=0))
    for s in (1, -1):
        C.lights.append(ball(f'eye{s}', m['eye'], (.29, s * .20, .13), (.07, .055, .05), head, ink=0))
        a = limb(f'h1{s}', m['horn'], .12, .09, head); span(a, (.0, s * .24, .22), (.16, s * .50, .42)); b = limb(f'h2{s}', m['horn'], .09, .015, head); span(b, (.16, s * .50, .42), (.56, s * .46, .64))
        cone(f'tk{s}', m['horn'], (.40, s * .14, .06), .05, 0, .20, jaw, rot=(0, 8, 0), verts=8, ink=.02)
    cone('nose', m['horn'], (.46, 0, .20), .09, 0, .34, head, rot=(0, 28, 0), verts=12)
    N = 6; tail = [ball(f'tl{i}', m['shell' if i % 2 else 'leg'], (0, 0, 0), (.25 - i * .03, .23 - i * .03, .21 - i * .028), B) for i in range(N)]

    def paws():
        bpy.context.view_layer.update(); inv = C.root.matrix_world.inverted()
        for i, g in enumerate(C.legs):
            g['tip'].hide_render = True; f = inv @ g['tip'].matrix_world.translation; feet[i].location = f
            for k, o in zip((-1, 0, 1), toes[i]): o.location = f + Vector((.23, k * .13, -.06))
    def rig(nod, gape, swing=0, droop=0):
        head.rotation_euler = rad((0, nod, swing * 4)); jaw.rotation_euler = rad((0, gape, 0))
        for i, o in enumerate(tail): o.location = (-1.02 - i * .19, .05 * i * swing, .74 - i * .07 - droop * i * .03)
    Z = (0., 0., 0.); R = dict(loc=Z, rot=Z, n=0., g=4., f=Z)
    ATT = [(0, R), (.36, dict(loc=(-.16, 0, .16), rot=(0., -24., 0.), n=-14., g=28., f=(.06, .04, .62))), (.55, dict(loc=(.14, 0, -.09), rot=(0., 10., 0.), n=18., g=8., f=(.22, .04, 0.))), (.72, dict(loc=(.12, 0, -.07), rot=(0., 8., 0.), n=14., g=6., f=(.20, .04, 0.))), (1, R)]

    def attack(t): k = keyed(ATT, t); rig(k['n'], k['g']); C.pose(k['loc'], k['rot'], step={0: k['f'], 2: k['f']}); paws()
    def move(p): b = cos(2 * tau * p); rig(-3 * b, 5 + 3 * b, sin(tau * p)); C.pose((0, .03 * sin(tau * p), .04 * b), (3 * sin(tau * p), 1.5 * b, 2.5 * cos(tau * p)), gait=p, reach=.26, lift=.24); paws()
    def death(u):
        k = ease((u - .15) / .55); a = sin(pi * min(1, u / .4)); C.dark(u > .66); rig(-26 * a + 24 * k, 30 * a + 6, k, k * 2); C.pose((.05 * k, 0, .10 * a - .52 * k), (16 * k, -14 * a + 5 * k, 0), splay=1.0 * k); paws()
    return C, move, attack, death


UNITS = dict(drone=drone, skitter=skitter, mender=mender, colossus=colossus, phantom=phantom, titan=titan)
if __name__ == '__main__':   # overmind.py borrows the rig
    for unit in A.get('unit', ','.join(UNITS)).split(','):
        reset(cell=CELL, px_per_unit=PPU[unit], foot_px=48); C, move, attack, death = UNITS[unit]()
        for st, n in FRAMES.items():
            fn = dict(move=move, attack=attack, death=death)[st]
            if not fn: continue
            if st == 'move': n = LONG_WALK.get(unit, n)
            for row, yaw in enumerate(VIEWS.values()):
                C.root.rotation_euler = (0, 0, math.radians(yaw))
                for i in range(n):
                    if PREVIEW and i != dict(move=1, attack=3, death=n - 3)[st]: continue
                    C.dark(False); fn(i / n if st == 'move' else i / (n - 1)); shoot(f'{OUT}/{unit}/t1_{st}_{row}_{i}.png')
