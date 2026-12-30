"""The human side: four heroes, five soldier tiers and Dax's sentry.

blender -b --factory-startup -P scripts/blender/people.py -- --out DIR [--unit rael] [--preview 1]
Everyone shares one rig and faces +X. Preview renders one frame of each state and view.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(__file__))
from lastlight import *
import lastlight

A = args(); OUT = A.get('out', '/tmp/people'); PREVIEW = 'preview' in A
CELL = 320   # roomy: the packer trims every frame
VIEWS = {'side': -26, 'down': -70, 'up': 74}   # off square, so both arms stay in sight
FRAMES = dict(idle=4, move=8, attack=5, death=6)
HEROES = ('rael', 'engineer', 'scout', 'pyro')
SOLDIERS = ('t1', 't2', 't3', 't4a', 't4b')
PPU = dict(hero=62, soldier=47, sentry=46)     # px per unit at 2x


def mats(**c):
    lastlight._mats.clear()
    m = {k: toon(k, v) for k, v in dict(skin='#d9a066', dark='#2b3447', steel='#a3b1be', gold='#ffc23d', leather='#7a4d2c', **c).items()}
    m.update(cyan=glow('cyan', '#4fe3ff', 1.3), amber=glow('amber', '#ffc23d', 1.3), flame=glow('flame', '#ff7a1f', 1.4),
             hot=glow('hot', '#ffe27a', 1.5), lime=glow('lime', '#8dff6a', 1.2), white=glow('white', '#ffffff', 1.4), void=glow('void', '#141b2b'))
    return m


class Rig:
    """Chunky figure: big head, hands and boots, so it reads at 35 px."""

    def __init__(self, m, suit, plate, boots='dark', gloves='dark', bulk=1.0, ink=.03, pads=.0, long_coat=None):
        self.m, self.ink = m, ink
        self.root = empty('root'); self.tilt = empty('tilt', self.root); self.body = empty('body', self.tilt)
        B = self.body; b = bulk; S, P = m[suit], m[plate]
        self.sh = (0, .37 * b, 1.24)
        ball('hips', S, (0, 0, .76), (.21 * b, .25 * b, .17), B, ink=ink)
        ball('waist', S, (0, 0, .93), (.20 * b, .24 * b, .20), B, ink=ink)
        ball('chest', P, (.02, 0, 1.13), (.28 * b, .34 * b, .27), B, ink=ink)
        cone('belt', m['dark'], (0, 0, .83), .25 * b, .25 * b, .09, B, ink=ink * .6)
        box('buckle', m['gold'], (.25 * b, 0, .83), (.05, .12, .09), B, ink=ink * .5, bevel=.01)
        self.head = empty('head', B, (.03, 0, 1.40))
        self.arm, self.leg = {}, {}
        for s in (1, -1):
            self.arm[s] = dict(up=limb(f'ua{s}', S, .115 * b, .10 * b, B, ink), fo=limb(f'fa{s}', m[gloves], .115 * b, .125 * b, B, ink),
                               hand=ball(f'ha{s}', m[gloves], (0, 0, 0), (.125, .115, .115), B, ink=ink))
            if pads:
                ball(f'pad{s}', P, (0, s * (.37 * b + .05), 1.32), (pads * .95, pads * .9, pads * .72), B, rot=(s * -24, 0, 0), ink=ink)
            self.leg[s] = dict(th=limb(f'th{s}', S, .15 * b, .125 * b, self.tilt, ink), shin=limb(f'sn{s}', m[boots], .125 * b, .13 * b, self.tilt, ink),
                               foot=ball(f'ft{s}', m[boots], (0, 0, 0), (.20, .125, .105), self.tilt, ink=ink))
        self.held = {1: None, -1: None}; self.fx = {}; self.swing = []

    def hold(self, s):
        self.held[s] = empty(f'held{s}', self.body); return self.held[s]

    def pose(self, hand, foot, loc=(0, 0, 0), rot=(0, 0, 0), look=(0, 0, 0), grip=None, fall=0, sway=0, fx=()):
        r = lambda v: [math.radians(a) for a in v]
        self.body.location = loc; self.body.rotation_euler = r(rot); self.head.rotation_euler = r(look)
        self.tilt.rotation_euler = r((0, fall, 0)); self.tilt.location = (-fall / 84 * .75, 0, 0)   # drops where it stood
        for e, k in self.swing: e.rotation_euler = r((0, sway * k, 0))
        bpy.context.view_layer.update()
        toBody = self.tilt.matrix_world.inverted() @ self.body.matrix_world
        for s in (1, -1):
            sh = Vector((self.sh[0], s * self.sh[1], self.sh[2])); h = Vector(hand[s])
            e = knee(sh, h, .33, .33, (-.5, s * .7, -.5))
            span(self.arm[s]['up'], sh, e); span(self.arm[s]['fo'], e, h); self.arm[s]['hand'].location = h
            if self.held[s]:
                self.held[s].location = h; self.held[s].rotation_euler = r((grip or {}).get(s, (0, 0, 0)))
            hp = toBody @ Vector((0, s * .15, .74)); f = Vector(foot[s]); an = f + Vector((-.05, 0, .08))
            k = knee(hp, an, .36, .36, (1, s * .25, 0))
            span(self.leg[s]['th'], hp, k); span(self.leg[s]['shin'], k, an); self.leg[s]['foot'].location = f
        for n, obs in self.fx.items():
            for o in obs: o.hide_render = n not in fx


# --- Kit --------------------------------------------------------------------

def crescent(tag, mat, parent, r, a0, a1, wide, ybend=.0):
    """Flat blade-trail in the XZ plane, thin at both ends."""
    import bmesh
    bm = bmesh.new(); prev = None; N = 18
    for i in range(N + 1):
        u = i / N; a = math.radians(a0 + (a1 - a0) * u); w = wide * math.sin(math.pi * min(1, u * .55 + .45) ) * (u ** .6)
        pair = [bm.verts.new((math.cos(a) * q, ybend * u, math.sin(a) * q)) for q in (r - w, r + w * .15)]
        if prev: bm.faces.new((prev[0], prev[1], pair[1], pair[0]))
        prev = pair
    me = bpy.data.meshes.new(tag); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(tag, me); bpy.context.scene.collection.objects.link(ob); ob.parent = parent
    ob.data.materials.append(mat); return ob


def sword(R, blade, length=.85, w=.13, s=-1, ink=None):
    m, k = R.m, ink or R.ink; h = R.hold(s)
    cone('grip', m['leather'], (0, 0, 0), .045, .045, .26, h, ink=k * .6)
    box('guard', m['gold'], (0, 0, .15), (.30, .10, .07), h, ink=k * .7, bevel=.02)
    box('blade', m[blade], (0, 0, .18 + length / 2), (w, .05, length), h, ink=k, bevel=.015)
    cone('tip', m[blade], (0, 0, .18 + length + .085), w * .5, 0, .15, h, verts=4, ink=k).scale = (1, .4, 1)
    return h


def cape(R, mat, length=.80, wide=.33, z=1.30, back=-.20):
    p = empty('cape', R.body, (back, 0, z))
    c = cone('capecloth', R.m[mat], (-.06, 0, -length / 2), wide * 1.25, wide * .72, length, p, ink=R.ink, verts=20)
    c.scale = (.32, 1, 1); c.rotation_euler = (0, math.radians(8), 0)
    R.swing.append((p, 1)); return p


def visor(R, mat, x=.25, z=.22, w=.34, h=.09):
    box('visor', R.m[mat], (x, 0, z), (.10, w, h), R.head, ink=0, bevel=.03)


def helm(R, mat, r=.30, z=.24):
    ball('helm', R.m[mat], (0, 0, z), (r, r * .95, r * .98), R.head, ink=R.ink)
    box('jaw', R.m['dark'], (.17, 0, z - .17), (.20, .30, .12), R.head, ink=R.ink * .7, bevel=.04)


# --- Moves. Every pose is (hands, feet, extras). -----------------------------

FEET = {1: (-.12, .19, .10), -1: (.14, -.19, .10)}


def blend(a, b, u):
    if isinstance(a, dict): return {k: blend(a[k], b[k], u) for k in a}
    if isinstance(a, tuple): return tuple(blend(x, y, u) for x, y in zip(a, b))
    return a + (b - a) * u


def stride(p, reach=.36, lift=.20):
    p %= 1
    if p < .55: return reach * (1 - 2 * p / .55), 0
    t = (p - .55) / .45; e = t * t * (3 - 2 * t)
    return -reach + 2 * reach * e, lift * math.sin(math.pi * t)


class Mover:
    """rest/ready hold the weapon stance; `attack` is five full poses."""

    def __init__(self, R, rest, grip, attack, run=None, hip=.0):
        self.R, self.rest, self.grip, self.attack = R, rest, grip, attack
        self.run = run or (rest, grip)

    def idle(self, i, n):
        b = math.sin(math.tau * i / n)
        up = lambda h: {s: (v[0], v[1], v[2] + .018 * b) for s, v in h.items()}
        self.R.pose(up(self.rest), FEET, loc=(0, 0, .016 * b - .02), look=(0, 2 * b, 0), grip=self.grip, sway=2 * b)

    def move(self, i, n):
        p = i / n; hand, grip = self.run; feet = {}
        for s in (1, -1):
            x, z = stride(p + (0 if s == 1 else .5)); feet[s] = (x, s * .15, .10 + z)
        c = math.cos(math.tau * p); bob = -math.cos(2 * math.tau * (p + .04))
        hand = {s: (v[0] - s * .13 * c, v[1], v[2] + .03 * bob) for s, v in hand.items()}
        self.R.pose(hand, feet, loc=(.03, 0, .045 * bob - .03), rot=(0, 10, 7 * c), look=(0, -7, -6 * c), grip=grip, sway=20 + 6 * bob)

    def hit(self, i, n):
        k = dict(self.attack[i]); self.R.pose(k.pop('hand'), k.pop('foot', FEET), **k)

    def death(self, i, n):
        u = (0, .22, .60, 1, .94, 1)[i]
        far = {1: (-.10, .74, 1.38), -1: (-.05, -.76, 1.30)}
        k = min(1, u * 1.6)
        self.R.pose(blend(self.rest, far, k), {1: (.10 + .1 * u, .24, .10), -1: (.16, -.24, .10 + .16 * math.sin(math.pi * u))},
                    loc=(-.05 * u, 0, -.10 * math.sin(math.pi * min(1, u))), rot=(0, -10 * k, 0), look=(0, -16 * k, 14 * k),
                    grip={s: tuple(v) for s, v in self.grip.items()}, fall=-84 * u ** 1.4, sway=10)


def slash(rest, grip, trail='slash', reach=.52, off=None, lunge=.12):
    """Wind up over the shoulder, cut down through the front, settle."""
    o = off or rest[1]; og = grip.get(1, (0, 0, 0)); step = {1: (-.24, .20, .10), -1: (.30, -.18, .10)}
    f = lambda r, g, **k: dict(hand={-1: r, 1: k.pop('o', o)}, grip={-1: g, 1: og}, **k)
    return [f((-.16, -.48, 1.58), (0, -58, 0), loc=(-.06, 0, .02), rot=(0, -10, -26), look=(0, 6, 20), sway=-6),
            f((reach, -.16, 1.18), (0, 74, 0), loc=(lunge, 0, -.05), rot=(0, 16, 22), look=(0, -8, -14), foot=step, sway=26, fx=(trail,)),
            f((reach * .86, -.02, .78), (0, 122, 0), loc=(lunge, 0, -.08), rot=(0, 20, 30), look=(0, -10, -18), foot=step, sway=20, fx=(trail + '2',)),
            f((reach * .72, -.16, .84), (0, 98, 0), loc=(lunge * .5, 0, -.05), rot=(0, 10, 14), foot=step, sway=10),
            f(blend(rest[-1], (reach * .7, -.2, .9), .3), blend(tuple(grip[-1]), (0, 90, 0), .3), sway=4)]


def trails(R, mat, r=1.12):
    p = empty('trail', R.body, (.10, -.20, 1.16))
    R.fx['slash'] = [crescent('sl', R.m[mat], p, r, 118, 2, .34)]
    R.fx['slash2'] = [crescent('sl2', R.m[mat], p, r * .98, 40, -34, .16)]


# --- Heroes -----------------------------------------------------------------

def rael():
    m = mats(navy='#2f5aa8', plate='#3f7fd6', red='#c23b46')
    R = Rig(m, 'navy', 'plate', pads=.25, bulk=1.10, ink=.028)
    cape(R, 'red', .86, .36); helm(R, 'plate'); visor(R, 'cyan')
    box('crest', m['gold'], (-.04, 0, .56), (.44, .07, .15), R.head, ink=R.ink, bevel=.03)
    ball('core', m['cyan'], (.30, 0, 1.14), (.05, .10, .10), R.body, ink=0)
    for s in (1, -1): box(f'trim{s}', m['gold'], (0, s * .52, 1.27), (.30, .10, .06), R.body, rot=(s * -24, 0, 0), ink=R.ink * .5, bevel=.02)
    sword(R, 'cyan', .92, .15); trails(R, 'cyan', 1.2)
    rest = {1: (.20, .46, .86), -1: (.30, -.46, .92)}; grip = {-1: (0, 22, 0)}
    return Mover(R, rest, grip, slash(rest, grip), run=({1: (.22, .42, .98), -1: (.12, -.52, .88)}, {-1: (0, -48, 0)}))


def engineer():
    m = mats(tan='#c08a4a', vest='#e07b2a', hat='#ffc531', pack='#5c6b7c')
    R = Rig(m, 'tan', 'vest', boots='leather', gloves='leather', bulk=1.06, ink=.028)
    ball('face', m['skin'], (.03, 0, .16), (.25, .24, .22), R.head, ink=R.ink)
    ball('hat', m['hat'], (-.01, 0, .30), (.31, .30, .23), R.head, ink=R.ink); cone('brim', m['hat'], (.05, 0, .25), .37, .36, .05, R.head, ink=R.ink)
    box('ridge', m['hat'], (0, 0, .52), (.40, .09, .07), R.head, ink=R.ink * .7, bevel=.02)
    box('gog', m['cyan'], (.27, 0, .17), (.06, .34, .10), R.head, ink=R.ink * .7, bevel=.03)
    box('pack', m['pack'], (-.36, 0, 1.12), (.28, .50, .52), R.body, ink=R.ink, bevel=.06)
    cone('pipe', m['steel'], (-.38, .16, 1.52), .06, .06, .34, R.body, ink=R.ink * .7); ball('lamp', m['amber'], (-.38, -.16, 1.44), (.08, .08, .08), R.body, ink=R.ink * .6)
    h = R.hold(-1)
    cone('shaft', m['steel'], (0, 0, .30), .055, .055, .95, h, ink=R.ink)
    cone('nut', m['steel'], (0, 0, .84), .19, .19, .14, h, verts=6, rot=(90, 0, 0), ink=R.ink, smooth=False)
    for s in (1, -1): box(f'jaw{s}', m['steel'], (s * .13, 0, 1.02), (.12, .13, .26), h, rot=(0, s * -8, 0), ink=R.ink, bevel=.02)
    trails(R, 'hot', 1.16)
    rest = {1: (.26, .42, .88), -1: (.28, -.46, .90)}; grip = {-1: (0, 14, 0)}
    return Mover(R, rest, grip, slash(rest, grip), run=({1: (.2, .42, .96), -1: (.06, -.50, .96)}, {-1: (0, -40, 0)}))


def scout():
    m = mats(moss='#3f9a52', hood='#2f7a45', leaf='#7ccf5a')
    R = Rig(m, 'dark', 'moss', boots='leather', gloves='leather', bulk=.92, ink=.028)
    cape(R, 'hood', .92, .34, z=1.34, back=-.16)
    ball('face', m['void'], (.06, 0, .18), (.22, .21, .20), R.head, ink=0)
    ball('hoodb', m['hood'], (-.05, 0, .22), (.30, .29, .30), R.head, ink=R.ink); cone('hoodt', m['hood'], (-.22, 0, .40), .20, 0, .40, R.head, rot=(0, -62, 0), ink=R.ink)
    for s in (1, -1): ball(f'eye{s}', m['lime'], (.245, s * .08, .19), (.04, .045, .035), R.head, ink=0)
    cone('quiv', m['leather'], (-.30, -.14, 1.24), .10, .12, .56, R.body, rot=(-22, -14, 0), ink=R.ink)
    for k in (-1, 0, 1): cone(f'fl{k}', m['leaf'], (-.40 + k * .03, -.27 + k * .07, 1.58), .05, .03, .16, R.body, rot=(-22, -14, 0), ink=R.ink * .6)
    h = R.hold(1); tips = []
    for s in (1, -1):
        pts = [(0, 0, s * .08), (.05, 0, s * .34), (-.06, 0, s * .58), (-.20, 0, s * .74)]
        for i, (a, b) in enumerate(zip(pts, pts[1:])): span(limb(f'bow{s}{i}', m['leaf'], .055 - i * .01, .045 - i * .01, h, R.ink), a, b)
        tips.append(pts[-1])
    def string(tag, nock):
        o = []
        for i, t in enumerate(tips): c = limb(f'{tag}{i}', m['white'], .012, .012, h, 0); span(c, t, nock); o.append(c)
        return o
    R.fx['slack'] = string('st', (-.20, 0, 0)); R.fx['drawn'] = string('sd', (-.52, 0, 0))
    a = limb('shaft', m['steel'], .022, .022, h, R.ink * .5); span(a, (-.52, 0, 0), (.24, 0, 0))
    R.fx['drawn'] += [a, cone('ahead', m['lime'], (.30, 0, 0), .06, 0, .16, h, rot=(0, 90, 0), ink=R.ink * .6)]
    z = limb('streak', m['lime'], .02, .055, h, 0); span(z, (.16, 0, 0), (.78, 0, 0)); R.fx['loose'] = [z]
    rest = {1: (.44, .26, 1.02), -1: (.10, -.42, .92)}; grip = {1: (0, 12, 0)}
    aim = {1: (.58, .14, 1.26), -1: (.06, -.10, 1.27)}
    f = lambda hand, fx, **k: dict(hand=hand, grip={1: (0, 0, 0)}, fx=fx, **k)
    atk = [f(aim, ('drawn',), rot=(0, 0, -20), look=(0, 0, 18)), f({1: aim[1], -1: (-.16, -.34, 1.30)}, ('slack', 'loose'), rot=(0, -4, -22), look=(0, 0, 20), sway=8),
           f({1: (.56, .15, 1.24), -1: (-.20, -.42, 1.26)}, ('slack',), rot=(0, -6, -20), look=(0, 0, 18), sway=6),
           f(blend(aim, rest, .5), ('slack',), rot=(0, 0, -10)), dict(hand=blend(aim, rest, .85), grip=grip, fx=('slack',))]
    M = Mover(R, rest, grip, atk, run=({1: (.36, .34, .94), -1: (.12, -.44, .96)}, {1: (0, 38, 0)}))
    base = R.pose
    R.pose = lambda *p, **k: base(*p, **{**k, 'fx': k.get('fx') or ('slack',)})
    return M


def pyro():
    m = mats(wine='#8f2436', coat='#c8323f', char='#3a2430')
    R = Rig(m, 'char', 'coat', bulk=.98, pads=.19, ink=.028)
    skirt = empty('skirtp', R.body, (0, 0, .86)); k = cone('skirt', m['coat'], (-.04, 0, -.22), .38, .24, .50, skirt, ink=R.ink); k.scale = (.9, 1, 1)
    helm(R, 'wine'); visor(R, 'hot', w=.30, h=.07)
    for i, (x, z, r, h, t) in enumerate([(0, .60, .17, .46, -12), (-.17, .52, .13, .36, -42), (.12, .54, .10, .28, 16)]):
        cone(f'fh{i}', m['flame'], (x, 0, z), r, 0, h, R.head, rot=(0, t, 0), ink=R.ink, verts=10)
    cone('fhc', m['hot'], (.02, 0, .56), .09, 0, .28, R.head, rot=(0, -8, 0), ink=0, verts=10).location = (.08, -.05, .56)
    cone('tank', m['steel'], (-.34, 0, 1.12), .17, .17, .48, R.body, ink=R.ink); cone('band', m['flame'], (-.34, 0, 1.16), .18, .18, .08, R.body, ink=0)
    h = R.hold(-1)
    cone('noz', m['steel'], (.20, 0, .02), .075, .10, .44, h, rot=(0, 90, 0), ink=R.ink); cone('mouth', m['gold'], (.44, 0, .02), .10, .13, .10, h, rot=(0, 90, 0), ink=R.ink)
    ball('pilot', m['hot'], (.54, 0, .02), (.08, .07, .07), h, ink=0)
    def blaze(tag, L, r):
        o = [cone(f'{tag}o', m['flame'], (.52 + L / 2, 0, .02), .06, r, L, h, rot=(0, 90, 0), ink=0), ball(f'{tag}e', m['flame'], (.52 + L, 0, .02), (r * .95, r, r), h, ink=0),
             cone(f'{tag}i', m['hot'], (.52 + L * .42, -.02, .05), .05, r * .62, L * .84, h, rot=(0, 90, 0), ink=0), ball(f'{tag}h', m['hot'], (.52 + L * .84, -r * .5, .02 + r * .5), (r * .56, r * .5, r * .5), h, ink=0)]
        for i, (x, y, z) in enumerate([(1.0, .5, .9), (.72, -.6, 1.1), (1.12, -.3, -.6)]): o.append(ball(f'{tag}p{i}', m['flame'], (.52 + L * x, r * y, r * z), (r * .42,) * 3, h, ink=0))
        return o
    R.fx['burst'] = blaze('b1', .50, .22); R.fx['burst2'] = blaze('b2', .62, .30); R.fx['burst3'] = blaze('b3', .34, .15)
    rest = {1: (.26, .42, .92), -1: (.30, -.38, .98)}; grip = {-1: (0, 8, 0)}
    fwd = {1: (.24, .10, 1.12), -1: (.50, -.18, 1.14)}
    f = lambda fx, x=0, **q: dict(hand={1: fwd[1], -1: (fwd[-1][0] - x, *fwd[-1][1:])}, grip={-1: (0, 0, 0)}, fx=fx, foot={1: (-.24, .2, .1), -1: (.26, -.2, .1)}, **q)
    atk = [f((), .12, loc=(-.04, 0, -.02), rot=(0, -4, 0)), f(('burst',), rot=(0, 7, 4)), f(('burst2',), .05, rot=(0, 5, 4)), f(('burst3',), .03, rot=(0, 4, 2)), dict(hand=blend(fwd, rest, .7), grip=grip)]
    return Mover(R, rest, grip, atk)


# --- Soldiers: same trooper, more armour each tier ---------------------------

def soldier(t):
    c = dict(t1=('#4f8f4a', '#5fb05a'), t2=('#4f8f4a', '#86b54a'), t3=('#3f8a4c', '#c3d0dc'), t4a=('#2f5fa6', '#6fb6ff'), t4b=('#8a4a2a', '#ffc23d'))[t]
    m = mats(suit=c[0], plate=c[1], red='#d8413c'); tier = SOLDIERS.index(t)
    R = Rig(m, 'suit', 'plate', bulk=(1, 1.04, 1.10, 1.18, 1.18)[tier], pads=(0, .17, .21, .25, .24)[tier], ink=.036)
    helm(R, 'plate', .31); visor(R, 'amber' if t != 't4a' else 'white', h=.10)
    if tier >= 2: box('crest', m['gold' if t != 't4b' else 'red'], (-.06, 0, .56), (.42, .09, .16), R.head, ink=R.ink, bevel=.03)
    if t == 't4b':
        for s in (1, -1): cone(f'horn{s}', m['steel'], (.02, s * .30, .42), .08, 0, .34, R.head, rot=(s * -48, 0, 0), ink=R.ink, verts=10)
    rest = {1: (.24, .44, .90), -1: (.28, -.46, .90)}; grip = {-1: (0, 24, 0)}; off = None
    if t == 't4b':
        # Two-handed greatsword: all attack, no shield.
        sword(R, 'amber', 1.10, .20); trails(R, 'hot', 1.36)
        rest = {1: (.34, .06, .92), -1: (.32, -.24, .86)}; grip = {-1: (0, 6, 0)}
    else:
        sword(R, 'steel' if tier < 2 else 'white', (.56, .66, .74, .70)[tier], .14); trails(R, 'white', (.92, 1.0, 1.06, 1.02)[tier])
    if t in ('t2', 't3', 't4a'):
        h = R.hold(1); w, z = dict(t2=(.40, .46), t3=(.50, .62), t4a=(.66, .92))[t]
        box('shield', m['plate'], (.12, 0, -.02), (.09, w, z), h, ink=R.ink, bevel=.05); box('rim', m['steel'], (.09, 0, -.02), (.08, w + .09, z + .09), h, ink=R.ink, bevel=.05)
        box('boss', m['gold' if t != 't4a' else 'white'], (.18, 0, .02), (.06, w * .34, z * .42), h, ink=R.ink * .6, bevel=.03)
        rest[1] = (.42, .30, .98); grip[1] = (0, 0, 18); off = (.44, .30, 1.02)
    run = ({**rest, -1: (.12, -.50, .88)}, {**grip, -1: (0, -34, 0)})
    return Mover(R, rest, grip, slash(rest, grip, off=off), run=run)


def sentry():
    m = mats(hull='#e08a3a', plate='#c9772f'); root = empty('root'); k = .034
    for i in range(3):
        a = math.tau * i / 3 + math.pi / 2; e = (math.cos(a) * .44, math.sin(a) * .44, .05)
        span(limb(f'leg{i}', m['steel'], .07, .06, root, k), (0, 0, .46), e); ball(f'toe{i}', m['dark'], e, (.12, .12, .06), root, ink=k)
    cone('post', m['dark'], (0, 0, .46), .16, .14, .20, root, ink=k)
    g = empty('gun', root, (0, 0, .70)); ball('hullb', m['hull'], (-.05, 0, 0), (.32, .27, .25), g, ink=k); box('back', m['dark'], (-.30, 0, 0), (.20, .30, .24), g, ink=k)
    ball('eye', m['cyan'], (.10, -.10, .20), (.08, .08, .07), g, ink=k * .6)
    b = empty('brl', g)
    for s in (1, -1): cone(f'br{s}', m['steel'], (.42, s * .10, 0), .065, .065, .46, b, rot=(0, 90, 0), ink=k); cone(f'mz{s}', m['dark'], (.64, s * .10, 0), .085, .085, .10, b, rot=(0, 90, 0), ink=k)
    print('SENTRY muzzle reach', round(.70 * PPU['sentry'] / 2), 'lift', round(.70 * math.cos(math.radians(ELEVATION)) * PPU['sentry'] / 2))
    return root, lambda f: setattr(b, 'location', ((0, -.14, -.05)[f], 0, 0))


# --- Render -----------------------------------------------------------------

only = A['unit'].split(',') if 'unit' in A else [*HEROES, *SOLDIERS, 'sentry']
for u in only:
    kind = 'hero' if u in HEROES else 'sentry' if u == 'sentry' else 'soldier'
    d = f'{OUT}/{u if kind == "hero" else kind}'; pre = 't1' if kind != 'soldier' else u
    reset(CELL, PPU[kind], 40)
    if kind == 'sentry':
        root, pose = sentry()
        for h in ([-1] if PREVIEW else range(-4, 5)):
            root.rotation_euler = (0, 0, math.radians(h * 22.5))
            for f in range(3): pose(f); shoot(f'{d}/{pre}_{"idle" if f == 0 else "attack"}_{h % 16}_{max(0, f - 1)}.png')
        continue
    M = globals()[u]() if kind == 'hero' else soldier(u)
    for r, (v, yaw) in enumerate(VIEWS.items()):
        M.R.root.rotation_euler = (0, 0, math.radians(yaw))
        for st, n in FRAMES.items():
            fn = M.hit if st == 'attack' else getattr(M, st)
            for i in ([{'idle': 0, 'move': 1, 'attack': 1, 'death': 3}[st]] if PREVIEW else range(n)):
                fn(i, n); shoot(f'{d}/{pre}_{st}_{r}_{i}.png')
