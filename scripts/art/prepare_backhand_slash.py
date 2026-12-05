#!/usr/bin/env python3
"""Build the basic-attack backhand slash atlas from the 2026-12-05 Scenario clip (backhand-v1.mp4).

Reads 480×480 green-screen raw frames read-only from --source/raw-frames and the
reviewed blade track (backhand-track.json), removes the baked blade with the
accepted swordsman repair, pins the feet to the shared ground anchor and writes
a one-shot clip whose hitFrame is the level forward sweep. The equipped sword is
drawn at runtime from each frame's guard/direction.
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
DESIGN = ROOT / 'design/xianxia-player-backhand-slash-2026-12-05'
OUT = DESIGN / 'production'
RUNTIME = ROOT / 'cocos-pilot/assets/resources/tower-character'
TRIPLE = ROOT / 'scripts/art/prepare_triple_slash.py'
NAME = 'backhand-slash'
FPS = 12
# Preview timing: basic attack windup/recovery in 60 Hz ticks (presentation 0.33 s, release at 0.167 s).
PREVIEW = (10, 20)


def load(path, name):
    sys.dont_write_bytecode = True
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, default=DESIGN, help='folder holding raw-frames/ (read only)')
    parser.add_argument('--install', action='store_true', help='copy the approved atlas into the Cocos resources')
    args = parser.parse_args()
    triple = load(TRIPLE, 'prepare_triple_slash')
    repair = triple.load_repair()
    track = json.loads((DESIGN / 'backhand-track.json').read_text())
    poses, hit = track['frames'], track['hit']
    OUT.mkdir(parents=True, exist_ok=True)
    raws = [Image.open(args.source / 'raw-frames' / f"{p['src']:03d}.png").convert('RGB') for p in poses]
    cleaned = [triple.clean(repair, raw, pose) for raw, pose in zip(raws, poses)]

    # The feet stay planted through the cut: one ground line and one offset.
    ground = max(int(np.where((c[..., 3] > 128).any(axis=1))[0].max()) for c in cleaned)
    mid = float(np.median([triple.feet(c[..., 3], ground) for c in cleaned]))
    offset = (round(triple.ANCHOR_SRC[0] - mid), round(triple.ANCHOR_SRC[1] - ground))
    cell, columns = triple.CELL, triple.COLUMNS
    frames, images = [], []
    for k, (pose, rgba) in enumerate(zip(poses, cleaned)):
        images.append(triple.place(rgba, offset))
        d = triple.unit(np.subtract(pose['tip'], pose['guard']))
        frames.append({'x': k % columns * cell[0], 'y': k // columns * cell[1], 'w': cell[0], 'h': cell[1],
                       'grip': triple.to_cell(pose['grip'], offset), 'guard': triple.to_cell(pose['guard'], offset),
                       'direction': [round(float(v), 6) for v in d], 'source': 'backhand-v1', 'sourceFrame': pose['src']})
    rows = math.ceil(len(frames) / columns)
    atlas = Image.new('RGBA', (columns * cell[0], rows * cell[1]))
    for f, im in zip(frames, images):
        atlas.paste(im, (f['x'], f['y']))
    atlas.save(OUT / f'{NAME}.png', optimize=True)
    manifest = {'version': 1, 'width': atlas.width, 'height': atlas.height, 'cellWidth': cell[0], 'cellHeight': cell[1],
                'anchor': list(triple.ANCHOR), 'bodyHeight': triple.BODY_HEIGHT, 'facing': 'right', 'frames': frames,
                'clips': {'backhandSlash': {'frames': list(range(len(frames))), 'fps': FPS, 'loop': False, 'hitFrame': hit}}}
    (OUT / f'{NAME}.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n')

    sheet = Image.new('RGB', (columns * 192, rows * 260), '#24443e')
    for k, (f, im) in enumerate(zip(frames, images)):
        tile = im.copy()
        triple.blade(ImageDraw.Draw(tile), f)
        tile = tile.crop((0, 60, 256, 330))
        tile.thumbnail((180, 240))
        x, y = k % columns * 192, k // columns * 260
        sheet.paste(tile, (x + 6, y), tile)
        label = f"b{f['sourceFrame']}" + (' HIT' if k == hit else '')
        ImageDraw.Draw(sheet).text((x + 8, y + 242), label, fill='#ffd36b' if k == hit else 'white')
    sheet.save(OUT / 'contact.jpg', quality=90)

    overlay = Image.new('RGB', (columns * 320, rows * 320), 'black')
    for k, (pose, raw) in enumerate(zip(poses, raws)):
        im = raw.copy()
        draw = ImageDraw.Draw(im)
        draw.line([tuple(pose['guard']), tuple(pose['tip'])], fill='red', width=2)
        for p, colour in ((pose['tip'], '#ffff00'), (pose['guard'], '#ff0000'), (pose['grip'], '#0000ff')):
            draw.ellipse([p[0] - 4, p[1] - 4, p[0] + 4, p[1] + 4], outline=colour, width=2)
        draw.text((6, 6), f"{k} b{pose['src']}", fill='black')
        overlay.paste(im.resize((320, 320), Image.Resampling.LANCZOS), (k % columns * 320, k // columns * 320))
    overlay.save(OUT / 'track-overlay.jpg', quality=85)

    # Preview at the proposed in-game timing, same windup/recovery mapping as the ground slash.
    release, duration = PREVIEW
    gif, durations = [], []
    for tick in range(duration):
        if tick < release:
            ordinal = min(hit - 1, math.floor(tick / release * hit))
        else:
            ordinal = hit + math.floor((tick - release) * (len(frames) - hit) / (duration - release))
        tile = Image.new('RGBA', cell, '#24443e')
        tile.alpha_composite(images[ordinal])
        triple.blade(ImageDraw.Draw(tile), frames[ordinal])
        tile = tile.crop((37, 80, 229, 302)).resize((384, 444), Image.Resampling.LANCZOS).convert('RGB')
        gif.append(tile.quantize(64, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE))
        durations.append(1000 / 60)
    durations[-1] += 600
    durations = [max(20, round(d / 10) * 10) for d in durations]
    gif[0].save(OUT / 'preview.gif', save_all=True, append_images=gif[1:], duration=durations, loop=0, optimize=True)
    slow = []
    for f, im in zip(frames, images):
        tile = Image.new('RGBA', cell, '#24443e')
        tile.alpha_composite(im)
        triple.blade(ImageDraw.Draw(tile), f)
        tile = tile.crop((37, 80, 229, 302)).resize((384, 444), Image.Resampling.LANCZOS).convert('RGB')
        slow.append(tile.quantize(64, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE))
    slow[0].save(OUT / 'preview-slow.gif', save_all=True, append_images=slow[1:], duration=[120] * (len(slow) - 1) + [700],
                 loop=0, optimize=True)
    if args.install:
        for name in (f'{NAME}.png', f'{NAME}.json'):
            (RUNTIME / name).write_bytes((OUT / name).read_bytes())
    print(json.dumps({'frames': len(frames), 'hit': hit, 'atlas': atlas.size, 'offset': offset, 'ground': ground}))


if __name__ == '__main__':
    main()
