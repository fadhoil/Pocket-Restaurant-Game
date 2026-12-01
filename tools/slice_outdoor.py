#!/usr/bin/env python3
"""Potong sprite outdoor + kursi/meja dari raw assets/env/*.webp.

Hasil: assets/processed/outdoor/*.png (transparan, di-crop ke bounding box alpha)
       assets/processed/outdoor/outdoor.json  { nama: { file, w, h, foot: [x, y] } }

Jalankan manual:  python tools/slice_outdoor.py
"""
import json
import os
import sys

from PIL import Image, ImageChops, ImageDraw

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
SRC = os.path.join(ROOT, 'raw assets', 'env')
OUT = os.path.join(ROOT, 'assets', 'processed', 'outdoor')

WHITE_MIN = 238   # piksel dengan min(R,G,B) >= nilai ini dianggap latar putih (mode global)
FLOOD_THRESH = 28  # toleransi flood-fill dari sudut crop (mode flood)

# nama: (sheet, (x0,y0,x1,y1) pada sheet, mode, foot_y_sheet atau None)
# mode 'flood' = hapus latar putih yang terhubung ke sudut crop (aman untuk tekstur terang)
# mode 'global' = hapus semua piksel putih (termasuk celah tertutup, mis. sandaran kursi)
SPRITES = {
    'grass_base':    ('grass',   (20, 40, 330, 260),   'flood',  None),
    'tree_a':        ('plants',  (20, 20, 340, 395),   'flood',  None),
    'road_straight': ('outdoor', (0, 20, 305, 250),    'flood',  None),
    'road_crossing': ('outdoor', (900, 20, 1200, 250), 'flood',  None),
    'street_lamp':   ('outdoor', (20, 280, 200, 595),  'global', None),
    'bench':         ('outdoor', (405, 340, 600, 545), 'global', None),
    'trash_can':     ('outdoor', (840, 350, 960, 525), 'global', None),
    'sidewalk':      ('outdoor', (300, 690, 605, 892), 'flood',  None),  # lihat patch hidran di bawah
}

# kursi/meja: 4 gambar kiri->kanan pada sheet, titik kaki y sheet 540-590
FURN_X = [(15, 295), (320, 590), (615, 885), (910, 1180)]
FOOT_Y_SHEET = 565
for i, (x0, x1) in enumerate(FURN_X):
    SPRITES['chair_%d' % i] = ('kursi-makan1', (x0, 200, x1, 610), 'global', FOOT_Y_SHEET)
    SPRITES['table_%d' % i] = ('meja-makan1', (x0, 330, x1, 610), 'global', FOOT_Y_SHEET)

# permukaan atas ubin trotoar (koordinat crop sidewalk), dikurangi sedikit agar garis tepi tetap
TILE_TOP = [(152, 22), (285, 92), (152, 160), (20, 92)]

SHEETS = ['grass', 'plants', 'outdoor', 'kursi-makan1', 'meja-makan1']


def die(msg):
    sys.stderr.write('ERROR: %s\n' % msg)
    sys.exit(1)


def load_sheets():
    sheets = {}
    for n in SHEETS:
        p = os.path.join(SRC, n + '.webp')
        if not os.path.isfile(p):
            die('file sumber tidak ditemukan: %s' % p)
        try:
            sheets[n] = Image.open(p).convert('RGB')
        except Exception as e:  # noqa: BLE001
            die('gagal membuka %s: %s' % (p, e))
    return sheets


def remove_flood(rgb):
    """Latar putih yang terhubung ke 4 sudut crop -> transparan."""
    w, h = rgb.size
    work = rgb.copy()
    key = (255, 0, 255)
    for seed in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]:
        if work.getpixel(seed) != key:
            ImageDraw.floodfill(work, seed, key, thresh=FLOOD_THRESH)
    out = rgb.convert('RGBA')
    r, g, b = work.split()
    is_key = ImageChops.multiply(
        ImageChops.multiply(r.point(lambda v: 255 if v == 255 else 0),
                            g.point(lambda v: 255 if v == 0 else 0)),
        b.point(lambda v: 255 if v == 255 else 0))
    out.putalpha(ImageChops.invert(is_key))
    return out


def remove_global(rgb):
    r, g, b = rgb.split()
    mn = ImageChops.darker(ImageChops.darker(r, g), b)
    bg = mn.point(lambda v: 255 if v >= WHITE_MIN else 0)
    out = rgb.convert('RGBA')
    out.putalpha(ImageChops.invert(bg))
    return defringe(out)


def defringe(im, passes=3, light_min=185):
    """Buang halo putih anti-alias: piksel terang di tepi alpha dihapus berulang."""
    from PIL import ImageFilter
    for _ in range(passes):
        r, g, b, a = im.split()
        mn = ImageChops.darker(ImageChops.darker(r, g), b)
        light = mn.point(lambda v: 255 if v >= light_min else 0)
        eroded = a.filter(ImageFilter.MinFilter(3))
        edge = ImageChops.subtract(a, eroded).point(lambda v: 255 if v > 0 else 0)
        kill = ImageChops.multiply(light, edge)
        im.putalpha(ImageChops.subtract(a, kill))
    return im


def patch_hydrant(rgb):
    """Hapus hidran dari ubin trotoar: isi area hidran dengan warna trotoar."""
    # area dalam koordinat crop (sheet x-300, y-690)
    fill = rgb.getpixel((60, 110))   # abu paver
    line = tuple(int(c * 0.72) for c in fill)
    t, r, b, l = TILE_TOP
    d = ImageDraw.Draw(rgb)
    # bersihkan hidran di atas ubin (ke putih = latar, akan jadi transparan)
    d.rectangle([90, 0, 200, 40], fill=(255, 255, 255))
    d.polygon(TILE_TOP, fill=fill)

    def lerp(p, q, k):
        return (p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k)

    for k in (0.25, 0.5, 0.75):  # garis paver 4x4
        d.line([lerp(t, r, k), lerp(l, b, k)], fill=line, width=2)
        d.line([lerp(t, l, k), lerp(r, b, k)], fill=line, width=2)
    return rgb


def process(sheets):
    os.makedirs(OUT, exist_ok=True)
    meta = {}
    for name, (sheet, box, mode, foot_sheet_y) in SPRITES.items():
        crop = sheets[sheet].crop(box)
        if name == 'sidewalk':
            crop = patch_hydrant(crop)
        im = remove_flood(crop) if mode == 'flood' else remove_global(crop)
        bbox = im.getchannel('A').getbbox()
        if bbox is None:
            die('sprite kosong setelah pemotongan: %s' % name)
        cropped = im.crop(bbox)
        w, h = cropped.size
        fx = w // 2
        if foot_sheet_y is None:
            fy = h
        else:
            fy = max(0, min(h, foot_sheet_y - (box[1] + bbox[1])))
        fn = name + '.png'
        cropped.save(os.path.join(OUT, fn))
        meta[name] = {'file': fn, 'w': w, 'h': h, 'foot': [fx, fy]}
    with open(os.path.join(OUT, 'outdoor.json'), 'w', encoding='utf-8') as f:
        json.dump(meta, f, indent=2)
    return meta


if __name__ == '__main__':
    m = process(load_sheets())
    print('OK: %d sprite ditulis ke %s' % (len(m), OUT))
