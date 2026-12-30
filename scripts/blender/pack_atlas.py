"""Trim and pack frames: one atlas (PNG + Phaser JSON) per folder in FRAMES_DIR, at 1x and @2x,
plus the towers' shared platform image when there is one.

/usr/bin/python3 scripts/blender/pack_atlas.py FRAMES_DIR towers 128
/usr/bin/python3 scripts/blender/pack_atlas.py FRAMES_DIR units 160
/usr/bin/python3 scripts/blender/pack_atlas.py FRAMES_DIR enemies 192 fade      corpses dissolve over their last two frames
/usr/bin/python3 scripts/blender/pack_atlas.py FRAMES_DIR enemies 256 fade      the Overmind, who needs a bigger cell
"""
import sys, json, pathlib
from PIL import Image

SRC = pathlib.Path(sys.argv[1]); OUT = pathlib.Path('public/assets/sprites') / sys.argv[2]; CELL = int(sys.argv[3]); GAP = 2
FADE = {1: .66, 0: .33} if 'fade' in sys.argv[4:] else {}   # by frames left
TYPES = sorted(d.name for d in SRC.iterdir() if d.is_dir())
OUT.mkdir(exist_ok=True)


def load(f, cell):
    im = Image.open(f).convert('RGBA')
    b = im.getchannel('A').point(lambda a: 255 * (a > 16)).getbbox()
    if min(b[:2]) < 2 or max(b[2:]) > im.width - 2: sys.exit(f'{f}: art touches the cell edge {b}')
    return im.resize((cell, cell), Image.LANCZOS)


def fade(art):
    for n, im in art.items():
        stem, i = n.rsplit('_', 1)
        if '_death_' not in n: continue
        left = sum(m.startswith(stem + '_') for m in art) - 1 - int(i)
        if left in FADE: im.putalpha(im.getchannel('A').point(lambda a, k=FADE[left]: round(a * k)))
    return art


def shelves(sizes, width):
    x = y = row = 0; pos = {}
    for n, (w, h) in sorted(sizes.items(), key=lambda kv: (-kv[1][1], kv[0])):
        if x + w > width: x, y, row = 0, y + row + GAP, 0
        pos[n] = (x, y); x += w + GAP; row = max(row, h)
    return pos, y + row


total = 0
for px, cell in ((1, CELL), (2, CELL * 2)):
    tag = '@2x' if px == 2 else ''
    if (SRC / 'platform.png').exists(): load(SRC / 'platform.png', cell).save(OUT / f'platform{tag}.png')
    for t in TYPES:
        art = fade({f.stem: load(f, cell) for f in sorted((SRC / t).glob('*.png'))})
        boxes = {n: im.getchannel('A').getbbox() for n, im in art.items()}
        sizes = {n: (b[2] - b[0], b[3] - b[1]) for n, b in boxes.items()}
        W, (pos, H) = min(((w, shelves(sizes, w)) for w in range(256 * px, 1024 * px + 1, 32)), key=lambda c: (max(c[0], c[1][1]) > 2048, max(c[0], c[1][1]) > 4096, c[0] * c[1][1]))
        sheet = Image.new('RGBA', (W, H)); frames = {}
        for n, (x, y) in pos.items():
            b, (w, h) = boxes[n], sizes[n]; sheet.paste(art[n].crop(b), (x, y))
            frames[n] = dict(frame=dict(x=x, y=y, w=w, h=h), rotated=False, trimmed=True,
                             spriteSourceSize=dict(x=b[0], y=b[1], w=w, h=h), sourceSize=dict(w=cell, h=cell))
        name = f'{t}{tag}'; sheet.save(OUT / f'{name}.png')
        (OUT / f'{name}.json').write_text(json.dumps(dict(frames=frames, meta=dict(image=f'{name}.png', size=dict(w=W, h=H), scale='1')), separators=(',', ':')))
        mb = W * H * 4 / 1e6; total += mb if px == 2 else 0
        print(name, len(art), 'frames', (W, H), f'{mb:.1f} MB')
print(f'2x total {total:.1f} MB decoded')
