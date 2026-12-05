#!/usr/bin/env python3
"""Build the 剑破虚空 lunge-thrust atlas from the 2026-12-05 Scenario clip (thrust-v1.mp4).

Reads 480×480 green-screen raw frames read-only from --source/raw-frames and the
reviewed blade track (thrust-track.json). The source turns to thrust leftward, so
the lunge frames are horizontally mirrored (track entries with mirror=true) and
spliced after the right-facing draw-back. Removes the baked blade, pins the feet
midpoint to the shared ground anchor per frame (the real dash supplies travel)
and writes a one-shot clip whose hitFrame is full extension. The equipped sword is
drawn at runtime from each frame's guard/direction.
"""
import argparse
import importlib.util
import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageOps

ROOT = Path(__file__).resolve().parents[2]
DESIGN = ROOT / 'design/xianxia-player-lunge-thrust-2026-12-05'
OUT = DESIGN / 'production'
RUNTIME = ROOT / 'cocos-pilot/assets/resources/tower-character'
TRIPLE = ROOT / 'scripts/art/prepare_triple_slash.py'
NAME = 'lunge-thrust'
FPS = 12
# Preview timing in 60 Hz ticks: current 剑破虚空 windup 0.35 s, then a 0.35 s hold/recovery.
PREVIEW = (21, 42)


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
    track = json.loads((DESIGN / 'thrust-track.json').read_text())
    poses, hit = track['frames'], track['hit']
    OUT.mkdir(parents=True, exist_ok=True)
    raws = []
    for p in poses:
        raw = Image.open(args.source / 'raw-frames' / f"{p['src']:03d}.png").convert('RGB')
        raws.append(ImageOps.mirror(raw) if p['mirror'] else raw)
    def removal(pose, raw):
        """Remove the baked blade. On the level thrust it lies along the sword sleeve: there the
        runtime blade (≥46.5 display units ≈ 142 source px) covers it, so only the part beyond the
        sleeve, on green, is keyed out, which avoids cutting holes in the sleeve and fist."""
        if 'removeSegments' in pose:
            return pose
        g, t = np.asarray(pose['guard'], float), np.asarray(pose['tip'], float)
        d = triple.unit(t - g)
        r = lambda v: [round(float(x), 1) for x in v]
        if not pose['mirror']:
            return {**pose, 'removeSegments': [[pose['guard'], r(t + d * 10), triple.REMOVE_WIDTH]]}
        a = np.asarray(raw).astype(int)
        green = (a[..., 1] - np.maximum(a[..., 0], a[..., 2])) > 60
        n = np.array([-d[1], d[0]])
        def covered(dist):
            p = g + d * dist
            return any(not green[int(round(q[1])), int(round(q[0]))]
                       for q in (p + n * 9, p - n * 9) if 0 <= round(q[0]) < 480 and 0 <= round(q[1]) < 480)
        start = max([k for k in range(0, 200) if covered(k)], default=0) + 2
        assert start < 142, f"sleeve runs past the shortest runtime blade: {pose['src']} {start}"
        end = g + d * ((490 - g[0]) / d[0])
        return {**pose, 'removeSegments': [[r(g + d * start), r(end), triple.REMOVE_WIDTH + 4]]}
    cleaned = [triple.clean(repair, raw, removal(pose, raw)) for raw, pose in zip(raws, poses)]

    # One ground line; the feet midpoint is pinned per frame so the in-game dash, not the
    # source lunge, moves the body.
    ground = max(int(np.where((c[..., 3] > 128).any(axis=1))[0].max()) for c in cleaned)
    def span(alpha):
        # Back heel to front toe in the 16 rows above the ground; sleeve tips narrower than 15 px are ignored.
        band = (alpha[ground - 16:ground + 1] > 128).any(axis=0)
        cols = np.where(band)[0]
        groups = [c for c in np.split(cols, np.where(np.diff(cols) > 3)[0] + 1) if len(c) >= 15]
        return (groups[0].min() + groups[-1].max()) / 2
    # The draw-back keeps the standing feet (one overlaps the other in 49–50): hold the first frame's span.
    mids = [span(c[..., 3]) for c in cleaned]
    first_lunge = next(k for k, p in enumerate(poses) if p['mirror'])
    mids[:first_lunge] = [mids[0]] * first_lunge
    offsets = [(round(triple.ANCHOR_SRC[0] - m), round(triple.ANCHOR_SRC[1] - ground)) for m in mids]
    cell, columns = triple.CELL, triple.COLUMNS
    frames, images = [], []
    for k, (pose, rgba) in enumerate(zip(poses, cleaned)):
        offset = offsets[k]
        images.append(triple.place(rgba, offset))
        d = triple.unit(np.subtract(pose['tip'], pose['guard']))
        frames.append({'x': k % columns * cell[0], 'y': k // columns * cell[1], 'w': cell[0], 'h': cell[1],
                       'grip': triple.to_cell(pose['grip'], offset), 'guard': triple.to_cell(pose['guard'], offset),
                       'direction': [round(float(v), 6) for v in d], 'source': 'thrust-v1' + ('-mirror' if pose['mirror'] else ''), 'sourceFrame': pose['src']})
    rows = math.ceil(len(frames) / columns)
    atlas = Image.new('RGBA', (columns * cell[0], rows * cell[1]))
    for f, im in zip(frames, images):
        atlas.paste(im, (f['x'], f['y']))
    atlas.save(OUT / f'{NAME}.png', optimize=True)
    manifest = {'version': 1, 'width': atlas.width, 'height': atlas.height, 'cellWidth': cell[0], 'cellHeight': cell[1],
                'anchor': list(triple.ANCHOR), 'bodyHeight': triple.BODY_HEIGHT, 'facing': 'right', 'frames': frames,
                'clips': {'lungeThrust': {'frames': list(range(len(frames))), 'fps': FPS, 'loop': False, 'hitFrame': hit}}}
    (OUT / f'{NAME}.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n')

    sheet = Image.new('RGB', (columns * 192, rows * 260), '#24443e')
    for k, (f, im) in enumerate(zip(frames, images)):
        tile = im.copy()
        triple.blade(ImageDraw.Draw(tile), f)
        tile = tile.crop((0, 60, 256, 330))
        tile.thumbnail((180, 240))
        x, y = k % columns * 192, k // columns * 260
        sheet.paste(tile, (x + 6, y), tile)
        label = f"{'m' if poses[k]['mirror'] else 'o'}{f['sourceFrame']}" + (' HIT' if k == hit else '')
        ImageDraw.Draw(sheet).text((x + 8, y + 242), label, fill='#ffd36b' if k == hit else 'white')
    sheet.save(OUT / 'contact.jpg', quality=90)

    overlay = Image.new('RGB', (columns * 320, rows * 320), 'black')
    for k, (pose, raw) in enumerate(zip(poses, raws)):
        im = raw.copy()
        draw = ImageDraw.Draw(im)
        draw.line([tuple(pose['guard']), tuple(pose['tip'])], fill='red', width=2)
        for p, colour in ((pose['tip'], '#ffff00'), (pose['guard'], '#ff0000'), (pose['grip'], '#0000ff')):
            draw.ellipse([p[0] - 4, p[1] - 4, p[0] + 4, p[1] + 4], outline=colour, width=2)
        draw.text((6, 6), f"{k} {'m' if pose['mirror'] else 'o'}{pose['src']}", fill='black')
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
    print(json.dumps({'frames': len(frames), 'hit': hit, 'atlas': atlas.size, 'offsets': offsets, 'ground': ground}))


if __name__ == '__main__':
    main()
