"""Cut the UI sheet into pieces, erase baked-in text/numbers, build dynamic bars.
Run from repo root: python tools/extract_ui.py [sheet.png]
Needs: pip install pillow numpy scipy opencv-python
"""
import json, os, sys
import cv2
import numpy as np
from PIL import Image
from scipy import ndimage

SHEET = sys.argv[1] if len(sys.argv) > 1 else "assets/ui/Colorful Chibi Restaurant Game UI Sheet.png"
OUT = "assets/processed/ui"
os.makedirs(OUT, exist_ok=True)
sheet = np.array(Image.open(SHEET).convert("RGBA"))
meta = {}

def crop(box, name):
    x0, y0, x1, y1 = box
    arr = sheet[y0:y1, x0:x1].copy()
    lab, n = ndimage.label(ndimage.binary_closing(arr[..., 3] > 40, iterations=2))
    if n > 1:   # keep only the biggest piece (drops neighbours that overlap the box)
        sizes = ndimage.sum(arr[..., 3] > 40, lab, range(1, n + 1))
        keep = lab == 1 + int(np.argmax(sizes))
        arr[..., 3] = np.where(ndimage.binary_dilation(keep, iterations=2), arr[..., 3], 0)
    ys, xs = np.where(arr[..., 3] > 0)
    return arr[ys.min():ys.max() + 1, xs.min():xs.max() + 1].copy(), (x0 + xs.min(), y0 + ys.min())

def erase(arr, rect):
    """Remove whatever is inside rect (crop coordinates) by inpainting it from its surroundings."""
    x0, y0, x1, y1 = [int(v) for v in rect]
    mask = np.zeros(arr.shape[:2], np.uint8); mask[max(0, y0):y1, max(0, x0):x1] = 255
    bgr = cv2.cvtColor(arr[..., :3], cv2.COLOR_RGB2BGR)
    arr[..., :3] = cv2.cvtColor(cv2.inpaint(bgr, mask, 6, cv2.INPAINT_TELEA), cv2.COLOR_BGR2RGB)
    return arr

def erase_rows(arr, rect):
    """Fill rect by blending, row by row, the pixel just left of it with the pixel just right of it (flat horizontal gradients)."""
    x0, y0, x1, y1 = [int(v) for v in rect]
    t = np.linspace(0, 1, x1 - x0 + 1)[None, :, None]
    for y in range(max(0, y0), min(arr.shape[0], y1 + 1)):
        l, r = arr[y, x0 - 1, :3].astype(float), arr[y, x1 + 1, :3].astype(float)
        arr[y, x0:x1 + 1, :3] = (l[None, None] * (1 - t) + r[None, None] * t)[0].astype(np.uint8)
    return arr

def last_run_rect(arr, region, test, pad=8):
    """Like text_rect but only the lowest block of rows that contain matching pixels (the label under an icon)."""
    x0, y0, x1, y1 = [int(v) for v in region]
    m = test(arr[y0:y1, x0:x1, :3].astype(np.int16))
    rows = m.sum(axis=1) > 0
    end = np.where(rows)[0].max(); start = end
    while start > 0 and rows[start - 1]: start -= 1
    xs = np.where(m[start:end + 1].any(axis=0))[0]
    return (x0 + xs.min() - pad, y0 + start - pad, x0 + xs.max() + pad, y0 + end + pad)

def text_rect(arr, region, test, pad=8):
    """Bounding box (padded) of pixels passing `test` inside region = (x0, y0, x1, y1) in crop coordinates."""
    x0, y0, x1, y1 = [int(v) for v in region]
    sub = arr[y0:y1, x0:x1, :3].astype(np.int16)
    ys, xs = np.where(test(sub))
    return (x0 + xs.min() - pad, y0 + ys.min() - pad, x0 + xs.max() + pad, y0 + ys.max() + pad)

def save(name, arr, **extra):
    Image.fromarray(arr, "RGBA").save(os.path.join(OUT, name + ".png"), optimize=True)
    meta[name] = {"file": name + ".png", "w": arr.shape[1], "h": arr.shape[0], **extra}

def rel(origin, box):   # sheet box -> crop-relative rect
    return (box[0] - origin[0], box[1] - origin[1], box[2] - origin[0], box[3] - origin[1])

def bar(arr, is_fill, is_empty, name, x_min=0, dyn_x0=None, **extra):
    """Build <name>_full / <name>_empty so the runtime can show any percentage by clipping."""
    rgb = arr[..., :3].astype(np.int16)
    fm, em = is_fill(rgb), is_empty(rgb)
    fm[:, :x_min] = False; em[:, :x_min] = False
    fm = ndimage.binary_opening(fm, iterations=2); em = ndimage.binary_opening(em, iterations=2)
    fy, fx = np.where(fm); ey, ex = np.where(em)
    fy0, fy1 = np.percentile(fy, [3, 97]).astype(int); fx0, fx1 = fx.min(), fx.max()
    ex0, ex1 = ex[ex > fx1 - 4].min(), ex.max()
    rows = range(fy0, fy1 + 1)
    full, empty = arr.copy(), arr.copy()
    for y in rows:
        cf, ce = arr[y, max(fx0, fx1 - 8)].copy(), arr[y, min(ex1, ex0 + 8)].copy()
        full[y, fx1 + 1:ex1 + 1] = cf
        empty[y, (fx0 if dyn_x0 is None else dyn_x0):fx1 + 1] = ce
    x0, x1 = int(fx0), int(ex1)
    save(name + "_full", full, bar=[x0, int(fy0), x1, int(fy1)], dyn=int(fx0 if dyn_x0 is None else dyn_x0), **extra)
    save(name + "_empty", empty, bar=[x0, int(fy0), x1, int(fy1)], dyn=int(fx0 if dyn_x0 is None else dyn_x0), **extra)

blue = lambda c: (c[..., 2] > 170) & (c[..., 0] < 110) & (c[..., 1] > 110)
green = lambda c: (c[..., 1] > 170) & (c[..., 0] < 170) & (c[..., 2] < 90)
navy = lambda c: (c[..., 2] > c[..., 0] + 60) & (c.max(axis=2) < 150) & (c[..., 1] < 120)
dark_brown = lambda c: (c.max(axis=2) < 115) & (c[..., 0] >= c[..., 2]) & (c[..., 0] > 40)

white = lambda c: c.min(axis=2) >= 228
darktxt = lambda c: c.max(axis=2) < 110
# star + EXP bar (level number erased, bar dynamic; "EXP" label stays on the always-filled part)
a, o = crop((30, 10, 395, 130), "star")
a = erase(a, (26, 30, 90, 88))
bar(a, blue, navy, "star_exp", x_min=100, dyn_x0=212)
# coin and gem pills (numbers erased)
for name, box, r in (("coin_pill", (460, 26, 745, 117), (570, 50, 678, 98)), ("gem_pill", (761, 21, 1083, 121), (856, 50, 1010, 98))):
    a, o = crop(box, name); a = erase(a, (r[0] - o[0], r[1] - o[1], r[2] - o[0], r[3] - o[1])); save(name, a)
# buttons: labels erased, icons stay (label starts lower than the icon; fraction of button height differs per button)
for name, box, f in (("btn_play", (20, 419, 250, 566), 0.64), ("btn_shop", (255, 421, 424, 566), 0.74), ("btn_cook", (427, 422, 594, 566), 0.76),
                     ("btn_restaurant", (598, 421, 764, 566), 0.74), ("btn_stats", (770, 422, 928, 566), 0.74)):
    a, o = crop(box, name); h, w = a.shape[:2]
    r = last_run_rect(a, (w * 0.08, h * 0.5, w * 0.92, h * 0.94), white, pad=6)
    a = erase_rows(a, (r[0], r[1], r[2], min(h - 12, r[3] + 8))); save(name, a)
# cooking bar: label erased, bar dynamic
a, o = crop((605, 139, 1027, 271), "cooking")
a = erase(a, (772 - o[0], 153 - o[1], 886 - o[0], 184 - o[1]))
bar(a, green, dark_brown, "cooking", x_min=int(a.shape[1] * 0.3))
# energy bar
a, o = crop((24, 685, 281, 752), "energy"); bar(a, green, dark_brown, "energy", x_min=int(a.shape[1] * 0.15))
# plain pieces
for name, box in (("gear", (1107, 29, 1192, 118)), ("btn_check", (1185, 500, 1263, 573)), ("btn_x", (1270, 500, 1348, 573)),
                  ("panel_menu", (20, 112, 392, 418)), ("bubble_coin", (1171, 151, 1292, 272)), ("bubble_alert", (1307, 152, 1423, 275))):
    a, o = crop(box, name); save(name, a)
# close-button position inside panel_menu (red circle, top right): centre and radius in sprite pixels
pm = np.array(Image.open(os.path.join(OUT, "panel_menu.png")))
red = (pm[..., 0] > 190) & (pm[..., 1] < 90) & (pm[..., 2] < 90) & (pm[..., 3] > 200)
red[int(pm.shape[0] * 0.35):] = False
ys, xs = np.where(red)
meta["panel_menu"]["xbtn"] = [float(xs.mean()), float(ys.mean()), float(np.sqrt(red.sum() / np.pi))]
json.dump(meta, open(os.path.join(OUT, "ui.json"), "w"), indent=1)
print("ui:", ", ".join(meta))
