"""Cut props out of the raw art sheets into trimmed transparent PNGs + props.json.
Run from repo root: python tools/extract_props.py <kompor.webp> <meja-kasir.webp>
(kompor and kasir default to assets/env/kompor.webp and assets/env/meja-kasir.webp)
Needs: pip install pillow numpy scipy
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ENV = "assets/env"
OUT = "assets/processed/props"
KOMPOR = sys.argv[1] if len(sys.argv) > 1 else ENV + "/kompor.webp"
KASIR = sys.argv[2] if len(sys.argv) > 2 else ENV + "/meja-kasir.webp"
MODEL = ENV + "/asset model.webp"
WALLFLOOR = ENV + "/asset model - wall and floor.webp"
BRICK = ENV + "/dinding-bata.png"      # flat brick wall (rows already level)
DOORS = ENV + "/pintu.png"             # sheet of doors; closed door #1 (rising to the right) goes on the left wall
FLOORS = ENV + "/ubin.png"             # 4x4 sheet of floor tiles

def rgba(im):
    rgb = np.array(im.convert("RGB")).astype(np.int16)
    white = rgb.min(axis=2) >= 232
    lab, _ = ndimage.label(white)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bg = np.isin(lab, list(border))
    fringe = ndimage.binary_dilation(bg, iterations=1) & (rgb.min(axis=2) >= 205)
    a = np.where(bg | fringe, 0, 255).astype(np.uint8)
    return np.dstack([rgb.astype(np.uint8), a])

def crop(path, box, only_main=True, clean=0):
    """Crop box from a sheet, keep the biggest connected piece, trim to its bbox."""
    arr = rgba(Image.open(path))[box[1]:box[3], box[0]:box[2]].copy()
    if only_main:
        lab, n = ndimage.label(arr[..., 3] > 0)
        if n > 1:
            sizes = ndimage.sum(arr[..., 3] > 0, lab, range(1, n + 1))
            arr[..., 3] = np.where(lab == 1 + int(np.argmax(sizes)), arr[..., 3], 0)
    if clean:   # drop thin slivers of neighbouring art (opening, keep biggest piece, grow back inside the original shape)
        m = arr[..., 3] > 0
        op = ndimage.binary_opening(m, iterations=clean)
        lab, n = ndimage.label(op)
        if n:
            main = lab == 1 + int(np.argmax(ndimage.sum(op, lab, range(1, n + 1))))
            arr[..., 3] = np.where(ndimage.binary_dilation(main, iterations=clean + 1) & m, arr[..., 3], 0)
    return trim(Image.fromarray(arr, "RGBA"))

def blank(im, x0, y0, x1, y1):
    """Erase a small rectangle (leftover pixels of neighbouring art) in trimmed-sprite coordinates."""
    a = np.array(im); a[y0:y1 + 1, x0:x1 + 1, 3] = 0
    return trim(Image.fromarray(a, "RGBA"))

def trim(im):
    bb = im.getchannel("A").point(lambda v: 255 if v > 0 else 0).getbbox()
    return im.crop(bb)

def fridge():
    """Fridge touches the sink in the source sheet: keep the fridge polygon, repaint the hidden corner."""
    ox, oy = 440, 680
    pts = [(57, 118), (205, 40), (370, 126), (370, 562), (240, 652), (55, 592)]
    poly = [(ox + x / 3, oy + y / 3) for x, y in pts]
    rgb = Image.open(MODEL).convert("RGB").crop((455, 690, 570, 905))
    mask = Image.new("L", rgb.size, 0)
    ImageDraw.Draw(mask).polygon([(x - 455, y - 690) for x, y in poly], fill=255)
    out = rgb.convert("RGBA"); out.putalpha(mask)
    arr = np.array(out)
    bgmask = rgba(rgb)[..., 3] == 0                      # white sheet background inside the polygon
    face = np.array(rgb)[110:130, 95:105].reshape(-1, 3).mean(axis=0)     # right-face grey
    yy, xx = np.mgrid[0:arr.shape[0], 0:arr.shape[1]]
    sink = (xx + 455 >= 533) & (yy + 690 >= 826) & (arr[..., 3] > 0)
    arr[bgmask & ~sink, 3] = 0
    arr[sink, :3] = face.astype(np.uint8)
    im = Image.fromarray(arr, "RGBA")
    d = ImageDraw.Draw(im)
    ink = (28, 22, 20, 255)
    edge = [(poly[2][0] - 455 - 1, poly[2][1] - 690), (poly[3][0] - 455 - 1, poly[3][1] - 690), (poly[4][0] - 455, poly[4][1] - 690 - 1)]
    d.line(edge, fill=ink, width=3)
    return trim(im)

def baseline(im):
    """Fit y = b + m*x on the lowest opaque pixel of each column (wall contact line)."""
    a = np.array(im.getchannel("A")) > 0
    h, w = a.shape
    xs = np.arange(int(w * 0.25), int(w * 0.9))
    ys = np.array([np.where(a[:, x])[0].max() for x in xs])
    m, b = np.polyfit(xs, ys, 1)
    return float(b), float(m)

props, meta = {}, {}
def add(name, im, **extra):
    os.makedirs(OUT, exist_ok=True)
    im.save(os.path.join(OUT, name + ".png"), optimize=True)
    meta[name] = {"file": name + ".png", "w": im.width, "h": im.height, **extra}

def flat_tile(im, inset=6):
    """Top face only: a 2:1 diamond cut inside the slab outline, so tiles of any type meet with no step or border."""
    a = np.array(im); h, w = a.shape[:2]
    hd = w // 2                                               # a 2:1 diamond: height = width / 2
    yl = hd // 2
    mask = Image.new("L", (w, h), 0)
    cx, cy = w / 2, yl
    k = 1 - inset / (w / 2)
    ImageDraw.Draw(mask).polygon([(cx, cy - yl * k), (cx + (w / 2) * k, cy), (cx, cy + yl * k), (cx - (w / 2) * k, cy)], fill=255)
    out = im.copy(); out.putalpha(mask)
    return out.crop((0, 0, w, hd))

add("floor_checker", flat_tile(crop(FLOORS, (53, 354, 359, 521))))     # black + cream checker (dining)
add("floor_ceramic", flat_tile(crop(FLOORS, (734, 183, 1042, 347))))    # cream tiles (kitchen)

def flatten(im, H=240):
    """Resample every column between the wall's fitted top and bottom edge lines to H rows: both edges become straight and horizontal."""
    a = np.array(im); h, w = a.shape[:2]; out = np.zeros((H, w, 4), np.uint8)
    xs = np.arange(w); top = np.full(w, np.nan); bot = np.full(w, np.nan)
    for x in xs:
        ys = np.where(a[:, x, 3] > 0)[0]
        if len(ys) > 8: top[x], bot[x] = ys.min(), ys.max()
    ok = ~np.isnan(top) & (xs > w * 0.2) & (xs < w * 0.93)
    ft = np.polyfit(xs[ok], top[ok], 1); fb = np.polyfit(xs[ok], bot[ok], 1)
    for x in xs:
        src = np.linspace(np.polyval(ft, x), np.polyval(fb, x), H)
        for c in range(4): out[:, x, c] = np.interp(src, np.arange(h), a[:, x, c], left=0, right=0)
    return Image.fromarray(out, "RGBA")
# walls: flattened strips. Left end of each *_l strip has a 16px end cap, right end 4px of outline (mirrored for *_r).
for name, box in (("wall_cream", (21, 486, 237, 727)),
                  ("wall_window", (21, 1023, 172, 1247)), ("wall_door", (238, 1019, 388, 1247))):
    im = crop(WALLFLOOR, box, clean=2)
    fl = flatten(im)
    add(name + "_l", fl, cap=[16, 10])     # 10px (not 4) dropped where two pieces meet, so their top edges line up
    add(name + "_r", fl.transpose(Image.FLIP_LEFT_RIGHT), cap=[10, 16])
# brick wall: the supplied image is already level, so it is used as is (left 36px = end face, right 3px = outline)
brick = trim(Image.open(BRICK).convert("RGBA"))
add("wall_brick_l", brick, cap=[36, 3])
add("wall_brick_r", brick.transpose(Image.FLIP_LEFT_RIGHT), cap=[3, 36])
# closed entrance door. foot = middle of the bottom edge (frame feet), used to seat the door on the wall base line
door = crop(DOORS, (103, 65, 257, 426))
da = np.array(door.getchannel("A")) > 0
yl = np.where(da[:, :int(door.width * 0.15)].any(axis=1))[0].max(); yr = np.where(da[:, int(door.width * 0.85):].any(axis=1))[0].max()
add("door_closed", door, foot=[door.width / 2, (yl + yr) / 2])
# furniture
add("table", crop(MODEL, (351, 379, 522, 543)))
chair = blank(crop(MODEL, (526, 396, 618, 532), clean=3), 0, 0, 35, 27)   # chair facing front-left; mirror for front-right
add("chair", chair)
add("fridge", fridge())
add("plant_small", crop(MODEL, (26, 517, 119, 657)))
add("plant_big", crop(MODEL, (25, 938, 127, 1094)))
add("plant_tall", crop(MODEL, (25, 1194, 125, 1341)))
add("chalkboard", crop(MODEL, (225, 554, 326, 688)))
add("planter", crop(MODEL, (28, 407, 186, 533)))
add("dessert_case", crop(MODEL, (574, 516, 758, 711)))
# stove (oven faces front-right) and cashier counter (register faces front-right)
add("stove_off", crop(KOMPOR, (47, 28, 274, 312)))
add("stove_flame", crop(KOMPOR, (48, 316, 274, 598)))
add("stove_pot", crop(KOMPOR, (50, 582, 273, 886)))
add("cashier", crop(KASIR, (633, 47, 869, 307)))

with open(os.path.join(OUT, "props.json"), "w") as fh:
    json.dump(meta, fh, indent=1)
print("props:", ", ".join(meta))
