"""Map backdrop: sculpted ground with the road and tower pads built in.

Input is layout.json (dense path and pads in world px), so what is painted is
exactly what the game walks and builds on. Same camera and light as the units.
"""
import sys, os, math, json
sys.path.insert(0, os.path.dirname(__file__))
from lastlight import *
import numpy as np

A = args(); L = json.load(open(A['layout'])); OUT = A['out']; SCALE = float(A.get('scale', 1.5))
W, H = 1280, 720

# Ground colours: three base patches and a fleck, three mesa tops, crater rim and floor,
# road shoulder, bed, worn centre and rut; then loose stone and the ink-side shade.
MARS = dict(ground=('#b4623c', '#a95836', '#bd6c44', '#9c4e30'), mesa=('#a2533a', '#93483a', '#84403a'),
            crater=('#c67a50', '#94482f'), road=('#96492e', '#d29a68', '#dfac7b', '#bf8455', '#bb8152'),
            stone=('#8d4a38', '#c07a55'), shade=((.30, .22, .34, 1), (.62, .54, .60, 1)))
MOON = dict(ground=('#7f879c', '#767e94', '#8991a5', '#6c748b'), mesa=('#717990', '#646c85', '#585f79'),
            crater=('#99a1b3', '#626a82'), road=('#5f677f', '#b9bfcc', '#c9ced8', '#9aa1b3', '#979eb0'),
            stone=('#666e86', '#a3aabb'), shade=((.24, .24, .42, 1), (.56, .57, .72, 1)))
REGOLITH = dict(ground=('#8f8781', '#867e79', '#99918a', '#7a726f'), mesa=('#7f7773', '#716968', '#635c5e'),
                crater=('#aaa198', '#6b6466'), road=('#6e6664', '#cbc1b3', '#d8cfc1', '#ada295', '#a89e92'),
                stone=('#746c69', '#b3aa9f'), shade=((.27, .23, .36, 1), (.60, .56, .66, 1)))
# Man-made decks: `ground` is floor plates and seam, `mesa` the tops of the hull modules by height,
# `road` shoulder, walkway, worn plate, seam and edge line.
STATION = dict(ground=('#5f7384', '#586b7c', '#677c8d', '#46586a'), mesa=('#4c6072', '#566c7f', '#627a8d'),
               crater=('#8fa3b2', '#2c3a4a'), road=('#36475a', '#b4c3cd', '#c2d0d8', '#8ea0ae', '#4fc3d9'),
               stone=('#6f8496', '#90a4b4'), shade=((.24, .27, .42, 1), (.56, .60, .72, 1)))
DERELICT = dict(ground=('#5b5d75', '#54566d', '#63657e', '#40425a'), mesa=('#484a62', '#51536c', '#5c5e78'),
                crater=('#7f81a0', '#0d0f22'), road=('#33354c', '#a9a8bb', '#b7b6c8', '#83839a', '#d08a3c'),
                stone=('#6b6d86', '#8a8ca6'), shade=((.24, .22, .42, 1), (.56, .54, .72, 1)))
# Rock adrift in space. `void` is the dark behind it: base, two nebula tones, brightest wisps.
ASTEROID = dict(ground=('#94765c', '#8a6d55', '#9e8066', '#7b604c'), mesa=('#836750', '#745a4a', '#654e45'),
                crater=('#b09070', '#6f5747'), road=('#6f5646', '#d6bd98', '#e2ccaa', '#bda17e', '#b59a78'),
                stone=('#77604f', '#b0957a'), shade=((.26, .23, .38, 1), (.60, .55, .64, 1)), void=('#10132e', '#171b3e', '#1f2450', '#2b2f66'))
FRONTIER = dict(ground=('#5b6494', '#535c8b', '#656e9e', '#474f7b'), mesa=('#505887', '#474e7a', '#3e446c'),
                crater=('#7f89b8', '#424a75'), road=('#434a75', '#aeb8d8', '#bfc8e4', '#8f99c0', '#8a94bc'),
                stone=('#4c5480', '#8f99c6'), shade=((.24, .22, .44, 1), (.56, .54, .74, 1)), void=('#0c0c26', '#1b1444', '#331b5e', '#55297a'))
# `pool` is liquid in the low ground: shore, deep, shallow, glint, noise level (lower = more), glowing.
TITAN = dict(ground=('#b98c4a', '#ae8142', '#c39a58', '#9d723a'), mesa=('#a5783f', '#946939', '#835b34'),
             crater=('#cdb07c', '#94693a'), road=('#8d642f', '#ecd9ac', '#f3e5bf', '#cbb07c', '#c4a872'),
             stone=('#8a6338', '#cfae74'), shade=((.30, .22, .32, 1), (.64, .55, .58, 1)), pool=('#d3b87f', '#2b5963', '#38707b', '#86b9b5', .62, False))
HIVE = dict(ground=('#46625c', '#3f5a55', '#506e66', '#344c49'), mesa=('#544c6c', '#5e5378', '#695b85'),
            crater=('#77937f', '#2c3f40'), road=('#2e4242', '#b3b299', '#c1c0a7', '#8e9078', '#959680'),
            stone=('#54496c', '#7d8f78'), shade=((.22, .24, .42, 1), (.54, .58, .70, 1)), pool=('#2b4a45', '#1f8f68', '#35bd84', '#a8ffcf', .64, True))
SCORCH = dict(ground=('#5d5560', '#554e59', '#675f69', '#48414c'), mesa=('#4a434f', '#403a46', '#36313d'),
              crater=('#807580', '#2d2831'), road=('#3a343f', '#b9aba4', '#c7b9b0', '#918483', '#897c7e'),
              stone=('#453e49', '#85797f'), shade=((.24, .20, .36, 1), (.56, .50, .64, 1)), pool=('#2e2329', '#d4441b', '#f27d28', '#ffd75e', .67, True))
# Per map: theme, seed, domes (x, y, radius), mast, crates, and level ground for anything extra.
# `basin` is one giant crater (x, y, radius).
SITES = {
    0: dict(theme=MARS, seed=7341, domes=((1196, 640, 34), (1128, 652, 22)), mast=(1236, 676), crates=((1078, 622), (1092, 634), (1064, 640)), room=((1080, 632, 24),)),
    1: dict(theme=MOON, seed=4291, domes=((1190, 560, 32), (1122, 588, 21)), mast=(1240, 600), crates=((1064, 610), (1080, 622), (1050, 626)), room=((1066, 620, 24),),
            ships=((330, 650, -18), (1185, 292, 24)), beacons=((455, 640), (545, 655))),
    2: dict(theme=REGOLITH, seed=5582, domes=((1200, 560, 32), (1130, 580, 20)), mast=(1242, 604), crates=((960, 590), (976, 602), (946, 606)), room=((964, 598, 24),),
            basin=(574, 292, 178), drills=((1010, 560),)),
    4: dict(theme=ASTEROID, seed=6453, domes=((1180, 610, 28),), crates=((1108, 622), (1122, 634), (1096, 634)), room=((1110, 630, 22),),
            drills=((95, 350), (1190, 400)), crystals=('#ffc861', 9)),
    3: dict(theme=STATION, seed=9182, deck=True, core=(828, 338)),
    6: dict(theme=DERELICT, seed=2207, deck=True, breaches=6, creep=True),
    7: dict(theme=FRONTIER, seed=3217, mast=(1236, 560), beacons=((1200, 470), (1190, 620)), crystals=('#c58bff', 14), hole=(330, 262, 1280, 458)),
    5: dict(theme=TITAN, seed=1709, domes=((190, 590, 36), (268, 616, 23)), mast=(120, 606), crates=((318, 634), (333, 645), (305, 646)), room=((318, 640, 22),),
            ships=((1090, 130, 16),), drills=((960, 160),), crystals=('#ffe9b0', 7)),
    8: dict(theme=HIVE, seed=4827, nest=(392, 440), growth=13),
    9: dict(theme=SCORCH, seed=6391, light=(1185, 130), ruins=11),
}
SITE = SITES[L.get('id', 0)]; TH = SITE['theme']; SEED = int(A.get('seed', SITE['seed'])); BASIN = SITE.get('basin')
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
sx, sy = PATH[0]; ex, ey = PATH[-1]
IN = -1 if sx > W * .9 else 1; OUT_X = 34 if ex < W * .1 else 1246   # IN: which way the road leaves the burrow
BX = sx + IN * 30
DECK, CORE = SITE.get('deck'), SITE.get('core')
BUILT = [*SITE.get('domes', ()), *([(*SITE['mast'], 10)] if 'mast' in SITE else []), *SITE.get('room', ()), (BX, sy - 45, 40), (BX, sy + 50, 40)]
NEST, LIGHT = SITE.get('nest'), SITE.get('light')
if NEST: BUILT = [b for b in BUILT if b[0] != BX] + [(*NEST, 40)]
if LIGHT: BUILT.append((*LIGHT, 34))
if CORE: BUILT.append((*CORE, 74))
BUILT += [(x, y, 52) for x, y, _ in SITE.get('ships', ())] + [(x, y, 14) for x, y in SITE.get('beacons', ())] + [(x, y, 34) for x, y in SITE.get('drills', ())]
clear = np.minimum(dp - 40, dd - 44)              # px of room before the road or a pad
for bx, by, br in BUILT: clear = np.minimum(clear, np.hypot(X - bx, (Y - by) / SE) - br - 22)
if BASIN: clear = np.minimum(clear, np.hypot(X - BASIN[0], (Y - BASIN[1]) / SE) - BASIN[2] * 1.16)
edge = np.minimum.reduce([X, W - X, Y, H - Y])    # mesas gather at the border and frame the play area
n = noise(shape, 62, 3) + .26 * (1 - smooth(0, 170, edge)) + .06 * smooth(60, 170, clear)
POOL = TH.get('pool')
if POOL: pond = np.minimum(170 * (noise(shape, 84, 2) - POOL[4]), clear - 26) + 9 * (wob - .5)   # about px from the shore
def grow(m): return m | np.roll(m, 1, 0) | np.roll(m, -1, 0) | np.roll(m, 1, 1) | np.roll(m, -1, 1)
if POOL:   # drop puddles too narrow to read as liquid: keep only what connects to a wide core
    wet_ = pond > -18; core_ = pond > 0
    for _ in range(int(20 / STEP)): core_ = ~grow(~core_)
    while (nxt := grow(core_) & wet_ | core_).sum() > core_.sum(): core_ = nxt
    pond = np.where(core_, pond, np.minimum(pond, -18))
dry = smooth(-6, -16, pond) if POOL else 1
def terrace(level, room):
    return dry * smooth(0, .028, n + .10 * (wob - .5) - level) * smooth(room, room + 9, clear + 26 * (wob - .5))
t1, t2, t3 = terrace(.60, 26), terrace(.71, 46), terrace(.82, 64)
Z = 24 * t1 + 22 * t2 + 22 * t3
Z += 3.0 * (noise(shape, 40, 3) - .5) * smooth(0, 30, clear)
Z -= 5 * (1 - smooth(19, 27, dp + 5 * (wob - .5)))  # sunken road bed
Z += 2.5 * np.exp(-((dp - 30) / 5) ** 2)            # with a soft berm
if BASIN:
    q = np.hypot(X - BASIN[0], (Y - BASIN[1]) / SE) / BASIN[2] + .05 * (wob - .5)
    steps = 26 * smooth(.92, .84, q) + 22 * smooth(.66, .58, q) + 14 * smooth(.40, .33, q)   # terraced bowl
    Z += 20 * np.exp(-((q - 1) / .11) ** 2) - steps * (q < 1) + 24 * np.exp(-(q / .15) ** 2)
if POOL: Z = Z * smooth(2, -8, pond) - 9 * smooth(-7, 1, pond); clear = np.where(pond > -14, -1, clear)
craters = []; modules = []; pits = []; VOID = TH.get('void')
if VOID:   # land follows the road, pads and buildings; past the coast it drops into space
    isle = noise(shape, 74, 2)
    coast = np.maximum(32 + 34 * noise(shape, 80, 2) - clear, 210 * (isle - .67)) + 12 * (wob - .5)   # about px inland
    if 'hole' in SITE:   # (x0, y0, x1, y1): inside the inner lap only a ledge is left beside the road
        x0, y0, x1, y1 = SITE['hole']; inner = (X > x0) & (X < x1) & (Y > y0) & (Y < y1)
        coast = np.where(inner, np.minimum(coast, 20 + 16 * (wob - .5) - clear), coast)
    Z = np.where(clear > 0, 3 * (wob - .5) + 14 * smooth(.60, .63, isle) * smooth(22, 32, clear) * smooth(8, 18, coast), Z); t1 = t1 * 0; t2 = t2 * 0; t3 = t3 * 0
    clear = np.where(coast > 12, clear, -1)
if DECK:   # flat floor, square hull modules and breaches instead of mesas and craters
    t1, t2, t3 = np.zeros(shape), np.zeros(shape), np.zeros(shape); Z = np.zeros(shape)
    Z -= 5 * (1 - smooth(24, 27, dp))
    taken = np.zeros(shape, bool)
    for tries in range(5000):
        w, h = rng.choice([54, 78, 102, 132, 168]), rng.choice([42, 58, 78, 102])
        x, y = int(rng.uniform(-60, W) // 12 * 12), int(rng.uniform(-40, H + 40) // 12 * 12)
        # The breaches go in first, so they get room.
        pit = len(pits) < SITE.get('breaches', 0) and tries < 1500
        if pit and not (60 < x < W - 60 - w and 40 < y < H - 40 - h and w > 90 and h > 50
                        and all(math.hypot(x - q[0], y - q[1]) > 230 for q in pits)): continue
        near = min(x + w / 2, W - x - w / 2, y + h / 2, H - y - h / 2)
        top = int(rng.choice([16, 26, 40], p=[.3, .4, .3] if near < 130 else [.7, .3, 0]))
        a, b, c, d = (np.array([y - 6, y + h + 6, x - 6, x + w + 6]) + M) // STEP
        a, c = max(0, a), max(0, c)
        if taken[a:b, c:d].any() or clear[a:b, c:d].min() < (16 if pit else 6 + top * CE): continue
        if near > 130 and not pit and rng.random() < .55: continue
        taken[a:b, c:d] = True
        inside = (X >= x) & (X < x + w) & (Y >= y) & (Y < y + h)
        if pit: pits.append((x, y, w, h)); Z[inside] = -16
        else: modules.append((x, y, w, h, top)); Z[inside] = top
for _ in range(400):
    if len(craters) >= 7 or DECK: break
    cx, cy, r = rng.uniform(60, W - 60), rng.uniform(60, H - 60), rng.uniform(20, 46)
    j, i = int((cy + M) / STEP), int((cx + M) / STEP)
    if clear[j, i] < r + 12 or t1[max(0, j-9):j+9, max(0, i-9):i+9].max() > .3: continue
    if any(math.hypot(cx - a, cy - b) < r + c + 60 for a, b, c in craters): continue
    craters.append((cx, cy, r)); q = np.hypot(X - cx, (Y - cy) / SE) / r
    Z += np.where(q < 1, -17 * (1 - q ** 2) + 9 * q ** 4, 9 * np.exp(-((q - 1) / .20) ** 2))

if VOID: Z = np.where(coast < 0, np.minimum(Z, 0), Z) * smooth(-2, 4, coast) - 78 * smooth(0, 22, -coast)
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
G, M3, CR, RD = TH['ground'], TH['mesa'], TH['crater'], TH['road']
img = np.ones((th, tw, 3)) * C(G[0])
img = lay(img, G[1], smooth(.52, .54, big)); img = lay(img, G[2], smooth(.60, .615, mid) * .8)
img = lay(img, G[3], smooth(.70, .71, fine) * .35)
img = lay(img, M3[0], smooth(.4, .6, T1)); img = lay(img, M3[1], smooth(.4, .6, T2)); img = lay(img, M3[2], smooth(.4, .6, T3))
if BASIN:
    q = np.hypot(tx - BASIN[0], (ty - BASIN[1]) / SE) / BASIN[2] + .05 * (mid - .5) + .02 * (fine - .5)
    img = lay(img, CR[0], (1 - smooth(1.10, 1.12, q)) * smooth(.95, .97, q))
    for edge_, col in ((.93, M3[0]), (.67, M3[1]), (.41, M3[2]), (.13, CR[0])): img = lay(img, col, 1 - smooth(edge_, edge_ + .015, q))
if DECK:
    rect = lambda x, y, w, h, i=0: ((tx >= x + i) & (tx < x + w - i) & (ty >= y + i) & (ty < y + h - i)).astype(float)
    img = np.ones((th, tw, 3)) * C(G[0])
    for gx in range(-2, W // 84 + 3):
        for gy in range(-2, H // 60 + 4):
            k = rng.random(); c = G[1] if k < .3 else G[2] if k < .5 else None
            if c: img = lay(img, c, rect(gx * 84, gy * 60, 84, 60))
    seam = np.minimum(np.minimum(tx % 84, 84 - tx % 84), np.minimum(ty % 60, 60 - ty % 60))
    img = lay(img, G[3], (1 - smooth(.8, 1.5, seam)) * .8)
    img = lay(img, G[3], smooth(.66, .68, mid) * .25)      # worn patches
    if SITE.get('creep'):                                   # alien growth, thickest at the spawn
        far = np.hypot(tx - sx, (ty - sy) / SE); g_ = mid * .6 + big * .4 + .30 * (1 - smooth(60, 430, far))
        img = lay(img, '#584266', smooth(.60, .615, g_)); img = lay(img, '#6b4a7e', smooth(.665, .68, g_))
    for x, y, w, h, top in modules:
        img = lay(img, M3[(16, 26, 40).index(top)], rect(x, y, w, h)); img = lay(img, CR[0], rect(x, y, w, h, 3) - rect(x, y, w, h, 5))
        kind = rng.integers(0, 4)
        if kind == 0:                                       # vents
            for q in range(3): img = lay(img, CR[1], rect(x + 12, y + h * .3 + q * 8 - 4, min(w - 24, 44), 3.5))
        elif kind == 1: img = lay(img, G[3], rect(x + w * .5 - 1, y + 7, 2, h - 14))
        elif kind == 2: img = lay(img, M3[0], rect(x + 10, y + 10, w * .45, h - 20))
        if rng.random() < .45: img = lay(img, RD[4], rect(x + w - 18, y + 10, 5, min(20, h - 20)))
    for x, y, w, h in pits:
        img = lay(img, CR[1], rect(x, y, w, h)); img = lay(img, '#1d2145', rect(x, y, w, h) * smooth(.5, .52, mid))
        for _ in range(int(w * h / 260)): img = lay(img, '#dfe6ff', (np.hypot(tx - rng.uniform(x + 4, x + w - 4), ty - rng.uniform(y + 14, y + h - 4)) < rng.choice([.7, 1.1])).astype(float))
        edge_ = rect(x - 6, y - 6, w + 12, h + 12) - rect(x, y, w, h)   # hazard frame
        img = lay(img, '#2b2d40', edge_); img = lay(img, '#d99a35', edge_ * (((tx + ty) % 18) < 9))
for cx, cy, cr_ in craters:
    q = np.hypot(tx - cx, (ty - cy) / SE) / cr_ + .10 * (fine - .5)
    img = lay(img, CR[0], (1 - smooth(1.13, 1.16, q)) * smooth(.95, .98, q)); img = lay(img, CR[1], 1 - smooth(.80, .83, q))
j = P + (0 if DECK else 5 * (fine - .5) + 7 * (mid - .5))
img = lay(img, RD[0], (1 - smooth(31, 33, j)) * .75)      # dark shoulder
img = lay(img, RD[1], 1 - smooth(23, 24.5, j))            # pale packed road: units pop on it
img = lay(img, RD[2], (1 - smooth(14, 15.5, j)) * smooth(.45, .47, mid))
if DECK:   # walkway plates: a seam every 46 px of road, a lit line down each edge
    walk = np.zeros((th, tw)); best = np.full((th, tw), 1e9); run = 0.
    for (ax, ay), (bx, by) in zip(PATH[:-1], PATH[1:]):
        L_ = math.hypot(bx - ax, by - ay) or 1; xa, xb = sorted((ax, bx)); ya, yb = sorted((ay, by))
        i0, i1 = [int(np.clip((v - x0) * TS, 0, tw)) for v in (xa - 34, xb + 34)]; j0, j1 = [int(np.clip((v - y0) * TS, 0, th)) for v in (ya - 34, yb + 34)]
        sxx, syy = tx[j0:j1, i0:i1], ty[j0:j1, i0:i1]
        t = np.clip(((sxx - ax) * (bx - ax) + (syy - ay) * (by - ay)) / L_ ** 2, 0, 1); d = np.hypot(sxx - ax - t * (bx - ax), syy - ay - t * (by - ay))
        w = d < best[j0:j1, i0:i1]; best[j0:j1, i0:i1][w] = d[w]; walk[j0:j1, i0:i1][w] = (run + t * L_)[w]; run += L_
    on = 1 - smooth(23, 24.5, P)
    img = lay(img, RD[1], on); img = lay(img, RD[2], on * (np.floor(walk / 46) % 3 == 0))
    img = lay(img, RD[3], on * (np.abs(walk % 46 - 23) < 1.1))
    img = lay(img, RD[3], on * (P < 11) * (np.abs((walk + P * .9) % 138 - 60) < 4) * .75)     # chevrons point along the walk
    img = lay(img, RD[4], smooth(18.2, 18.8, P) * (1 - smooth(20.6, 21.2, P)) * (walk % 46 > 27))
    if SITE.get('creep'): img = lay(img, '#584266', on * smooth(.66, .675, g_) * (P > 12))
else:
  for off in (9,): img = lay(img, RD[3], (1 - smooth(1.7, 2.7, np.abs(P - off + 2 * (fine - .5)))) * smooth(.40, .44, fine) * .8)
if not DECK: img = lay(img, RD[4], smooth(.73, .74, fine) * (1 - smooth(20, 22, j)) * .7)
if VOID:   # lit rim, three bands of cliff, then unlit sky
    co = up(coast); img = lay(img, CR[0], (co < 3.5).astype(float))
    for lim, col in ((0, M3[0]), (-6, M3[2]), (-12, VOID[3])): img = lay(img, col, (co < lim).astype(float))
    neb = noise((th, tw), 210 * TS, 4); sky_ = np.ones((th, tw, 3)) * C(VOID[0])
    for lim, col in ((.47, VOID[1]), (.56, VOID[2]), (.64, VOID[3])): sky_ = lay(sky_, col, smooth(lim, lim + .012, neb))
    for _ in range(900):
        a, b, q = rng.uniform(0, tw - 9), rng.uniform(0, th - 9), rng.choice([.6, .9, 1.5], p=[.6, .3, .1]) * TS
        i, k = int(a), int(b); yy, xx = np.mgrid[k:k + 8, i:i + 8]
        sky_[k:k + 8, i:i + 8] = lay(sky_[k:k + 8, i:i + 8], '#dfe6ff', smooth(q + .6, q - .4, np.hypot(xx - a - 3, yy - b - 3)))
    lit = (co > -18).astype(float); img = img * lit[..., None] + sky_ * (1 - lit[..., None])
if POOL:   # flat bands from the shore in, with drifting glints
    pd = up(pond) + 3 * (fine - .5); img = lay(img, POOL[0], smooth(-6, -5, pd))
    wet = smooth(0, 1, pd); img = lay(img, POOL[2], wet); img = lay(img, POOL[1], smooth(7, 8, pd + 6 * (mid - .5)))
    ripple = noise((th, tw // 3), 13 * TS, 2).repeat(3, 1); ripple = np.pad(ripple, ((0, 0), (0, tw - ripple.shape[1])), 'edge')
    img = lay(img, POOL[3], smooth(4, 5, pd) * smooth(.70, .71, ripple) * .8); lit = 1 - wet * (1 if POOL[5] else .5)
rgba = np.ones((th, tw, 4), np.float32); rgba[..., :3] = img
if VOID or POOL: rgba[..., 3] = lit
im = bpy.data.images.new('paint', tw, th, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; im.alpha_mode = 'CHANNEL_PACKED' if VOID or POOL else im.alpha_mode
im.pixels.foreach_set(rgba[::-1].ravel())
m = bpy.data.materials.new('ground'); m.use_nodes = True; N = m.node_tree.nodes; K2 = m.node_tree.links; N.clear()
dif = N.new('ShaderNodeBsdfDiffuse'); dif.inputs[0].default_value = (1, 1, 1, 1)
s2r = N.new('ShaderNodeShaderToRGB'); ramp = N.new('ShaderNodeValToRGB'); tex = N.new('ShaderNodeTexImage'); tex.image = im
mul = N.new('ShaderNodeVectorMath'); mul.operation = 'MULTIPLY'; em = N.new('ShaderNodeEmission'); o = N.new('ShaderNodeOutputMaterial')
cr = ramp.color_ramp; cr.interpolation = 'CONSTANT'
cr.elements[0].position = 0; cr.elements[0].color = TH['shade'][0]
cr.elements[1].position = .30; cr.elements[1].color = TH['shade'][1]
for pos, c in ((.62, (1, 1, 1, 1)), (.985, (1.0, 1.0, 1.0, 1))): cr.elements.new(pos).color = c
K2.new(dif.outputs[0], s2r.inputs[0]); K2.new(s2r.outputs[0], ramp.inputs[0])
if VOID or POOL:   # no shadows on the sky or on glowing liquid
    unlit = N.new('ShaderNodeMixRGB'); unlit.inputs[1].default_value = (1, 1, 1, 1)
    K2.new(tex.outputs[1], unlit.inputs[0]); K2.new(ramp.outputs[0], unlit.inputs[2]); K2.new(unlit.outputs[0], mul.inputs[0])
else: K2.new(ramp.outputs[0], mul.inputs[0])
K2.new(tex.outputs[0], mul.inputs[1]); K2.new(mul.outputs[0], em.inputs[0]); K2.new(em.outputs[0], o.inputs[0])
me.materials.append(m)


def at(x, y):
    j, i = int((y + M) / STEP), int((x + M) / STEP); return Vector((x, -y / SE, Z[j, i]))


# --- Dressing -------------------------------------------------------------
stone = toon('stone', TH['stone'][0]); pale = toon('pale', TH['stone'][1]); steel = toon('steel', '#8492a0')
hull = toon('hull', '#2f7f86'); dark = toon('dark', '#3a4658'); trim = toon('trim', '#d99a35')
amber = glow('amber', '#ffc05a', 1.3); hive = toon('hive', '#4a3a62'); hive2 = toon('hive2', '#6b4a7e'); ooze = glow('ooze', '#6dff7a', 1.1)
ruin = toon('ruin', '#6d6673'); white = toon('white', '#d7dde6'); sky = glow('sky', '#6fd8ff', 1.2)


def rock(x, y, r, mat, dz=0):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1); ob = bpy.context.object
    for v in ob.data.vertices: v.co *= 1 + rng.uniform(-.16, .16)
    ob.data.transform(Matrix.Diagonal((r * rng.uniform(.9, 1.3), r, r * rng.uniform(.7, 1.0), 1)))
    ob.location = at(x, y) + Vector((0, 0, r * .25 + dz)); ob.rotation_euler = (0, 0, rng.uniform(0, 6.3))
    finish(ob, mat, ink=1.1, smooth=False)


count = 0
for _ in range(6000):
    if count > 120 or DECK: break
    x, y = rng.uniform(5, W - 5), rng.uniform(5, H - 5); j, i = int((y + M) / STEP), int((x + M) / STEP)
    near_cliff = t1[max(0, j-7):j+8, max(0, i-7):i+8].max() > .5 and t1[j, i] < .05 or VOID and 12 < coast[j, i] < 20 and rng.random() < .12
    if clear[j, i] < 10 or not (near_cliff or rng.random() < .012): continue
    for _ in range(rng.integers(1, 4)):
        rock(x + rng.uniform(-9, 9), y + rng.uniform(-6, 6), rng.uniform(2.5, 8 if near_cliff else 5), stone if rng.random() < .7 else pale)
    count += 1


if VOID:   # loose boulders adrift, and ore or crystal growing on the land
    adrift = 0
    for _ in range(4000):
        x, y = rng.uniform(5, W - 5), rng.uniform(5, H - 5); j, i = int((y + M) / STEP), int((x + M) / STEP); r = min(24, 3 + rng.exponential(5))
        if adrift >= 90 or coast[max(0, j-12):j+13, max(0, i-12):i+13].max() > -14 - r: continue
        rock(x, y, r, pale if rng.random() < .25 else stone, dz=rng.uniform(30, 70)); adrift += 1
    print('ADRIFT', adrift)
if 'crystals' in SITE:
    gem, n_ = glow('gem', SITE['crystals'][0], 1.0), 0; gem2 = toon('gem2', SITE['crystals'][0])
    for _ in range(4000):
        x, y = rng.uniform(20, W - 20), rng.uniform(30, H - 15); j, i = int((y + M) / STEP), int((x + M) / STEP)
        if n_ >= SITE['crystals'][1] or clear[j, i] < 9 or VOID and coast[j, i] < 14: continue
        clear[max(0, j-20):j+21, max(0, i-20):i+21] = -1; n_ += 1
        for q in range(4):
            h = rng.uniform(12, 30) * (1 if q else 1.25)
            cone(f'gem{n_}{q}', gem if q % 2 else gem2, at(x, y) + Vector((rng.uniform(-9, 9), rng.uniform(-7, 7), h * .4)), h * .2, .5, h, verts=5, rot=(rng.uniform(-24, 24), rng.uniform(-24, 24), 0), ink=1.1, smooth=False)
    print('GEMS', n_)


def claim(n, room):   # clear spots for scenery, spread out
    out = []
    for _ in range(6000 if n else 0):   # no draws for a map without them, so its render stays the same
        x, y = rng.uniform(25, W - 25), rng.uniform(45, H - 15); j, i = int((y + M) / STEP), int((x + M) / STEP)
        if len(out) >= n or clear[j, i] < room or any(math.hypot(x - a, y - b) < 95 for a, b in out) or any(math.hypot(x - a, y - b) < c + 34 for a, b, c in craters) or NEST and math.hypot(x - NEST[0], y - NEST[1]) < 130: continue
        out.append((x, y))
    print('CLAIMED', len(out), 'of', n); return out


def rib(name, p, h, lean, turn, w=1):   # two stacked cones, the upper one curling over
    R = Matrix.Rotation(turn, 4, 'Z'); q = Matrix.Rotation(math.radians(lean), 3, 'Y')
    a = cone(name, hive if ord(name[-1]) % 2 else hive2, p + Vector((0, 0, h * .30)), 12 * w, 8 * w, h * .6, ink=1.3, verts=12); a.rotation_euler = (0, math.radians(-lean * .5), turn)
    b = cone(name + 't', hive2, p + R @ Vector((-h * .16 * lean / 26, 0, h * .74)), 8.5 * w, .8, h * .55, ink=1.3, verts=12); b.rotation_euler = (0, math.radians(-lean * 1.6), turn)


for k, (x, y) in enumerate(claim(SITE.get('growth', 0), 20)):   # hive growths: a sac inside a ring of ribs
    p, r_ = at(x, y), rng.uniform(9, 15)
    for q in range(5):
        t = q * math.tau / 5 + rng.uniform(-.3, .3); rib(f'gr{k}{q}', p + Vector((math.cos(t) * r_ * 1.5, math.sin(t) * r_ * 1.5, 0)), rng.uniform(26, 46), 24, t, .55)
    ball(f'grs{k}', hive2, p + Vector((0, 0, r_ * .6)), (r_, r_, r_ * .95), ink=1.3); ball(f'gro{k}', ooze, p + Vector((-r_ * .2, -r_ * .5, r_ * 1.1)), (r_ * .45,) * 3, ink=.8)
for k, (x, y) in enumerate(claim(SITE.get('ruins', 0), 22)):   # what is left of the city: broken blocks, one lit window
    for q in range(3):
        h = rng.uniform(14, 52) / (1 + .5 * q); w = rng.uniform(16, 24); b = at(x, y) + Vector(((q - 1) * 21, rng.uniform(-8, 8), 0)); a = rng.uniform(-14, 14)
        box(f'ru{k}{q}', dark if q % 2 else ruin, b + Vector((0, 0, h / 2)), (w, 17, h), rot=(rng.uniform(-5, 5), rng.uniform(-7, 7), a), ink=1.2, bevel=1)
        box(f'rt{k}{q}', dark, b + Vector((w * .2, 0, h + 3)), (w * .4, 12, 9), rot=(0, 14, a), ink=1, bevel=.8)
        if q == k % 3: box(f'rw{k}', amber, b + Vector((0, -9, h * .6)), (5, 2, 6), rot=(0, 0, a), ink=.5, bevel=0)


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
if not NEST:
    for side in (1, -1):
        for k, (dx, h, lean) in enumerate(((58, 34, 26), (40, 62, 22), (18, 88, 16), (-4, 70, 10))):
            p = at(min(W - 2, max(2, sx + IN * dx)), sy + side * (40 + (k % 2) * 6))
            # Ribs curl over the road: two stacked cones, the upper one bending inward.
            t = side * lean
            cone(f'rib{side}{k}', hive if k % 2 else hive2, p + Vector((0, 0, h * .30)), 12, 8, h * .6, rot=(-t * .5, -8 * IN, 0), ink=1.4, verts=12)
            cone(f'tip{side}{k}', hive2 if k % 2 else hive, p + Vector((0, side * h * .16, h * .74)), 8.5, .8, h * .55, rot=(t * 1.6, -8 * IN, 0), ink=1.4, verts=12)
    for x, dy, r in ((74, -57, 12), (52, -71, 17), (84, 57, 11), (60, 69, 17), (30, 81, 12)):
        y = sy + dy; x = sx + IN * x
        ball(f'sac{x}', hive2, at(x, y) + Vector((0, 0, r * .5)), (r, r, r * .9), ink=1.4)
        ball(f'sacg{x}', ooze, at(x, y) + Vector((-r * .25, -r * .55, r * .95)), (r * .42, r * .42, r * .42), ink=.8)
else:   # the mother hive: enemies pour out of its mouth
    p = spot(*NEST, 40)
    ball('nest', hive2, p + Vector((0, 0, 16)), (42, 40, 34), ink=1.6); ball('lip', hive, p + Vector((27, -9, 15)), (21, 27, 24), ink=1.3); ball('maw', glow('maw', '#1a1226', 1), p + Vector((34, -15, 16)), (17, 21, 19), ink=0); ball('mawg', ooze, p + Vector((44, -24, 10)), (7, 8, 6), ink=0)
    for k in range(8):
        t = math.radians(62 + k * 27); rib(f'ne{k}', p + Vector((math.cos(t) * 42, math.sin(t) * 40, 0)), 46 + 20 * (k % 2), 14, t, .8)
    for k, (dx, dy, r) in enumerate(((-16, -34, 13), (8, -40, 9), (-36, -16, 10))):
        ball(f'nes{k}', hive, p + Vector((dx, dy, r * .6)), (r, r, r), ink=1.2); ball(f'neo{k}', ooze, p + Vector((dx - 2, dy - r * .6, r * .95)), (r * .5,) * 3, ink=.8)
if LIGHT:   # the last light: a beacon tower still burning
    b = spot(*LIGHT, 34)
    cone('lb', dark, b + Vector((0, 0, 5)), 36, 32, 10, verts=8, rot=(0, 0, 22.5), ink=1.5, smooth=False)
    cone('ls', white, b + Vector((0, 0, 48)), 21, 13, 78, verts=12, ink=1.5, smooth=False); cone('lr', hull, b + Vector((0, 0, 42)), 19.5, 17.5, 14, verts=12, ink=1.1, smooth=False)
    cone('lg', steel, b + Vector((0, 0, 89)), 19, 19, 4, verts=12, ink=1.2, smooth=False); ball('ll', glow('lamp', '#ffe08a', 1.5), b + Vector((0, 0, 100)), (11, 11, 11), ink=1)
    cone('lc', trim, b + Vector((0, 0, 115)), 16, 2, 13, verts=12, ink=1.3, smooth=False)

# The human outpost at the exit: what the player is defending.
gx = ex - 4 if CORE else OUT_X
for s in (1, -1):
    b = at(gx, ey + s * 46)
    cone(f'gate{s}', dark, b + Vector((0, 0, 8)), 20, 18, 16, verts=8, ink=1.4, smooth=False)
    cone(f'gtow{s}', hull, b + Vector((0, 0, 36)), 14, 11, 42, verts=8, ink=1.4, smooth=False)
    cone(f'gcap{s}', trim, b + Vector((0, 0, 60)), 14, 12, 7, verts=8, ink=1.2, smooth=False)
    ball(f'glamp{s}', amber, b + Vector((0, 0, 68)), (6, 6, 6), ink=1)
for x, y, r in SITE.get('domes', ()):
    b = spot(x, y, r)
    cone(f'dome{x}r', dark, b + Vector((0, 0, 4)), r * 1.12, r * 1.08, 10, verts=16, ink=1.4, smooth=False)
    ball(f'dome{x}', hull, b + Vector((0, 0, 7)), (r, r, r * .8), ink=1.4)
    box(f'dome{x}d', dark, b + Vector((0, -r * .92, 9)), (r * .5, r * .3, r * .6), ink=1.1, bevel=2)
    box(f'dome{x}w', amber, b + Vector((0, -r * 1.08, 11)), (r * .24, 1, r * .24), ink=0, bevel=0)
if 'mast' in SITE:
    b = spot(*SITE['mast'], 10)
    cone('mast', steel, b + Vector((0, 0, 40)), 3, 1.6, 80, verts=8, ink=1.1); ball('mastl', amber, b + Vector((0, 0, 82)), (4, 4, 4), ink=.9)
for k, (x, y) in enumerate(SITE.get('crates', ())):
    box(f'crate{k}', trim if k == 1 else hull, spot(x, y, 8) + Vector((0, 0, 6)), (15, 13, 13), rot=(0, 0, 20 * k), ink=1.1, bevel=1.2)
for k, (x, y, a) in enumerate(SITE.get('ships', ())):   # shuttle on its landing deck
    b = spot(x, y, 52); R = Matrix.Rotation(math.radians(a), 4, 'Z')
    P3 = lambda dx, dy, dz: b + R @ Vector((dx, dy, dz))
    cone(f'deck{k}', dark, b + Vector((0, 0, 2)), 56, 54, 5, verts=8, rot=(0, 0, 22.5), ink=1.4, smooth=False)
    cone(f'deckt{k}', steel, b + Vector((0, 0, 5)), 47, 46, 2, verts=8, rot=(0, 0, 22.5), ink=.8, smooth=False)
    for q in range(4):
        t = math.pi / 4 + q * math.pi / 2; ball(f'dl{k}{q}', amber, b + Vector((math.cos(t) * 50, math.sin(t) * 50, 7)), (3, 3, 3), ink=.7)
    ball(f'hullb{k}', white, P3(0, 0, 20), (34, 13, 12), rot=(0, 0, a), ink=1.3)
    box(f'wing{k}', hull, P3(-12, 0, 17), (24, 62, 4), rot=(0, 0, a), ink=1.2, bevel=2)
    box(f'fin{k}', trim, P3(-24, 0, 33), (14, 3, 18), rot=(0, -14, a), ink=1.1, bevel=1)
    ball(f'glass{k}', sky, P3(21, 0, 26), (9, 7, 5), rot=(0, 0, a), ink=.9)
    for t in (1, -1): cone(f'jet{k}{t}', dark, P3(-33, t * 8, 19), 6, 4.5, 11, rot=(0, 90, a), verts=10, ink=1.1)
for k, (x, y) in enumerate(SITE.get('beacons', ())):   # runway lights beside the deck
    b = spot(x, y, 14); cone(f'post{k}', steel, b + Vector((0, 0, 10)), 4, 3, 20, verts=8, ink=1); ball(f'lamp{k}', sky, b + Vector((0, 0, 23)), (5, 5, 5), ink=.8)
for k, (x, y) in enumerate(SITE.get('drills', ())):   # mining rig: three legs over a bore
    b = spot(x, y, 34)
    cone(f'bore{k}', dark, b + Vector((0, 0, 3)), 17, 16, 6, verts=12, ink=1.2, smooth=False)
    for q in range(3):
        t = math.pi / 6 + q * math.tau / 3; foot, top = b + Vector((math.cos(t) * 28, math.sin(t) * 28, 0)), b + Vector((0, 0, 62))
        leg = cone(f'leg{k}{q}', steel, (0, 0, 0), 3, 2.4, (top - foot).length, verts=8, ink=1.1)
        span(leg, foot, top); leg.scale = (1, 1, 1); leg.location = (foot + top) / 2
    cone(f'bit{k}', trim, b + Vector((0, 0, 30)), 3, 7, 40, verts=8, ink=1.1); box(f'head{k}', hull, b + Vector((0, 0, 62)), (20, 18, 15), ink=1.2, bevel=2); ball(f'hl{k}', amber, b + Vector((0, -10, 63)), (3.5, 2, 3.5), ink=.6)
if CORE:   # the reactor the enemy is after
    b = spot(*CORE, 74)
    cone('cbase', dark, b + Vector((0, 0, 4)), 72, 69, 9, verts=8, rot=(0, 0, 22.5), ink=1.6, smooth=False)
    cone('cring', steel, b + Vector((0, 0, 10)), 60, 57, 5, verts=8, rot=(0, 0, 22.5), ink=1.1, smooth=False)
    cone('cwell', sky, b + Vector((0, 0, 13)), 40, 40, 2, verts=24, ink=1, smooth=False)
    cone('ccol', dark, b + Vector((0, 0, 20)), 25, 21, 18, verts=8, ink=1.3, smooth=False)
    ball('corb', sky, b + Vector((0, 0, 50)), (22, 22, 24), ink=1.4)
    ball('corbw', glow('hot', '#e6fbff', 1.4), b + Vector((-6, -12, 58)), (8, 8, 9), ink=0)
    cone('ccap', hull, b + Vector((0, 0, 78)), 17, 9, 11, verts=8, ink=1.2, smooth=False)
    for q in range(4):
        t = math.pi / 4 + q * math.pi / 2; c, z = math.cos(t), math.sin(t)
        cone(f'cp{q}', hull, b + Vector((c * 54, z * 54, 28)), 9, 7, 38, verts=6, ink=1.3, smooth=False)
        cone(f'cpc{q}', trim, b + Vector((c * 54, z * 54, 49)), 9, 6, 6, verts=6, ink=1, smooth=False)
        foot, top = b + Vector((c * 54, z * 54, 50)), b + Vector((c * 13, z * 13, 78)); arm = cone(f'ca{q}', steel, (0, 0, 0), 3, 3, (top - foot).length, verts=6, ink=1)
        span(arm, foot, top); arm.scale = (1, 1, 1); arm.location = (foot + top) / 2
if DECK:   # roof gear on the tall modules, cargo on the floor
    for k, (x, y, w, h, top) in enumerate(modules):
        px_, py_ = x + w * .68, y + h * .5
        if not (20 < px_ < W - 20 and 20 < py_ < H - 10) or min(w, h) < 50: continue
        b = Vector((px_, -py_ / SE, top)); kind = rng.integers(0, 4)
        if kind == 0: cone(f'tank{k}', hull, b + Vector((0, 0, 8)), 13, 13, 16, verts=14, ink=1.2, smooth=False); cone(f'tankt{k}', steel, b + Vector((0, 0, 18)), 11, 6, 4, verts=14, ink=.9, smooth=False)
        elif kind == 1: cone(f'fan{k}', dark, b + Vector((0, 0, 3)), 15, 14, 6, verts=12, ink=1.1, smooth=False); cone(f'fanc{k}', steel, b + Vector((0, 0, 7)), 5, 4, 3, verts=8, ink=.8)
        elif kind == 2:
            box(f'unit{k}', steel, b + Vector((0, 0, 7)), (24, 20, 14), ink=1.2, bevel=1.5); box(f'unitl{k}', amber if SITE.get('creep') else sky, b + Vector((0, -10.5, 7)), (12, 1.5, 4), ink=0, bevel=0)
    n_ = 0
    for _ in range(3000):
        x, y = rng.uniform(20, W - 20), rng.uniform(30, H - 15); j_, i_ = int((y + M) / STEP), int((x + M) / STEP)
        if n_ >= 16 or clear[j_, i_] < 12 or taken[j_-4:j_+5, i_-4:i_+5].any(): continue
        taken[j_-9:j_+10, i_-9:i_+10] = True; n_ += 1; b = at(x, y)
        if SITE.get('creep') and rng.random() < .6:
            for q in range(3):
                e, r_ = b + Vector((rng.uniform(-12, 12), rng.uniform(-10, 10), 0)), rng.uniform(6, 13)
                ball(f'sacx{n_}{q}', hive2 if q else hive, e + Vector((0, 0, r_ * .5)), (r_, r_, r_ * .9), ink=1.2)
                if q == 0: ball(f'sacy{n_}', ooze, e + Vector((-r_ * .2, -r_ * .6, r_ * .95)), (r_ * .35,) * 3, ink=.7)
        else: box(f'cargo{n_}', [hull, trim, steel][n_ % 3], b + Vector((0, 0, 6)), (rng.uniform(13, 24), 13, 12), rot=(0, 0, rng.choice([0, 90, 12])), ink=1.1, bevel=1.2)
    print('MODULES', len(modules), 'PITS', len(pits), 'CARGO', n_)
print('CRATERS', len(craters), 'ROCKGROUPS', count)
shoot(OUT)
