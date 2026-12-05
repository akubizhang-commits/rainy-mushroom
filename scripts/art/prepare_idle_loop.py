#!/usr/bin/env python3
"""Build the standing idle loop atlas from the 2026-12-05 Scenario clip (idle-v1.mp4).

Reads 480×480 green-screen raw frames read-only from --source/raw-frames, removes
the baked blade with the accepted swordsman repair, keys the green, pins the feet
to the shared ground anchor and writes a ping-pong idle clip plus review sheets.
The equipped sword is drawn at runtime from each frame's guard/direction.
"""
import argparse
import importlib.util
import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
DESIGN = ROOT / 'design/xianxia-player-idle-loop-2026-12-05'
OUT = DESIGN / 'production'
RUNTIME = ROOT / 'cocos-pilot/assets/resources/tower-character'
TRIPLE = ROOT / 'scripts/art/prepare_triple_slash.py'
FIRST, LAST, STEP = 39, 123, 3        # standing section; frames 1–30 are the settling step
FPS = 8                               # 24 fps source every 3rd frame
GUARD_TO_CENTRE = 65.0                # measured on frame 39: guard (238,294), blade centre (284,340)
BLADE_SOURCE = 140.0                  # guard→tip in source px, for removal only


def load(path, name):
    sys.dont_write_bytecode = True
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def track(raw):
    """Fit the baked blade: bluish pixels in a band around the frame-39 line, then PCA."""
    a = np.asarray(raw).astype(int)
    g0, t0 = np.array([238, 294.]), np.array([336, 391.])
    d0 = (t0 - g0) / np.linalg.norm(t0 - g0)
    n0 = np.array([-d0[1], d0[0]])
    yy, xx = np.mgrid[:480, :480]
    pts = np.stack([xx, yy], -1).astype(float)
    along, cross = ((pts - g0) * d0).sum(-1), ((pts - g0) * n0).sum(-1)
    blue = (a[..., 2] - a[..., 0] > 28) & (a[..., 2] > 150) & (a[..., 1] < a[..., 2] + 5)
    band = blue & (along > 20) & (along < 170) & (np.abs(cross) < 14)
    ys, xs = np.where(band)
    assert len(xs) > 400, f'blade not found ({len(xs)} px)'
    p = np.stack([xs, ys], 1).astype(float)
    c = p.mean(0)
    d = np.linalg.svd(p - c)[2][0]
    d = d * np.sign(d[0])
    guard = c - d * GUARD_TO_CENTRE
    tip = guard + d * BLADE_SOURCE
    grip = guard - d * 8
    r = lambda v: [round(float(x), 1) for x in v]
    return {'guard': r(guard), 'tip': r(tip), 'grip': r(grip)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, default=DESIGN, help='folder holding raw-frames/ (read only)')
    parser.add_argument('--install', action='store_true', help='copy the approved atlas into the Cocos resources')
    args = parser.parse_args()
    triple = load(TRIPLE, 'prepare_triple_slash')
    repair = triple.load_repair()
    OUT.mkdir(parents=True, exist_ok=True)

    sources = list(range(FIRST, LAST + 1, STEP))
    raws = [Image.open(args.source / 'raw-frames' / f'{i:03d}.png').convert('RGB') for i in sources]
    poses = [{**track(raw), 'src': i} for i, raw in zip(sources, raws)]
    cleaned = [triple.clean(repair, raw, pose) for raw, pose in zip(raws, poses)]

    # Feet do not move in this section: one ground line and one horizontal offset
    # (median feet midpoint) keep the soles still instead of jittering per frame.
    ground = max(int(np.where((c[..., 3] > 128).any(axis=1))[0].max()) for c in cleaned)
    mid = float(np.median([triple.feet(c[..., 3], ground) for c in cleaned]))
    offset = (round(triple.ANCHOR_SRC[0] - mid), round(triple.ANCHOR_SRC[1] - ground))

    cell = triple.CELL
    columns = triple.COLUMNS
    frames, images = [], []
    for k, (pose, rgba) in enumerate(zip(poses, cleaned)):
        images.append(triple.place(rgba, offset))
        d = triple.unit(np.subtract(pose['tip'], pose['guard']))
        frames.append({'x': k % columns * cell[0], 'y': k // columns * cell[1], 'w': cell[0], 'h': cell[1],
                       'grip': triple.to_cell(pose['grip'], offset), 'guard': triple.to_cell(pose['guard'], offset),
                       'direction': [round(float(v), 6) for v in d], 'source': 'idle-v1', 'sourceFrame': pose['src']})
    n = len(frames)
    pingpong = list(range(n)) + list(range(n - 2, 0, -1))
    rows = math.ceil(n / columns)
    atlas = Image.new('RGBA', (columns * cell[0], rows * cell[1]))
    for f, im in zip(frames, images):
        atlas.paste(im, (f['x'], f['y']))
    atlas.save(OUT / 'idle-loop.png', optimize=True)
    manifest = {'version': 1, 'width': atlas.width, 'height': atlas.height, 'cellWidth': cell[0], 'cellHeight': cell[1],
                'anchor': list(triple.ANCHOR), 'bodyHeight': triple.BODY_HEIGHT, 'facing': 'right', 'frames': frames,
                'clips': {'idle': {'frames': pingpong, 'fps': FPS, 'loop': True}}}
    (OUT / 'idle-loop.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n')
    (OUT / 'idle-track.json').write_text(json.dumps(poses, indent=1) + '\n')

    # Contact sheet with the runtime blade drawn from guard/direction.
    sheet = Image.new('RGB', (columns * 192, rows * 260), '#24443e')
    for k, (f, im) in enumerate(zip(frames, images)):
        tile = im.copy()
        triple.blade(ImageDraw.Draw(tile), f)
        tile = tile.crop((0, 60, 256, 330))
        tile.thumbnail((180, 240))
        x, y = k % columns * 192, k // columns * 260
        sheet.paste(tile, (x + 6, y), tile)
        ImageDraw.Draw(sheet).text((x + 8, y + 242), f"idle {f['sourceFrame']}", fill='white')
    sheet.save(OUT / 'contact.jpg', quality=90)

    # Preview: game-size crop at 2×, ping-pong at the runtime frame rate.
    gif = []
    for ordinal in pingpong:
        tile = Image.new('RGBA', cell, '#24443e')
        tile.alpha_composite(images[ordinal])
        triple.blade(ImageDraw.Draw(tile), frames[ordinal])
        tile = tile.crop((37, 110, 229, 302)).resize((384, 384), Image.Resampling.LANCZOS).convert('RGB')
        gif.append(tile.quantize(64, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE))
    gif[0].save(OUT / 'preview.gif', save_all=True, append_images=gif[1:], duration=round(1000 / FPS), loop=0, optimize=True)
    if args.install:
        for name in ('idle-loop.png', 'idle-loop.json'):
            (RUNTIME / name).write_bytes((OUT / name).read_bytes())
    print(json.dumps({'frames': n, 'clip': len(pingpong), 'seconds': len(pingpong) / FPS, 'atlas': atlas.size,
                      'offset': offset, 'ground': ground}))


if __name__ == '__main__':
    main()
