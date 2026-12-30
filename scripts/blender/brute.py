"""Veth Brute: knuckle-walking armoured hulk. Walk, slam and collapse in three views."""
import sys, os, math
sys.path.insert(0, os.path.dirname(__file__))
from lastlight import *

A = args(); OUT = A.get('out', '/tmp/brute'); ONLY = A.get('only')
sc = reset(cell=192, px_per_unit=float(A.get('ppu', 46)), foot_px=30)

chitin = toon('chitin', '#454063'); plate = toon('plate', '#8a56a0', light=.5); bone = toon('bone', '#e2cf9e')
rim = toon('rim', '#33213f'); eye = glow('eye', '#ffd23c', 1.4); vein = glow('vein', '#ff9a2e', 1.1)

root = empty('root'); body = empty('body', root)
hips = ball('hips', chitin, (-.42, 0, .78), (.36, .40, .34), body)
torso = ball('torso', chitin, (.08, 0, 1.02), (.56, .56, .50), body, rot=(0, -18, 0))
# Overlapping back plates: the brute's identifying silhouette.
# Each plate sits on a wider dark lip, so the shingles stay separate at 50 px.
for i, (x, z, s, r) in enumerate([(-.62, .98, .40, -62), (-.34, 1.30, .52, -38), (.10, 1.46, .60, -10)]):
    ball(f'lip{i}', rim, (x - .03, 0, z - .03), (s * .74, s * 1.14, s * .36), body, rot=(0, r, 0))
    ball(f'crack{i}', vein, (x + .01, 0, z + .01), (s * .635, s * 1.05, s * .40), body, rot=(0, r, 0), ink=0)
    ball(f'plate{i}', plate, (x + .05, 0, z + .05), (s * .60, s * 1.02, s * .42), body, rot=(0, r, 0))
for i, (x, z) in enumerate([(-.60, 1.36), (-.24, 1.70), (.16, 1.86)]):
    cone(f'spine{i}', bone, (x, 0, z), .11, .0, .34, body, rot=(0, -38 + i * 14, 0), verts=12)
head = empty('head', body, (.70, 0, 1.12)); head.scale = (1.22, 1.22, 1.22)
ball('skull', plate, (.05, 0, .04), (.27, .27, .22), head)
ball('jaw', chitin, (.12, 0, -.14), (.24, .23, .13), head)
for s in (1, -1):
    ball(f'eye{s}', eye, (.25, s * .13, .05), (.07, .075, .055), head, ink=0)
    cone(f'tusk{s}', bone, (.30, s * .17, -.08), .06, 0, .26, head, rot=(0, 28, 0), verts=10)

arms = {}; legs = {}
for s in (1, -1):
    arms[s] = dict(up=limb(f'ua{s}', chitin, .20, .19, body), fo=limb(f'fa{s}', chitin, .22, .30, body),
                   guard=ball(f'gu{s}', plate, (0, 0, 0), (.31, .34, .25), body),
                   fist=ball(f'fi{s}', chitin, (0, 0, 0), (.28, .27, .23), body),
                   pad=ball(f'pa{s}', plate, (.20, s * .60, 1.26), (.36, .33, .30), body, rot=(s * -22, 0, 0)))
    for k in (-1, 0, 1):
        ball(f'kn{s}{k}', bone, (.20, k * .13, -.03), (.075, .065, .07), arms[s]['fist'], ink=.02)
    cone(f'sp{s}', bone, (.02, s * .10, .30), .10, 0, .32, arms[s]['pad'], rot=(s * -24, -8, 0), verts=12)
    legs[s] = dict(th=limb(f'th{s}', chitin, .22, .17, body), sh=limb(f'sh{s}', chitin, .17, .15, body),
                   foot=ball(f'fo{s}', rim, (0, 0, 0), (.25, .19, .12), body))


def pose(hand, foot, body_loc=(0, 0, 0), body_rot=(0, 0, 0), head_rot=(0, 0, 0)):
    body.location = body_loc; body.rotation_euler = [math.radians(a) for a in body_rot]
    head.rotation_euler = [math.radians(a) for a in head_rot]
    bpy.context.view_layer.update()
    inv = body.matrix_world.inverted() @ root.matrix_world
    for s in (1, -1):
        sh = Vector((.20, s * .62, 1.16)); h = inv @ Vector(hand[s])
        e = knee(sh, h, .56, .56, (-.5, s * .9, .1))
        span(arms[s]['up'], sh, e); span(arms[s]['fo'], e, h)
        arms[s]['fist'].location = h
        arms[s]['guard'].location = e.lerp(h, .42)
        arms[s]['guard'].rotation_mode = 'QUATERNION'; arms[s]['guard'].rotation_quaternion = (h - e).to_track_quat('Z', 'Y')
        hp = Vector((-.42, s * .30, .72)); f = inv @ Vector(foot[s])
        k = knee(hp, f, .40, .42, (1, s * .35, 0))
        span(legs[s]['th'], hp, k); span(legs[s]['sh'], k, f)
        legs[s]['foot'].location = f + Vector((.09, 0, -.02))


def stride(ph, x0, y, reach, lift, z0):
    """Planted for 60% of the cycle, then swings through: weight, not a sine slide."""
    ph %= 1
    if ph < .6:
        return (x0 + reach * (1 - 2 * ph / .6), y, z0)
    t = (ph - .6) / .4; e = t * t * (3 - 2 * t)
    return (x0 - reach + 2 * reach * e, y, z0 + lift * math.sin(math.pi * t))


def walk(i, n):
    p = i / n
    hand = {s: stride(p + (0 if s == 1 else .5), .50, s * .74, .34, .30, .22) for s in (1, -1)}
    foot = {s: stride(p + (.5 if s == 1 else 0) + .1, -.42, s * .36, .27, .20, .12) for s in (1, -1)}
    bob = math.cos(4 * math.pi * (p + .05))
    pose(hand, foot, (0, .05 * math.sin(2 * math.pi * p), .055 * bob),
         (5 * math.sin(2 * math.pi * p), 3 * bob, 5 * math.cos(2 * math.pi * p)), (0, -4 * bob, -5 * math.cos(2 * math.pi * p)))


REST_H = {s: (.52, s * .74, .22) for s in (1, -1)}; REST_F = {s: (-.42, s * .38, .12) for s in (1, -1)}


def lerp_keys(keys, t):
    for (t0, a), (t1, b) in zip(keys, keys[1:]):
        if t <= t1:
            u = (t - t0) / (t1 - t0) if t1 > t0 else 1
            return [tuple(x + (y - x) * u for x, y in zip(p, q)) for p, q in zip(a, b)]
    return keys[-1][1]


# Each key: hand (x, |y|, z), body loc, body rot, head rot. Fast drop, long settle.
SLAM = [(0, [(.52, .74, .22), (0, 0, 0), (0, 0, 0), (0, 0, 0)]),
        (.30, [(.20, .66, 1.75), (-.10, 0, .16), (0, -34, 0), (0, 22, 0)]),
        (.42, [(.10, .60, 1.98), (-.12, 0, .22), (0, -42, 0), (0, 26, 0)]),
        (.56, [(.98, .42, .24), (.12, 0, -.10), (0, 20, 0), (0, -12, 0)]),
        (.72, [(.94, .44, .22), (.10, 0, -.08), (0, 16, 0), (0, -10, 0)]),
        (1, [(.52, .74, .22), (0, 0, 0), (0, 0, 0), (0, 0, 0)])]
FALL = [(0, [(.52, .74, .22), (0, 0, 0), (0, 0, 0), (0, 0, 0)]),
        (.22, [(.30, .95, .95), (-.12, 0, .10), (0, -30, 0), (0, 30, 0)]),
        (.45, [(.62, 1.05, .45), (.05, 0, -.28), (10, 4, 0), (0, 10, 0)]),
        (.62, [(.84, .96, .12), (.12, 0, -.58), (24, 12, 8), (0, -10, 14)]),
        (.76, [(.85, .97, .14), (.14, 0, -.50), (20, 9, 8), (0, -4, 14)]),
        (1, [(.86, .98, .12), (.14, 0, -.64), (27, 12, 9), (0, -10, 18)])]


def keyed(keys):
    def f(i, n):
        h, b, r, hd = lerp_keys(keys, i / (n - 1))
        pose({s: (h[0], s * h[1], h[2]) for s in (1, -1)}, REST_F, b, r, hd)
    return f


def fall(i, n):
    keyed(FALL)(i, n)
    out = i / (n - 1) > .6  # the lights go out as it hits the ground
    for o in bpy.data.objects:
        if o.name.startswith(('eye', 'crack')): o.hide_render = out


VIEWS = {'side': 0, 'down': -78, 'up': 78}   # a few degrees off square keeps both arms visible
STATES = {'move': (walk, 10), 'attack': (keyed(SLAM), 9), 'death': (fall, 9)}
for st, (fn, n) in STATES.items():
    for v, yaw in VIEWS.items():
        root.rotation_euler = (0, 0, math.radians(yaw))
        for i in range(n):
            if ONLY and f'{st}_{v}_{i}' not in ONLY.split(','): continue
            fn(i, n); shoot(f'{OUT}/{st}_{v}_{i:02d}.png')
