"""Builds the colour icon font that replaces emoji: src/ui/icons.woff2.

Each icon is flat shapes on a 100 x 100 grid (y down), one tone of shade, one ink outline: the
same recipe as the Blender art. It is a COLR v0 font keyed by the emoji it replaces, so the game's
text stays as it is and a device that cannot load the font still shows the emoji.

python3 -m venv $W/venv && $W/venv/bin/pip install fonttools brotli shapely
$W/venv/bin/python scripts/icons/build_font.py
"""
import math, sys
from pathlib import Path
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from shapely import affinity
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box
from shapely.ops import unary_union

INK = '#0b1020'
TEAL, TEAL_D, TEAL_L = '#2f7f86', '#1f5560', '#5fb0b2'
GOLD, GOLD_D, GOLD_L = '#ffc247', '#c9822b', '#ffe9a3'
STEEL, STEEL_D, STEEL_L = '#a9b9cc', '#6d7f96', '#e6eef8'
DARK, BONE = '#3c4a63', '#efe3c8'
RED, RED_D, RED_L = '#f0525a', '#b02c42', '#ffa3a0'
ICE, ICE_D, ICE_L = '#7fdcf5', '#3f9fc9', '#e4fbff'
VIO, VIO_D, VIO_L = '#b45cf0', '#7432b4', '#ecc4ff'
GRN, GRN_D, GRN_L = '#4fdc84', '#23935a', '#c9ffd9'
FIRE, FIRE_D, FIRE_L = '#ff8a2a', '#d8431f', '#ffdf6b'
OUTLINE = 5

P = lambda *xy: Polygon(xy)
C = lambda x, y, r, ry=None: affinity.scale(Point(x, y).buffer(1, 12), r, ry or r, origin=(x, y))
R = lambda x0, y0, x1, y1, r=0: box(x0 + r, y0 + r, x1 - r, y1 - r).buffer(r, 5) if r else box(x0, y0, x1, y1)
L = lambda w, *xy: LineString(xy).buffer(w / 2, 5)
rot = lambda g, a, x=50, y=50: affinity.rotate(g, a, origin=(x, y))
flip = lambda g: affinity.scale(g, -1, 1, origin=(50, 50))
both = lambda g: unary_union([g, flip(g)])
U = lambda *g: unary_union(g)
def arc(x, y, r, a0, a1, w): return LineString([(x + r * math.cos(math.radians(a)), y + r * math.sin(math.radians(a))) for a in range(a0, a1 + 1, 6)]).buffer(w / 2, 5)
def curve(*p):   # smooth closed blob through points (Catmull-Rom)
    out, n = [], len(p)
    for i in range(n):
        a, b, c, d = (p[(i + k) % n] for k in (-1, 0, 1, 2))
        for s in range(8):
            t = s / 8
            out.append(tuple(.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3) for k in (0, 1)))
    return Polygon(out).buffer(0)
def lit(g, base, dark, dx=-9, dy=-9):   # base with a shade on the lower right
    return [(g, dark), (g.intersection(affinity.translate(g, dx, dy)), base)]
def star(x, y, n, r1, r2, a=-90): return Polygon([(x + (r1 if i % 2 == 0 else r2) * math.cos(math.radians(a + i * 180 / n)), y + (r1 if i % 2 == 0 else r2) * math.sin(math.radians(a + i * 180 / n))) for i in range(2 * n)])

heart = curve((50, 28), (64, 15), (84, 19), (91, 38), (80, 60), (50, 88), (20, 60), (9, 38), (16, 19), (36, 15))
flame = curve((52, 6), (60, 26), (78, 42), (84, 64), (70, 88), (50, 93), (30, 88), (16, 66), (24, 46), (33, 52), (38, 28))
flame_in = curve((52, 44), (58, 58), (66, 68), (62, 84), (50, 88), (38, 84), (34, 70), (44, 62))
shield = curve((50, 9), (68, 18), (87, 20), (86, 48), (74, 72), (50, 92), (26, 72), (14, 48), (13, 20), (32, 18))
bolt = P((60, 5), (20, 55), (45, 55), (36, 95), (80, 40), (54, 40))
gear = U(C(50, 50, 31), *[rot(R(40, 6, 60, 94, 3), a) for a in (0, 45, 90, 135)]).difference(C(50, 50, 13))
skull = U(C(50, 42, 36, 34), R(30, 58, 70, 88, 6))
lock_ring = arc(50, 38, 20, 180, 360, 11).union(U(R(24.5, 38, 35.5, 54), R(64.5, 38, 75.5, 54)))
blade = P((41, 62), (41, 10), (50, -6), (59, 10), (59, 62))
def crystal(x, y, w, h): return P((x, y - h), (x + w, y - h * .55), (x + w * .8, y), (x - w * .8, y), (x - w, y - h * .55))
def gem(x, y, w, h): return [(crystal(x, y, w, h), ICE_D), (P((x, y - h), (x + w * .15, y - h * .5), (x, y), (x - w * .8, y), (x - w, y - h * .55)), ICE), (P((x, y - h), (x - w * .3, y - h * .5), (x - w, y - h * .55)), ICE_L)]
def arrow(x, tip, tail, col): return [(L(5, (x, tip + 12), (x, tail)), STEEL), (P((x, tip), (x + 9, tip + 17), (x - 9, tip + 17)), col)]
target = lambda c, d: [(C(50, 50, 38), c), (C(50, 50, 27), BONE), (C(50, 50, 16), c), (C(50, 50, 6), BONE), (U(*[rot(R(46, 3, 54, 26, 2), a) for a in (0, 90, 180, 270)]), d)]
book = lambda x0, y0, x1, y1, c, d: [(R(x0, y0, x1, y1, 3), c), (R(x0, y0, x0 + 10, y1, 3), d), (R(x0 + 18, y0 + 9, x1 - 9, y0 + 15), GOLD_L)]
def swords():
    out = []
    for a in (-42, 42): out += [(rot(blade, a), STEEL), (rot(blade.intersection(R(0, -10, 50, 100)), a), STEEL_L), (rot(R(29, 60, 71, 70, 3), a), GOLD), (rot(R(44, 70, 56, 98, 4), a), GOLD_D)]
    return out
legs = lambda w, *pts: both(U(*[L(w, *p) for p in pts]))

ICONS = {
    # HUD
    '❤': lit(heart, RED, RED_D) + [(C(30, 34, 9, 7), RED_L)],
    '💰': lit(C(50, 50, 42), GOLD, GOLD_D) + [(C(50, 50, 29), GOLD_D), (C(48, 48, 27), GOLD), (star(49, 49, 4, 21, 8), GOLD_L)],
    '🌊': [(P((22, 6), (90, 20), (22, 50)), RED_D), (P((22, 6), (90, 20), (22, 34)), RED), (R(14, 4, 24, 95, 4), STEEL)],   # a wave of enemies, not the sea
    '💀': [(skull, STEEL), (skull.intersection(affinity.translate(skull, -8, -5)), BONE), (both(C(35, 45, 9.5, 11)), INK), (P((50, 55), (56, 66), (44, 66)), INK), (U(R(41, 75, 45, 90), R(55, 75, 59, 90)), INK)],
    '⏸': [(both(R(18, 14, 42, 86, 5)), GOLD), (both(R(18, 70, 42, 86, 5)), GOLD_D)],
    '⏩': [(U(P((10, 16), (50, 50), (10, 84)), P((50, 16), (92, 50), (50, 84))), ICE), (U(P((10, 84), (50, 50), (10, 58)), P((50, 84), (92, 50), (50, 58))), ICE_D)],
    '📚': book(16, 62, 88, 88, RED, RED_D) + book(10, 37, 80, 62, TEAL_L, TEAL) + book(20, 12, 86, 37, GOLD, GOLD_D),
    '📖': [(R(6, 20, 94, 84, 5), TEAL), (P((50, 24), (12, 16), (12, 74), (50, 82)), BONE), (P((50, 24), (88, 16), (88, 74), (50, 82)), '#d3c5a6'), (U(*[L(4, (21, y), (41, y + 4)) for y in (31, 44, 57)], *[L(4, (59, y + 4), (79, y)) for y in (31, 44, 57)]), STEEL_D)],
    '⚙': lit(gear, STEEL, STEEL_D),
    '🔧': [(rot(U(R(42, 38, 58, 95, 7), C(50, 25, 23)).difference(R(42, 0, 58, 26, 3)), 40), STEEL_D), (rot(U(R(42, 38, 51, 92, 4), C(46, 25, 18)).difference(R(42, 0, 58, 26, 3)), 40), STEEL_L)],
    '🦸': [(C(50, 50, 38, 42), TEAL_L), (C(50, 50, 38, 42).intersection(R(56, 0, 100, 100)), TEAL), (R(17, 40, 83, 60, 8), INK), (R(23, 45, 77, 55, 5), GOLD), (R(45, 5, 55, 32, 4), GOLD), (both(R(8, 40, 18, 66, 4)), STEEL)],
    '⭐': lit(star(50, 53, 5, 47, 21), GOLD, GOLD_D, -7, -5),
    '🔒': [(lock_ring, STEEL)] + lit(R(17, 46, 83, 92, 8), GOLD, GOLD_D) + [(U(C(50, 64, 7), P((47, 64), (53, 64), (56, 82), (44, 82))), INK)],
    '⚠': lit(P((50, 8), (95, 88), (5, 88)).buffer(3, 4), GOLD, GOLD_D, -6, -5) + [(U(P((44, 34), (56, 34), (53, 63), (47, 63)), C(50, 75, 6)), INK)],
    # Tower ring
    '⬆': lit(P((50, 6), (90, 48), (66, 48), (66, 92), (34, 92), (34, 48), (10, 48)), GRN, GRN_D),
    '⚑': [(R(18, 6, 28, 95, 4), STEEL), (P((28, 10), (88, 10), (72, 31), (88, 52), (28, 52)), GRN_D), (P((28, 10), (88, 10), (72, 31), (28, 31)), GRN)],
    '↻': [(arc(50, 52, 31, -40, 230, 14), ICE), (P((58, 3), (92, 24), (58, 44)), ICE)],
    '◎': [(C(50, 50, 34).difference(C(50, 50, 24)), ICE), (C(50, 50, 9), RED), (U(*[rot(R(45, 4, 55, 28, 3), a) for a in (0, 90, 180, 270)]), ICE_L)],
    # Towers, after their Blender models
    '🏹': [(both(L(9, (54, 42), (92, 30), (76, 62), (58, 60))), GOLD), *arrow(30, 12, 60, FIRE_L), *arrow(70, 12, 60, FIRE_L), *arrow(50, 3, 60, FIRE_L), (R(27, 40, 73, 94, 8), TEAL_D), (R(27, 40, 66, 88, 8), TEAL), (R(35, 52, 65, 78, 5), GOLD_D), (R(35, 52, 65, 69, 5), GOLD)],
    '🔮': [(P((26, 72), (74, 72), (88, 95), (12, 95)), DARK), (both(L(8, (68, 74), (84, 48), (76, 22))), GOLD), (C(50, 42, 30), VIO_D), (C(47, 39, 26), VIO), (C(39, 30, 9, 7), VIO_L), (C(50, 74, 32, 8), GOLD_D), (C(50, 72, 32, 7), GOLD)],
    '💣': [(both(R(54, 4, 82, 60, 6)), STEEL), (both(R(54, 4, 82, 18, 5)), DARK), (both(R(54, 32, 82, 41)), GOLD), (R(8, 50, 92, 94, 9), TEAL_D), (R(8, 50, 84, 86, 9), TEAL), (R(41, 46, 59, 82, 4), GOLD), (both(C(73, 72, 6)), FIRE)],
    '❄': gem(24, 80, 13, 48) + gem(77, 80, 13, 42) + gem(50, 82, 19, 78) + [(R(12, 74, 88, 95, 8), DARK), (U(R(24, 81, 34, 89, 2), R(45, 81, 55, 89, 2), R(66, 81, 76, 89, 2)), ICE)],
    '🔭': [(L(7, (44, 60), (30, 94)), GOLD_D), (L(7, (44, 60), (62, 94)), GOLD), (rot(R(30, 44, 112, 53, 3), -32), STEEL), (rot(R(98, 40, 116, 57, 3), -32), DARK), (rot(P((-14, 46), (14, 42), (14, 58), (-14, 72)), -32), GOLD_D), (rot(R(8, 40, 54, 61, 5), -32), TEAL_D), (rot(R(8, 40, 54, 53, 5), -32), TEAL), (rot(R(18, 24, 50, 37, 5), -32), DARK), (rot(U(R(24, 34, 30, 42), R(40, 34, 46, 42)), -32), DARK), (rot(C(47, 30.5, 6.5), -32), RED)],
    '⚔': swords(),
    # Abilities
    '⚡': [(bolt, GOLD), (P((36, 95), (80, 40), (68, 40), (46, 70)), GOLD_D), (P((60, 5), (20, 55), (32, 55), (56, 22)), GOLD_L)],
    '🎯': target(RED, RED_D),
    '🚀': [(rot(P((40, 78), (60, 78), (50, 100)), 42), FIRE), (rot(both(P((62, 52), (82, 80), (60, 76))), 42), RED), (rot(curve((50, 0), (66, 26), (64, 78), (36, 78), (34, 26)), 42), STEEL), (rot(curve((50, 0), (56, 26), (50, 78), (36, 78), (34, 26)), 42), STEEL_L), (rot(C(50, 34, 9), 42), TEAL)],
    '💥': [(star(50, 50, 8, 48, 27), FIRE_D), (star(50, 50, 8, 37, 20), FIRE), (star(50, 50, 8, 23, 12), FIRE_L)],
    '🛡': [(shield, STEEL_D), (shield.intersection(R(0, 0, 50, 100)), STEEL), (shield.buffer(-11), TEAL), (shield.buffer(-11).intersection(R(0, 0, 50, 100)), TEAL_L), (star(50, 47, 4, 20, 7), GOLD)],
    '💨': [(U(L(10, (10, 34), (62, 34)), arc(62, 22, 12, -160, 90, 10), L(10, (22, 54), (80, 54)), arc(80, 42, 12, -120, 90, 10), L(10, (8, 74), (52, 74)), arc(52, 85, 11, -90, 120, 10)), ICE)],
    '🔥': [(flame, FIRE_D), (flame.intersection(affinity.translate(flame, -6, -2)), FIRE), (flame_in, FIRE_L)],
    '♨': [(U(*[affinity.translate(affinity.scale(flame, .42, .62, origin=(50, 93)), dx, dy) for dx, dy in ((-29, -12), (29, -12))]), FIRE), (affinity.translate(affinity.scale(flame, .5, .8, origin=(50, 93)), 0, -14), FIRE), (affinity.translate(affinity.scale(flame_in, .7, .9, origin=(50, 88)), 0, -14), FIRE_L), (C(50, 82, 42, 13), FIRE_D), (C(50, 80, 28, 7), GOLD)],
    '🌋': [(U(C(50, 14, 11), C(33, 24, 8), C(68, 23, 9), R(42, 14, 58, 45)), FIRE), (P((34, 38), (66, 38), (96, 94), (4, 94)), DARK), (P((34, 38), (50, 38), (40, 94), (4, 94)), STEEL_D), (U(P((34, 38), (66, 38), (72, 50), (62, 62), (55, 50), (50, 76), (42, 52), (36, 58), (29, 48))), FIRE), (C(50, 38, 16, 5), FIRE_L)],
    # Enemies, after their Blender models
    '🤖': [(legs(8, [(66, 52), (88, 46), (92, 86)], [(60, 60), (74, 72), (70, 95)]), '#6a93a0'), *lit(C(50, 42, 34, 30), '#4f7d80', '#31565e'), (C(50, 54, 16, 14), GRN_D), (C(50, 54, 12, 10), GRN), (C(46, 50, 4), GRN_L)],
    '🪲': [(legs(6, [(60, 50), (84, 34), (94, 50)], [(60, 60), (84, 62), (92, 84)], [(58, 70), (74, 80), (74, 96)]), FIRE_D), (P((44, 14), (50, 0), (56, 14)), BONE), *lit(C(50, 34, 22, 27), FIRE, FIRE_D), (U(R(30, 26, 68, 31), R(29, 40, 70, 45)), FIRE_L), *lit(C(50, 70, 17, 15), FIRE, FIRE_D), (both(C(57, 72, 4.5)), FIRE_L), (both(P((55, 82), (62, 82), (56, 95))), BONE)],
    '🦏': [*lit(C(50, 52, 42, 38), '#b08f63', '#77593b'), (U(arc(50, 74, 42, 200, 340, 6), arc(50, 62, 42, 215, 325, 6)), '#77593b'), (P((38, 52), (50, 6), (62, 52)), BONE), (P((50, 6), (62, 52), (51, 52)), '#cdb98f'), (both(P((72, 24), (94, 6), (88, 36))), BONE), (both(C(68, 58, 6, 5)), FIRE_L), (R(34, 72, 66, 79, 3), INK)],
    '🦖': [(legs(9, [(70, 60), (92, 58), (90, 82)], [(64, 74), (78, 82), (76, 95)]), '#a83a6c'), (U(*[C(50 + 14 * math.sin(k * .7), 40 - k * 8, 8 - k * .6) for k in range(5)]), '#a83a6c'), (C(55, 6, 8), '#ff8fb8'), *lit(C(50, 60, 34, 29), '#d14d88', '#8a2c5c'), (U(arc(50, 84, 38, 215, 325, 5), arc(50, 70, 38, 220, 320, 5)), '#8a2c5c'), (C(50, 80, 18, 11), '#6b2a4f'), (U(*[C(x, 80, 3.6) for x in (38, 46, 54, 62)]), '#ffe3ee')],
    '👻': [(curve((50, 30), (62, 20), (96, 8), (90, 44), (70, 62), (56, 72), (50, 95), (44, 72), (30, 62), (10, 44), (4, 8), (38, 20)), VIO_D), (both(curve((54, 34), (90, 16), (84, 42), (60, 58))), VIO), *lit(C(50, 38, 15, 22), VIO, VIO_D), (both(P((52, 34), (63, 28), (60, 40))), VIO_L)],
    '👹': [(both(curve((66, 34), (82, 30), (86, 4), (97, 24), (90, 48), (72, 54))), BONE), *lit(C(50, 58, 36, 35), '#6f8fc4', '#435b8c'), (U(arc(50, 100, 50, 235, 305, 6), arc(50, 116, 50, 240, 300, 6)), RED), (both(P((56, 42), (76, 34), (72, 50), (58, 50))), FIRE_L), (P((44, 24), (50, 8), (56, 24)), BONE)],
    '👑': [(both(U(P((62, 30), (96, 6), (76, 44)), P((52, 26), (72, -4), (68, 34)))), GOLD), (P((40, 26), (50, -14), (60, 26)), GOLD_L), (both(P((70, 62), (96, 74), (84, 96), (66, 80))), VIO_D), *lit(C(50, 48, 28, 27), VIO, VIO_D), (both(P((55, 40), (74, 34), (70, 48), (57, 50))), FIRE_L), (both(P((53, 60), (62, 58), (56, 76))), GOLD), (C(50, 84, 15, 13), FIRE_L), (C(47, 81, 5), BONE)],
    '💚': [(legs(7, [(66, 60), (86, 66), (88, 92)], [(60, 72), (68, 84), (66, 96)]), '#5f9a94'), *lit(C(50, 38, 38, 33), GRN, GRN_D), (U(C(36, 26, 9, 7), C(64, 40, 6), C(30, 48, 5)), GRN_L), (C(50, 70, 20, 19), '#31565e'), (C(50, 70, 15, 14), BONE), (both(C(56, 69, 4, 5)), INK)],
}

# Drawn past the em square like system emoji are, so an icon is as large as the emoji it replaces.
UPM, ADVANCE, SCALE = 1000, 1200, 11
GRID = lambda x, y: (round(50 + x * SCALE), round(900 - y * SCALE))
def draw(geom):
    pen = TTGlyphPen(None)
    for poly in (geom.geoms if hasattr(geom, 'geoms') else [geom]):
        if poly.geom_type != 'Polygon' or poly.area < 2: continue
        poly = poly.simplify(.12)
        for ring, cw in [(poly.exterior, True)] + [(h, False) for h in poly.interiors]:
            pts = list(ring.coords)[:-1]
            if ring.is_ccw != cw: pts = pts[::-1]    # y flips, so the winding does too
            pen.moveTo(GRID(*pts[0]))
            for q in pts[1:]: pen.lineTo(GRID(*q))
            pen.closePath()
    return pen.glyph()

def main(out):
    blank = TTGlyphPen(None).glyph()
    glyphs, cmap, colr, palette = {'.notdef': blank, 'vs16': blank}, {0xFE0F: 'vs16'}, {}, []
    for ch, layers in ICONS.items():
        name = f'u{ord(ch):X}'; cmap[ord(ch)] = name
        whole = U(*[g for g, _ in layers]); stack = [(whole.buffer(OUTLINE, 5), INK)] + layers
        glyphs[name] = draw(stack[0][0]); colr[name] = []
        for k, (g, c) in enumerate(stack):
            if c not in palette: palette.append(c)
            glyphs[f'{name}.{k}'] = draw(g); colr[name].append((f'{name}.{k}', palette.index(c)))
    fb = FontBuilder(UPM, isTTF=True)
    fb.setupGlyphOrder(list(glyphs)); fb.setupCharacterMap(cmap); fb.setupGlyf(glyphs)
    gl = fb.font['glyf']
    fb.setupHorizontalMetrics({n: (0 if n == 'vs16' else ADVANCE, getattr(gl[n], 'xMin', 0)) for n in glyphs})
    fb.setupHorizontalHeader(ascent=950, descent=-250)
    fb.setupNameTable({'familyName': 'Last Light Icons', 'styleName': 'Regular'})
    fb.setupOS2(sTypoAscender=950, sTypoDescender=-250, usWinAscent=950, usWinDescent=250); fb.setupPost()
    fb.setupCOLR(colr, version=0)
    fb.setupCPAL([[tuple(int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)) + (1.,) for c in palette]])
    fb.font['head'].created = fb.font['head'].modified = 3850000000   # same input, same bytes
    fb.font.recalcTimestamp = False
    fb.font.flavor = 'woff2'; fb.save(out)
    print(len(ICONS), 'icons,', Path(out).stat().st_size, 'bytes')

if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).parents[2] / 'src/ui/icons.woff2')
