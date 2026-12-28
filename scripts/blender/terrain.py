"""Map backdrop: sculpted Mars ground with the road and tower pads built in.

Input is layout.json (dense path and pads in world px), so what is painted is
exactly what the game walks and builds on. Same camera and light as the units.
"""
import sys, os, math, json
sys.path.insert(0, os.path.dirname(__file__))
from lastlight import *
import numpy as np

A = args(); L = json.load(open(A['layout'])); OUT = A['out']; SCALE = float(A.get('scale', 1.5))
W, H, SEED = 1280, 720, int(A.get('seed', 7341))
SE, CE = math.sin(math.radians(ELEVATION)), math.cos(math.radians(ELEVATION))
rng = np.random.default_rng(SEED)

sc = reset(cell=64, px_per_unit=1, foot_px=0)
sc.render.resolution_x, sc.render.resolution_y = int(W * SCALE), int(H * SCALE)
sc.render.film_transparent = False
cam = sc.camera; cam.data.ortho_scale = W; cam.data.clip_end = 5000
cam.location = Vector((W / 2, -H / 2 / SE, 0)) + Vector((0, -CE, SE)) * 1500


def noise(shape, cell, octaves=4):
    """Value noise, smooth-interpolated, 0..1."""
    h, w = shape; out = np.zeros(shape); amp = 1; tot = 0
    for _ in range(octaves):
        gh, gw = int(h / cell) + 3, int(w / cell) + 3
        g = rng.random((gh, gw))
        y, x = np.arange(h) / cell, np.arange(w) / cell
        yi, xi = y.astype(int), x.astype(int); fy, fx = y - yi, x - xi
        fy, fx = (fy * fy * (3 - 2 * fy))[:, None], (fx * fx * (3 - 2 * fx))[None]
        a = g[yi][:, xi] * (1 - fx) + g[yi][:, xi + 1] * fx
        b = g[yi + 1][:, xi] * (1 - fx) + g[yi + 1][:, xi + 1] * fx
        out += amp * (a * (1 - fy) + b * fy); tot += amp; amp *= .5; cell = max(2, cell / 2)
    return out / tot


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


PATH = np.array(L['path']); PADS = np.array(L['pads'], float)


def path_dist(X, Y):
    d = np.full(X.shape, 1e9)
    for (ax, ay), (bx, by) in zip(PATH[:-1], PATH[1:]):
        vx, vy = bx - ax, by - ay; q = vx * vx + vy * vy or 1
        t = np.clip(((X - ax) * vx + (Y - ay) * vy) / q, 0, 1)
        np.minimum(d, np.hypot(X - ax - t * vx, Y - ay - t * vy), out=d)
    return d


def pad_dist(X, Y):
    return np.min([np.hypot(X - x, (Y - y) / SE) for x, y in PADS], axis=0)


# Heightfield, sampled in screen px at ground level, with a skirt past every edge.
STEP = 3; M = 120
xs = np.arange(-M, W + M + 1, STEP); ys = np.arange(-M, H + M + 160, STEP)
X, Y = np.meshgrid(xs, ys); shape = X.shape
dp, dd = path_dist(X, Y), pad_dist(X, Y)
wob = noise(shape, 26, 3)
# Buildings get level ground too: (x, y, radius).
BUILT = [(1196, 640, 34), (1128, 652, 22), (1236, 676, 10), (1080, 632, 24), (30, 160, 40), (30, 255, 40)]
clear = np.minimum(dp - 40, dd - 44)              # px of room before the road or a pad
for bx, by, br in BUILT: clear = np.minimum(clear, np.hypot(X - bx, (Y - by) / SE) - br - 22)
edge = np.minimum.reduce([X, W - X, Y, H - Y])    # mesas gather at the border and frame the play area
n = noise(shape, 62, 3) + .26 * (1 - smooth(0, 170, edge)) + .06 * smooth(60, 170, clear)
def terrace(level, room):
    return smooth(0, .028, n + .10 * (wob - .5) - level) * smooth(room, room + 9, clear + 26 * (wob - .5))
t1, t2, t3 = terrace(.60, 26), terrace(.71, 46), terrace(.82, 64)
Z = 24 * t1 + 22 * t2 + 22 * t3
Z += 3.0 * (noise(shape, 40, 3) - .5) * smooth(0, 30, clear)
Z -= 5 * (1 - smooth(19, 27, dp + 5 * (wob - .5)))  # sunken road bed
Z += 2.5 * np.exp(-((dp - 30) / 5) ** 2)            # with a soft berm
craters = []
for _ in range(400):
    if len(craters) >= 7: break
    cx, cy, r = rng.uniform(60, W - 60), rng.uniform(60, H - 60), rng.uniform(20, 46)
    j, i = int((cy + M) / STEP), int((cx + M) / STEP)
    if clear[j, i] < r + 12 or t1[max(0, j-9):j+9, max(0, i-9):i+9].max() > .3: continue
    if any(math.hypot(cx - a, cy - b) < r + c + 60 for a, b, c in craters): continue
    craters.append((cx, cy, r)); q = np.hypot(X - cx, (Y - cy) / SE) / r
    Z += np.where(q < 1, -17 * (1 - q ** 2) + 9 * q ** 4, 9 * np.exp(-((q - 1) / .20) ** 2))

verts = np.stack([X, -Y / SE, Z], -1).reshape(-1, 3)
hh, ww = shape; idx = np.arange(hh * ww).reshape(hh, ww)
faces = np.stack([idx[:-1, :-1], idx[1:, :-1], idx[1:, 1:], idx[:-1, 1:]], -1).reshape(-1, 4)
me = bpy.data.meshes.new('ground')
me.vertices.add(len(verts)); me.vertices.foreach_set('co', verts.ravel())
me.loops.add(faces.size); me.loops.foreach_set('vertex_index', faces.ravel())
me.polygons.add(len(faces)); me.polygons.foreach_set('loop_start', np.arange(0, faces.size, 4))
me.update(); me.validate()
me.polygons.foreach_set('use_smooth', np.ones(len(faces), bool))
uv = me.uv_layers.new(name='uv'); vx = X.ravel()[faces.ravel()]; vy = Y.ravel()[faces.ravel()]
x0, x1, y0, y1 = xs[0], xs[-1], ys[0], ys[-1]
uv.data.foreach_set('uv', np.stack([(vx - x0) / (x1 - x0), 1 - (vy - y0) / (y1 - y0)], -1).ravel())
ground = bpy.data.objects.new('ground', me); sc.collection.objects.link(ground)

# Colour texture, painted at output resolution: flat shapes, low contrast, no photo grain.
TS = SCALE; tw, th = int((x1 - x0) * TS), int((y1 - y0) * TS)
tx, ty = np.meshgrid(x0 + (np.arange(tw) + .5) / TS, y0 + (np.arange(th) + .5) / TS)
def up(a):  # bilinear resample of a grid field
    gy, gx = (ty[:, 0] - y0) / STEP, (tx[0] - x0) / STEP
    yi, xi = np.clip(gy.astype(int), 0, hh - 2), np.clip(gx.astype(int), 0, ww - 2)
    fy, fx = (gy - yi)[:, None], (gx - xi)[None]
    return (a[yi][:, xi] * (1 - fx) + a[yi][:, xi + 1] * fx) * (1 - fy) + (a[yi + 1][:, xi] * (1 - fx) + a[yi + 1][:, xi + 1] * fx) * fy
C = lambda h: np.array(lin(h))
def lay(img, col, m): return img * (1 - m[..., None]) + C(col) * m[..., None]
P = up(dp); K = up(clear); T1, T2, T3 = up(t1), up(t2), up(t3)
big, mid, fine = noise((th, tw), 150 * TS, 3), noise((th, tw), 42 * TS, 3), noise((th, tw), 9 * TS, 2)
img = np.ones((th, tw, 3)) * C('#b4623c')
img = lay(img, '#a95836', smooth(.52, .54, big)); img = lay(img, '#bd6c44', smooth(.60, .615, mid) * .8)
img = lay(img, '#9c4e30', smooth(.70, .71, fine) * .35)
img = lay(img, '#a2533a', smooth(.4, .6, T1)); img = lay(img, '#93483a', smooth(.4, .6, T2)); img = lay(img, '#84403a', smooth(.4, .6, T3))
for cx, cy, cr_ in craters:
    q = np.hypot(tx - cx, (ty - cy) / SE) / cr_ + .10 * (fine - .5)
    img = lay(img, '#c67a50', (1 - smooth(1.13, 1.16, q)) * smooth(.95, .98, q)); img = lay(img, '#94482f', 1 - smooth(.80, .83, q))
j = P + 5 * (fine - .5) + 7 * (mid - .5)
img = lay(img, '#96492e', (1 - smooth(31, 33, j)) * .75)      # dark shoulder
img = lay(img, '#d29a68', 1 - smooth(23, 24.5, j))            # pale packed road: units pop on it
img = lay(img, '#dfac7b', (1 - smooth(14, 15.5, j)) * smooth(.45, .47, mid))
for off in (9,): img = lay(img, '#bf8455', (1 - smooth(1.7, 2.7, np.abs(P - off + 2 * (fine - .5)))) * smooth(.40, .44, fine) * .8)
img = lay(img, '#bb8152', smooth(.73, .74, fine) * (1 - smooth(20, 22, j)) * .7)
rgba = np.ones((th, tw, 4), np.float32); rgba[..., :3] = img
im = bpy.data.images.new('paint', tw, th, float_buffer=True); im.colorspace_settings.name = 'Non-Color'
im.pixels.foreach_set(rgba[::-1].ravel())
m = bpy.data.materials.new('ground'); m.use_nodes = True; N = m.node_tree.nodes; K2 = m.node_tree.links; N.clear()
dif = N.new('ShaderNodeBsdfDiffuse'); dif.inputs[0].default_value = (1, 1, 1, 1)
s2r = N.new('ShaderNodeShaderToRGB'); ramp = N.new('ShaderNodeValToRGB'); tex = N.new('ShaderNodeTexImage'); tex.image = im
mul = N.new('ShaderNodeVectorMath'); mul.operation = 'MULTIPLY'; em = N.new('ShaderNodeEmission'); o = N.new('ShaderNodeOutputMaterial')
cr = ramp.color_ramp; cr.interpolation = 'CONSTANT'
cr.elements[0].position = 0; cr.elements[0].color = (.30, .22, .34, 1)
cr.elements[1].position = .30; cr.elements[1].color = (.62, .54, .60, 1)
for pos, c in ((.62, (1, 1, 1, 1)), (.985, (1.0, 1.0, 1.0, 1))): cr.elements.new(pos).color = c
K2.new(dif.outputs[0], s2r.inputs[0]); K2.new(s2r.outputs[0], ramp.inputs[0])
K2.new(ramp.outputs[0], mul.inputs[0]); K2.new(tex.outputs[0], mul.inputs[1]); K2.new(mul.outputs[0], em.inputs[0]); K2.new(em.outputs[0], o.inputs[0])
me.materials.append(m)


def at(x, y):
    j, i = int((y + M) / STEP), int((x + M) / STEP); return Vector((x, -y / SE, Z[j, i]))


# --- Dressing -------------------------------------------------------------
stone = toon('stone', '#8d4a38'); pale = toon('pale', '#c07a55'); steel = toon('steel', '#8492a0')
hull = toon('hull', '#2f7f86'); dark = toon('dark', '#3a4658'); trim = toon('trim', '#d99a35')
amber = glow('amber', '#ffc05a', 1.3); hive = toon('hive', '#4a3a62'); hive2 = toon('hive2', '#6b4a7e'); ooze = glow('ooze', '#6dff7a', 1.1)
crystal = toon('crystal', '#d8683c')


def rock(x, y, r, mat):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1); ob = bpy.context.object
    for v in ob.data.vertices: v.co *= 1 + rng.uniform(-.16, .16)
    ob.data.transform(Matrix.Diagonal((r * rng.uniform(.9, 1.3), r, r * rng.uniform(.7, 1.0), 1)))
    ob.location = at(x, y) + Vector((0, 0, r * .25)); ob.rotation_euler = (0, 0, rng.uniform(0, 6.3))
    finish(ob, mat, ink=1.1, smooth=False)


count = 0
for _ in range(6000):
    if count > 120: break
    x, y = rng.uniform(5, W - 5), rng.uniform(5, H - 5); j, i = int((y + M) / STEP), int((x + M) / STEP)
    near_cliff = t1[max(0, j-7):j+8, max(0, i-7):i+8].max() > .5 and t1[j, i] < .05
    if clear[j, i] < 10 or not (near_cliff or rng.random() < .012): continue
    for _ in range(rng.integers(1, 4)):
        rock(x + rng.uniform(-9, 9), y + rng.uniform(-6, 6), rng.uniform(2.5, 8 if near_cliff else 5), stone if rng.random() < .7 else pale)
    count += 1


def spot(x, y, need):
    j, i = int((y + M) / STEP), int((x + M) / STEP)
    print('SPOT', x, y, 'clear', round(float(clear[j, i])), 'need', need, 'height', round(float(Z[j, i]), 1))
    return at(x, y)


# Tower pads: the same octagon and trim the towers stand on.
for k, (x, y) in enumerate(PADS):
    p = at(x, y) + Vector((0, 0, 0))
    cone(f'pad{k}a', dark, p + Vector((0, 0, 1.5)), 31, 30, 5, verts=8, rot=(0, 0, 22.5), ink=1.4, smooth=False)
    cone(f'pad{k}b', steel, p + Vector((0, 0, 4.6)), 26, 25, 2, verts=8, rot=(0, 0, 22.5), ink=.8, smooth=False)
    cone(f'pad{k}c', dark, p + Vector((0, 0, 5.8)), 18, 18, 1, verts=8, rot=(0, 0, 22.5), ink=0, smooth=False)
    for q in range(4):
        a = math.pi / 4 + q * math.pi / 2
        box(f'pad{k}l{q}', trim, p + Vector((math.cos(a) * 27, math.sin(a) * 27, 5)), (7, 9, 5), rot=(0, 0, math.degrees(a)), ink=.8, bevel=1)

# Hive burrow at the spawn: the threat has a place it comes from.
sx, sy = PATH[0]
for side in (1, -1):
    for k, (dx, h, lean) in enumerate(((58, 34, 26), (40, 62, 22), (18, 88, 16), (-4, 70, 10))):
        p = at(max(2, sx + dx), sy + side * (40 + (k % 2) * 6))
        # Ribs curl over the road: two stacked cones, the upper one bending inward.
        t = side * lean
        cone(f'rib{side}{k}', hive if k % 2 else hive2, p + Vector((0, 0, h * .30)), 12, 8, h * .6, rot=(-t * .5, -8, 0), ink=1.4, verts=12)
        cone(f'tip{side}{k}', hive2 if k % 2 else hive, p + Vector((0, side * h * .16, h * .74)), 8.5, .8, h * .55, rot=(t * 1.6, -8, 0), ink=1.4, verts=12)
for x, y, r in ((74, 148, 12), (52, 134, 17), (84, 262, 11), (60, 274, 17), (30, 286, 12)):
    ball(f'sac{x}', hive2, at(x, y) + Vector((0, 0, r * .5)), (r, r, r * .9), ink=1.4)
    ball(f'sacg{x}', ooze, at(x, y) + Vector((-r * .25, -r * .55, r * .95)), (r * .42, r * .42, r * .42), ink=.8)

# Outpost Sigma at the exit: what the player is defending.
ex, ey = PATH[-1]
for s in (1, -1):
    b = at(1246, ey + s * 46)
    cone(f'gate{s}', dark, b + Vector((0, 0, 8)), 20, 18, 16, verts=8, ink=1.4, smooth=False)
    cone(f'gtow{s}', hull, b + Vector((0, 0, 36)), 14, 11, 42, verts=8, ink=1.4, smooth=False)
    cone(f'gcap{s}', trim, b + Vector((0, 0, 60)), 14, 12, 7, verts=8, ink=1.2, smooth=False)
    ball(f'glamp{s}', amber, b + Vector((0, 0, 68)), (6, 6, 6), ink=1)
for x, y, r in ((1196, 640, 34), (1128, 652, 22)):
    b = spot(x, y, r)
    cone(f'dome{x}r', dark, b + Vector((0, 0, 4)), r * 1.12, r * 1.08, 10, verts=16, ink=1.4, smooth=False)
    ball(f'dome{x}', hull, b + Vector((0, 0, 7)), (r, r, r * .8), ink=1.4)
    box(f'dome{x}d', dark, b + Vector((0, -r * .92, 9)), (r * .5, r * .3, r * .6), ink=1.1, bevel=2)
    box(f'dome{x}w', amber, b + Vector((0, -r * 1.08, 11)), (r * .24, 1, r * .24), ink=0, bevel=0)
b = spot(1236, 676, 10)
cone('mast', steel, b + Vector((0, 0, 40)), 3, 1.6, 80, verts=8, ink=1.1); ball('mastl', amber, b + Vector((0, 0, 82)), (4, 4, 4), ink=.9)
for k, (x, y) in enumerate(((1078, 622), (1092, 634), (1064, 640))):
    box(f'crate{k}', trim if k == 1 else hull, spot(x, y, 8) + Vector((0, 0, 6)), (15, 13, 13), rot=(0, 0, 20 * k), ink=1.1, bevel=1.2)
print('CRATERS', len(craters), 'ROCKGROUPS', count)
shoot(OUT)
