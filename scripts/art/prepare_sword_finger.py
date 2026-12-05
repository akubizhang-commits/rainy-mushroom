#!/usr/bin/env python3
"""Build the 剑指召剑 (sword-finger command) atlas from the 2026-12-05 Scenario clip (finger-v1.mp4).

Used by 御剑术, 惊鸿剑 and 万剑归宗. Reads 480×480 green-screen raw frames read-only from
--source/raw-frames and the reviewed blade track (finger-track.json), removes the baked
blade, pins the planted feet to the shared ground anchor and writes windup / hold /
recovery clips. The equipped sword is drawn at runtime from each frame's guard/direction.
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
DESIGN = ROOT / 'design/xianxia-player-sword-finger-2026-12-05'
OUT = DESIGN / 'production'
RUNTIME = ROOT / 'cocos-pilot/assets/resources/tower-character'
TRIPLE = ROOT / 'scripts/art/prepare_triple_slash.py'
NAME = 'sword-finger'
PHASES = {'commandWindup': range(46, 65, 3), 'commandHold': range(67, 98, 3), 'commandRecovery': range(100, 113, 3)}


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
    track = {p['src']: p for p in json.loads((DESIGN / 'finger-track.json').read_text())['frames']}
    order = [i for r in PHASES.values() for i in r]
    poses = [track[i] for i in order]
    OUT.mkdir(parents=True, exist_ok=True)
    raws = [Image.open(args.source / 'raw-frames' / f'{i:03d}.png').convert('RGB') for i in order]
    def removal(pose):
        # The low blade ends over the robe hem: cutting a little past the tip leaves no dark tip edge.
        g, t = np.asarray(pose['guard'], float), np.asarray(pose['tip'], float)
        end = t + triple.unit(t - g) * 16
        return {**pose, 'removeSegments': [[pose['guard'], [round(float(v), 1) for v in end], triple.REMOVE_WIDTH]]}
    cleaned = [triple.clean(repair, raw, removal(pose)) for raw, pose in zip(raws, poses)]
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
                       'direction': [round(float(v), 6) for v in d], 'source': 'finger-v1', 'sourceFrame': pose['src']})
    clips, start = {}, 0
    for name, r in PHASES.items():
        n = len(r)
        clips[name] = {'frames': list(range(start, start + n)), 'fps': 12, 'loop': name == 'commandHold'}
        start += n
    rows = math.ceil(len(frames) / columns)
    atlas = Image.new('RGBA', (columns * cell[0], rows * cell[1]))
    for f, im in zip(frames, images):
        atlas.paste(im, (f['x'], f['y']))
    atlas.save(OUT / f'{NAME}.png', optimize=True)
    manifest = {'version': 1, 'width': atlas.width, 'height': atlas.height, 'cellWidth': cell[0], 'cellHeight': cell[1],
                'anchor': list(triple.ANCHOR), 'bodyHeight': triple.BODY_HEIGHT, 'facing': 'right', 'frames': frames,
                'clips': clips}
    (OUT / f'{NAME}.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n')

    tiles = []
    for f, im in zip(frames, images):
        tile = Image.new('RGBA', cell, '#24443e')
        tile.alpha_composite(im)
        triple.blade(ImageDraw.Draw(tile), f)
        tiles.append(tile)
    sheet = Image.new('RGB', (columns * 192, rows * 260), '#24443e')
    for k, (f, tile) in enumerate(zip(frames, tiles)):
        t = tile.crop((0, 60, 256, 330)).convert('RGB')
        t.thumbnail((180, 240))
        x, y = k % columns * 192, k // columns * 260
        sheet.paste(t, (x + 6, y))
        phase = next(n for n, c in clips.items() if k in c['frames'])
        ImageDraw.Draw(sheet).text((x + 8, y + 242), f"{phase[7:]} {f['sourceFrame']}", fill='white')
    sheet.save(OUT / 'contact.jpg', quality=90)
    # Preview: windup, a 0.6 s hold, recovery, at 12 fps.
    seq = clips['commandWindup']['frames'] + clips['commandHold']['frames'][:7] + clips['commandRecovery']['frames']
    gif = [tiles[i].crop((37, 80, 229, 302)).resize((384, 444), Image.Resampling.LANCZOS).convert('RGB')
           .quantize(64, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE) for i in seq]
    gif[0].save(OUT / 'preview.gif', save_all=True, append_images=gif[1:], duration=[83] * (len(gif) - 1) + [600],
                loop=0, optimize=True)
    if args.install:
        for name in (f'{NAME}.png', f'{NAME}.json'):
            (RUNTIME / name).write_bytes((OUT / name).read_bytes())
    print(json.dumps({'frames': len(frames), 'atlas': atlas.size, 'offset': offset, 'ground': ground,
                      'clips': {k: len(v['frames']) for k, v in clips.items()}}))


if __name__ == '__main__':
    main()
