#!/usr/bin/env python3
"""Build the 玄月斩 拔刀斩 atlas (iai-draw) from the 2026-12-07 Scenario clip (iai-draw.mp4, P2 cut).

2026-12 用户选P2：“P2动作没啥问题，但剑挥刀前方时，剑的长度变的太短了”。视频里43帧后剑指右前方被透视缩短，
所以和三连斩一样去掉烘焙的剑（以及49帧后多出的长杆），逐帧记 grip/guard/方向，游戏按装备剑的标准长度画剑身。
Reads 480×480 green-screen raw frames read-only from --source/raw-frames and the reviewed track
(iai-track.json). Pins the feet midpoint per frame (the real dash supplies travel).
Clip: frames 0–4 charge (hold 4), 5–7 dash, 8 = draw-cut on the slash tick, 9–18 hold and recovery.
"""
import argparse, importlib.util, json, math, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
DESIGN = ROOT / 'design/xianxia-player-iai-draw-2026-12'
OUT = DESIGN / 'production'
RUNTIME = ROOT / 'cocos-pilot/assets/resources/tower-character'
TRIPLE = ROOT / 'scripts/art/prepare_triple_slash.py'
MAIN_SOURCE = Path('/Users/zhangnu/WeChatProjects/rainy-mushroom/design/xianxia-player-iai-draw-2026-12/iai-draw')
NAME = 'iai-draw'


def load(path, name):
    sys.dont_write_bytecode = True
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, default=MAIN_SOURCE, help='folder holding raw-frames/ (read only)')
    parser.add_argument('--install', action='store_true', help='copy the approved atlas into the Cocos resources')
    args = parser.parse_args()
    triple = load(TRIPLE, 'prepare_triple_slash')
    repair = triple.load_repair()
    track = json.loads((DESIGN / 'iai-track.json').read_text())
    poses = track['frames']
    OUT.mkdir(parents=True, exist_ok=True)
    raws = [Image.open(args.source / 'raw-frames' / f"{p['src']:03d}.png").convert('RGB') for p in poses]
    cleaned = [triple.clean(repair, raw, pose) for raw, pose in zip(raws, poses)]
    ground = max(int(np.where((c[..., 3] > 128).any(axis=1))[0].max()) for c in cleaned)
    def span(alpha):
        band = (alpha[ground - 16:ground + 1] > 128).any(axis=0)
        cols = np.where(band)[0]
        groups = [c for c in np.split(cols, np.where(np.diff(cols) > 3)[0] + 1) if len(c) >= 15]
        return (groups[0].min() + groups[-1].max()) / 2
    mids = [span(c[..., 3]) for c in cleaned]
    offsets = [(round(triple.ANCHOR_SRC[0] - m), round(triple.ANCHOR_SRC[1] - ground)) for m in mids]
    cell, columns = triple.CELL, triple.COLUMNS
    frames, images = [], []
    for k, (pose, rgba) in enumerate(zip(poses, cleaned)):
        offset = offsets[k]
        images.append(triple.place(rgba, offset))
        d = triple.unit(np.subtract(pose['tip'], pose['guard']))
        frames.append({'x': k % columns * cell[0], 'y': k // columns * cell[1], 'w': cell[0], 'h': cell[1],
                       'grip': triple.to_cell(pose['grip'], offset), 'guard': triple.to_cell(pose['guard'], offset),
                       'direction': [round(float(v), 6) for v in d], 'source': 'iai-draw-v1', 'sourceFrame': pose['src']})
    rows = math.ceil(len(frames) / columns)
    atlas = Image.new('RGBA', (columns * cell[0], rows * cell[1]))
    for f, im in zip(frames, images):
        atlas.paste(im, (f['x'], f['y']))
    atlas.save(OUT / f'{NAME}.png', optimize=True)
    clip = {'frames': list(range(len(frames))), 'fps': 24, 'loop': False, 'hitFrame': track['hit'],
            'chargeHold': track['chargeHold'], 'dashFrames': track['dashFrames']}
    manifest = {'version': 1, 'width': atlas.width, 'height': atlas.height, 'cellWidth': cell[0], 'cellHeight': cell[1],
                'anchor': list(triple.ANCHOR), 'bodyHeight': triple.BODY_HEIGHT, 'facing': 'right', 'frames': frames,
                'clips': {'iaiDraw': clip}}
    (OUT / f'{NAME}.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n')
    # Contact: cleaned frames with the standard-length runtime blade (same length as the triple slash).
    sheet = Image.new('RGB', (columns * 192, rows * 260), '#24443e')
    for k, (f, im) in enumerate(zip(frames, images)):
        tile = im.copy(); triple.blade(ImageDraw.Draw(tile), f)
        tile = tile.crop((0, 60, 256, 330)); tile.thumbnail((180, 240))
        x, y = k % columns * 192, k // columns * 260
        sheet.paste(tile, (x + 6, y), tile)
        ImageDraw.Draw(sheet).text((x + 8, y + 242), f"{k}: src {f['sourceFrame']}" + (' HIT' if k == track['hit'] else ''),
                                   fill='#ffd36b' if k == track['hit'] else 'white')
    sheet.save(OUT / 'contact.jpg', quality=90)
    if args.install:
        for name in (f'{NAME}.png', f'{NAME}.json'):
            (RUNTIME / name).write_bytes((OUT / name).read_bytes())
    print(json.dumps({'frames': len(frames), 'atlas': atlas.size, 'offsets': offsets, 'ground': ground}))


if __name__ == '__main__':
    main()
