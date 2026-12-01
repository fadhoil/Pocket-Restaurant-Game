"""Slice raw chef sheets (white bg, mixed sizes) into uniform transparent sprite sheets.
Run from repo root: python tools/process_sprites.py
Needs: pip install pillow numpy scipy
"""
import json, os
import numpy as np
from PIL import Image
from scipy import ndimage

SRC = "assets/character"
OUT = "assets/processed"
CELL_W, CELL_H = 256, 420   # one frame cell in output
FRAMES = 6
HAT_TARGET = 178            # hat width (px) every sheet is scaled to
FOOT_PAD = 6

# (gender folder, gender key, animation key, file, fps, loop)
SHEETS = []
for folder, g in (("Chef_Male", "male"), ("Chef_Female", "female")):
    for anim, name, fps, loop in (
        ("idle", "idle", 4, True),
        ("walk_front", "walk_front_right", 8, True),
        ("walk_back", "walk_back_right", 8, True),
        ("cook", "cook_front_right", 6, True),
        ("carry", "carry_front_right", 8, True),
    ):
        SHEETS.append((folder, g, anim, f"chef_{g}_{name}", fps, loop))

def find_file(folder, stem):
    for ext in (".webp", ".png"):
        p = os.path.join(SRC, folder, stem + ext)
        if os.path.exists(p):
            return p
    raise FileNotFoundError(stem)

def to_rgba(im):
    rgb = np.array(im.convert("RGB")).astype(np.int16)
    white = rgb.min(axis=2) >= 232
    lab, _ = ndimage.label(white)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bg = np.isin(lab, list(border))
    # remove light fringe next to background
    fringe = ndimage.binary_dilation(bg, iterations=1) & (rgb.min(axis=2) >= 205)
    alpha = np.where(bg | fringe, 0, 255).astype(np.uint8)
    return np.dstack([rgb.astype(np.uint8), alpha])

def first_row_band(alpha):
    rows = alpha.any(axis=1)
    ys = np.where(rows)[0]
    # split into bands separated by >=15 empty rows, keep the first
    gaps = np.where(np.diff(ys) > 15)[0]
    end = ys[gaps[0]] if len(gaps) else ys[-1]
    return ys[0], end + 1

def hat_width(a):
    ys = np.where(a.any(axis=1))[0]
    top, bot = ys[0], ys[-1]
    band = a[top: top + int((bot - top) * 0.22)]
    xs = np.where(band.any(axis=0))[0]
    return xs[-1] - xs[0] + 1

meta = {"cell": [CELL_W, CELL_H], "frames": FRAMES, "sheets": {}}
os.makedirs(OUT, exist_ok=True)
for folder, g, anim, stem, fps, loop in SHEETS:
    rgba = to_rgba(Image.open(find_file(folder, stem)))
    H, W = rgba.shape[:2]
    alpha = rgba[..., 3] > 0
    y0, y1 = first_row_band(alpha)
    lab, n = ndimage.label(alpha[y0:y1])
    objs = ndimage.find_objects(lab)
    areas = ndimage.sum(alpha[y0:y1], lab, range(1, n + 1))
    comps = sorted((o[1].start, i + 1) for i, o in enumerate(objs) if areas[i] > 1500)
    assert len(comps) == FRAMES, f"{stem}: expected {FRAMES} frames, found {len(comps)}"
    frames = []   # (rgba crop of one frame only, hat center x in crop)
    for _, idx in comps:
        o = objs[idx - 1]
        crop = rgba[y0:y1][o].copy()
        crop[..., 3] = np.where(lab[o] == idx, crop[..., 3], 0)   # drop neighbours' pixels
        a = crop[..., 3] > 0
        ys = np.where(a.any(axis=1))[0]
        band = a[ys[0]: ys[0] + int((ys[-1] - ys[0]) * 0.22)]
        xs = np.where(band.any(axis=0))[0]
        frames.append((crop, (xs[0] + xs[-1]) / 2, xs[-1] - xs[0] + 1, o[0].stop))
    scale = HAT_TARGET / float(np.median([f[2] for f in frames]))
    sheet_bottom = max(f[3] for f in frames)   # lowest foot in sheet, keeps bob
    out = Image.new("RGBA", (CELL_W * FRAMES, CELL_H), (0, 0, 0, 0))
    for i, (crop, hat_cx, _, bottom) in enumerate(frames):
        im = Image.fromarray(crop, "RGBA")
        im = im.resize((max(1, round(im.width * scale)), max(1, round(im.height * scale))), Image.LANCZOS)
        px = round(CELL_W / 2 - hat_cx * scale)
        py = round(CELL_H - FOOT_PAD - (sheet_bottom - (bottom - crop.shape[0])) * scale)
        cell = Image.new("RGBA", (CELL_W, CELL_H), (0, 0, 0, 0))
        cell.paste(im, (px, py), im)   # paste clips anything outside the cell
        out.paste(cell, (i * CELL_W, 0))
    name = f"chef_{g}_{anim}.png"
    out.save(os.path.join(OUT, name), optimize=True)
    meta["sheets"][f"{g}_{anim}"] = {"file": name, "fps": fps, "loop": loop}
    print(name, "scale", round(scale, 3))

with open(os.path.join(OUT, "chef_sprites.json"), "w") as fh:
    json.dump(meta, fh, indent=2)
