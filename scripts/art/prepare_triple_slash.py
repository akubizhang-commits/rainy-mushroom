#!/usr/bin/env python3
"""Build the 逐月斩/流云斩 three-cut atlas from the approved v4 splice frames.

2026-12-03: reads the raw 480×480 green-screen frames read-only from --source,
removes the baked blade with the accepted swordsman repair, clears the tip glow
and slash smear, aligns the feet on the shared ground anchor and writes the
runtime atlas plus review sheets. No generation credits are spent.
"""
import argparse
import importlib.util
import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
DESIGN = ROOT / 'design/xianxia-player-triple-slash-2026-12-02'
TRACK = DESIGN / 'triple-slash-track.json'
OUT = DESIGN / 'production'
RUNTIME = ROOT / 'cocos-pilot/assets/resources/tower-character'
CELL = (256, 384)
ANCHOR = (133.3333, 285.3333)          # ground-actions foot anchor
BODY_HEIGHT = 160
SCALE = BODY_HEIGHT / 330              # source body ≈330 px (splice_v4.py)
CANVAS = (round(CELL[0] / SCALE), round(CELL[1] / SCALE))   # 528×792 source px
ANCHOR_SRC = (ANCHOR[0] / SCALE, ANCHOR[1] / SCALE)
COLUMNS = 8
REMOVE_WIDTH = 16                      # blade ≈6 px wide in the 480 px source, plus its dark edge
FPS = 24
# Mirrors CAST_ACTIONS in js/xianxia/TowerSkillTiming.js (60 Hz ticks, speed 0).
# 2026-12-04: 逐月斩 0.58 s fast combo, 流云斩 the 1.3 s rhythm.
PREVIEWS = {'preview.gif': ((11, 21, 30), 35), 'preview-liuyun.gif': ((21, 53, 75), 78)}
BLADE_CELL = 72 / (108 / BODY_HEIGHT)  # default 72-unit display blade in cell px


def load_repair():
    sys.dont_write_bytecode = True   # keep scripts/__pycache__ untouched
    spec = importlib.util.spec_from_file_location('swordsman_motion', ROOT / 'scripts/prepare-swordsman-motion.py')
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module.repair


def unit(v):
    v = np.asarray(v, dtype=float)
    return v / max(1e-9, float(np.linalg.norm(v)))


def segments(pose):
    if 'removeSegments' in pose:
        return pose['removeSegments']
    d = unit(np.subtract(pose['tip'], pose['guard']))
    end = np.asarray(pose['tip'], dtype=float) + d * 10
    return [[pose['guard'], [round(float(v), 1) for v in end], REMOVE_WIDTH]]


def clean(repair, raw, pose):
    """Blade removal + key, then clear cyan glow / translucent smear in the reviewed boxes."""
    rgba = np.array(repair(raw, {**pose, 'removeSegments': segments(pose)}))
    original = np.asarray(raw.convert('RGB')).astype(float)
    fix_silhouette(original, rgba, pose)
    # Reviewed boxes hold only the slash smear / tip glow (hand and robe are outside).
    for x0, y0, x1, y1 in pose.get('clearBoxes', []):
        rgba[y0:y1, x0:x1] = 0
    return rgba


def fix_silhouette(original, rgba, pose):
    """repair() fills the removed blade from both perpendicular samples, so where the
    blade crossed the body outline it leaves robe-coloured blocks or a grey half-green
    streak outside the figure. Rebuild the outline inside the removal mask from the
    surrounding silhouette (morphological closing of the figure without the blade):
    inside → opaque robe colour, outside → transparent."""
    h, w = rgba.shape[:2]
    yy, xx = np.mgrid[:h, :w]
    pts = np.stack([xx, yy], axis=-1).astype(float)
    mask = np.zeros((h, w), bool)
    body_colour = rgba[..., :3].astype(float).copy()
    green = lambda c: c[..., 1] - np.maximum(c[..., 0], c[..., 2]) > 60
    for start, end, width in segments(pose):
        start, end = np.asarray(start, float), np.asarray(end, float)
        length = np.linalg.norm(end - start)
        if length < 1:
            continue
        d = (end - start) / length
        n = np.array([-d[1], d[0]])
        along = np.sum((pts - start) * d, axis=-1)
        cross = np.sum((pts - start) * n, axis=-1)
        radius = np.where(along < 18, width * .85, width * .50)
        seg = (along >= -5) & (along <= length + 8) & (np.abs(cross) <= radius)
        sample = radius + 6
        center = pts - cross[..., None] * n
        p1 = np.rint(center + sample[..., None] * n).astype(int)
        p2 = np.rint(center - sample[..., None] * n).astype(int)
        c1 = original[np.clip(p1[..., 1], 0, h - 1), np.clip(p1[..., 0], 0, w - 1)]
        c2 = original[np.clip(p2[..., 1], 0, h - 1), np.clip(p2[..., 0], 0, w - 1)]
        one = seg & (green(c1) != green(c2))
        body_colour[one] = np.where(green(c1)[one][:, None], c2[one], c1[one])
        mask |= seg
    figure = ~green(original) & ~mask
    size = 2 * REMOVE_WIDTH // 2 + 1
    # Opening first drops the thin blade edges left outside the mask, so the closing
    # cannot bridge them into a robe-coloured strip along the removed blade.
    closed = (Image.fromarray((figure * 255).astype('uint8'))
              .filter(ImageFilter.MinFilter(7)).filter(ImageFilter.MaxFilter(7))
              .filter(ImageFilter.MaxFilter(size)).filter(ImageFilter.MinFilter(size)))
    # Enclosed gaps (e.g. the hand-guard area crossing the trousers) are inside too.
    outside = Image.fromarray(np.pad(np.asarray(closed), 1)).copy()   # writable
    ImageDraw.floodfill(outside, (0, 0), 128)
    inside = np.asarray(outside)[1:-1, 1:-1] != 128
    body_colour[..., 1] = np.minimum(body_colour[..., 1], np.maximum(body_colour[..., 0], body_colour[..., 2]) + 3)
    fill = mask & inside
    rgba[fill, :3] = body_colour[fill].clip(0, 255).astype('uint8')
    rgba[fill, 3] = 255
    rgba[mask & ~inside] = 0


def cyan_left(pose, rgba):
    """Visible cyan pixels around the blade tip (where the source glow sits) or in the clear boxes."""
    yy, xx = np.mgrid[:rgba.shape[0], :rgba.shape[1]]
    g0 = np.asarray(pose['guard'], float)
    d = unit(np.subtract(pose['tip'], pose['guard']))
    along = (xx - g0[0]) * d[0] + (yy - g0[1]) * d[1]
    cross = np.abs(-(xx - g0[0]) * d[1] + (yy - g0[1]) * d[0])
    length = np.linalg.norm(np.subtract(pose['tip'], pose['guard']))
    region = (along > length - 40) & (along < length + 40) & (cross < 16)
    for x0, y0, x1, y1 in pose.get('clearBoxes', []):
        region[y0:y1, x0:x1] = True
    px = rgba.astype(int)
    found = (px[..., 3] > 32) & (px[..., 1] - px[..., 0] > 45) & (px[..., 2] - px[..., 0] > 45) & region
    return int(found.sum())


def feet(alpha, ground):
    """Midpoint of the outermost sole groups in the 16 rows above the cut's ground line."""
    band = (alpha[max(0, ground - 16):ground + 1] > 128).any(axis=0)
    cols = np.where(band)[0]
    groups = [c for c in np.split(cols, np.where(np.diff(cols) > 3)[0] + 1) if len(c) > 2]
    assert groups, 'no feet found'
    first, last = groups[0], groups[-1]
    return ((first.min() + first.max()) / 2 + (last.min() + last.max()) / 2) / 2


def to_cell(p, offset):
    return [round(float((p[i] + offset[i]) * SCALE), 4) for i in range(2)]


def place(rgba, offset):
    """Paste at an integer source offset, then resample the whole canvas to the cell."""
    ox, oy = offset
    h, w = rgba.shape[:2]
    alpha = rgba[..., 3]
    xs = np.arange(w) + ox
    ys = np.arange(h) + oy
    outside = (ys[:, None] < 0) | (ys[:, None] >= CANVAS[1]) | (xs[None, :] < 0) | (xs[None, :] >= CANVAS[0])
    assert not (outside & (alpha > 8)).any(), 'frame content would be cropped by the cell'
    canvas = Image.new('RGBA', CANVAS)
    canvas.paste(Image.fromarray(rgba, 'RGBA'), (ox, oy))
    cell = canvas.resize(CELL, Image.Resampling.LANCZOS)
    a = np.asarray(cell)[..., 3]
    assert max(a[0].max(), a[-1].max(), a[:, 0].max(), a[:, -1].max()) < 8, 'alpha touches the cell edge'
    return cell


def blade(draw, frame, ox=0, oy=0, scale=1.0, colour='#b8deed'):
    gx, gy = frame['guard']
    dx, dy = frame['direction']
    nx, ny = -dy, dx
    P = lambda x, y: ((x + ox) * scale, (y + oy) * scale)
    end = (gx + dx * BLADE_CELL, gy + dy * BLADE_CELL)
    draw.polygon([P(gx + nx * 2, gy + ny * 2), P(*end), P(gx - nx * 2, gy - ny * 2)], fill=colour)
    draw.line([P(gx + nx * 6, gy + ny * 6), P(gx - nx * 6, gy - ny * 6)], fill='#c4beaa', width=max(1, round(2 * scale)))


def preview_ordinals(cuts, times, duration):
    """Same windup/recovery mapping as TowerCharacterArt.drawTriple at speed 0."""
    out = []
    for tick in range(duration):
        k = 0
        while k < len(times) - 1 and tick >= (times[k] + times[k + 1]) / 2:
            k += 1
        start = (times[k - 1] + times[k]) / 2 if k else 0
        end = (times[k] + times[k + 1]) / 2 if k < len(times) - 1 else duration
        cut = cuts[k]
        if tick < times[k]:
            span = cut['hit'] - cut['start']
            ordinal = cut['start'] + min(span - 1, math.floor((tick - start) / (times[k] - start) * span))
        else:
            span = cut['end'] - cut['hit'] + 1
            ordinal = cut['hit'] + min(span - 1, math.floor((tick - times[k]) / (end - times[k]) * span))
        out.append(ordinal)
    return out


def write_preview(path, ticks, images, frames):
    gif, durations = [], []
    for ordinal in ticks:
        if gif and ordinal == gif[-1][0]:
            durations[-1] += 1000 / 60
            continue
        tile = Image.new('RGBA', CELL, '#24443e')
        tile.alpha_composite(images[ordinal])
        blade(ImageDraw.Draw(tile), frames[ordinal])
        tile = tile.crop((37, 110, 229, 302)).resize((384, 384), Image.Resampling.LANCZOS).convert('RGB')
        tile = tile.quantize(64, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
        gif.append((ordinal, tile))
        durations.append(1000 / 60)
    durations[-1] += 500
    durations = [max(20, round(d / 10) * 10) for d in durations]
    gif[0][1].save(path, save_all=True, append_images=[t for _, t in gif[1:]],
                   duration=durations, loop=0, optimize=True)
def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, default=DESIGN,
                        help='folder holding triple-slash-v2/ and horizontal-slash/ raw-frames (read only)')
    args = parser.parse_args()
    track = json.loads(TRACK.read_text())
    repair = load_repair()
    OUT.mkdir(parents=True, exist_ok=True)

    raws, cleaned = [], []
    for pose in track['frames']:
        raw = Image.open(args.source / pose['clip'] / 'raw-frames' / f"{pose['src']:03d}.png").convert('RGB')
        assert raw.size == (480, 480), pose
        raws.append(raw)
        cleaned.append(clean(repair, raw, pose))

    frames, images, cuts = [], [], []
    for cut in track['cuts']:
        a, b = cut['ordinals']
        assert a <= cut['hit'] <= b, cut
        # One ground line per cut keeps the soles from bobbing; per-frame feet
        # midpoints cancel the source body travel so the in-game step is not doubled.
        ground = max(int(np.where((cleaned[i][..., 3] > 128).any(axis=1))[0].max()) for i in range(a, b + 1))
        for i in range(a, b + 1):
            pose, rgba = track['frames'][i], cleaned[i]
            offset = (round(ANCHOR_SRC[0] - feet(rgba[..., 3], ground)), round(ANCHOR_SRC[1] - ground))
            cell = place(rgba, offset)
            index = len(frames)
            d = unit(np.subtract(pose['tip'], pose['guard']))
            frames.append({'x': index % COLUMNS * CELL[0], 'y': index // COLUMNS * CELL[1], 'w': CELL[0], 'h': CELL[1],
                           'grip': to_cell(pose['grip'], offset), 'guard': to_cell(pose['guard'], offset),
                           'direction': [round(float(v), 6) for v in d],
                           'source': pose['clip'], 'sourceFrame': pose['src']})
            images.append(cell)
        cuts.append({'start': a, 'end': b, 'hit': cut['hit']})

    rows = math.ceil(len(frames) / COLUMNS)
    atlas = Image.new('RGBA', (COLUMNS * CELL[0], rows * CELL[1]))
    assert atlas.height <= 4096
    for f, im in zip(frames, images):
        atlas.paste(im, (f['x'], f['y']))
    cyan = [(p['clip'], p['src'], n) for p, c in zip(track['frames'], cleaned) if (n := cyan_left(p, c))]
    assert not cyan, f'cyan remains near the blade: {cyan}'
    atlas.save(OUT / 'triple-slash.png', optimize=True)
    manifest = {'version': 1, 'width': atlas.width, 'height': atlas.height, 'cellWidth': CELL[0], 'cellHeight': CELL[1],
                'anchor': list(ANCHOR), 'bodyHeight': BODY_HEIGHT, 'facing': 'right', 'frames': frames,
                'clips': {'tripleSlash': {'frames': list(range(len(frames))), 'fps': FPS, 'loop': False, 'cuts': cuts}}}
    (OUT / 'triple-slash.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n')

    # Contact sheet: cleaned cell + procedural blade from guard/direction.
    sheet = Image.new('RGB', (COLUMNS * 192, rows * 260), '#24443e')
    for k, (f, im) in enumerate(zip(frames, images)):
        tile = im.copy()
        blade(ImageDraw.Draw(tile), f)
        tile = tile.crop((0, 60, 256, 330))
        tile.thumbnail((180, 240))
        x, y = k % COLUMNS * 192, k // COLUMNS * 260
        sheet.paste(tile, (x + 6, y), tile)
        n = next(j for j, c in enumerate(cuts) if c['start'] <= k <= c['end'])
        label = f"cut {n + 1} {f['source'][0]}{f['sourceFrame']}" + (' HIT' if k == cuts[n]['hit'] else '')
        ImageDraw.Draw(sheet).text((x + 8, y + 242), label, fill='#ffd36b' if 'HIT' in label else 'white')
    sheet.save(OUT / 'contact.jpg', quality=90)

    # Track overlay: source frame, removal mask (red), grip (blue), guard (red), tip (yellow).
    tile_size = 320
    overlay = Image.new('RGB', (COLUMNS * tile_size, rows * tile_size), 'black')
    yy, xx = np.mgrid[:480, :480]
    for k, (pose, raw) in enumerate(zip(track['frames'], raws)):
        base = np.asarray(raw).astype(float)
        mask = np.zeros((480, 480), bool)
        for start, end, width in segments(pose):
            s, e = np.asarray(start, float), np.asarray(end, float)
            d = unit(e - s)
            along = (xx - s[0]) * d[0] + (yy - s[1]) * d[1]
            cross = np.abs(-(xx - s[0]) * d[1] + (yy - s[1]) * d[0])
            radius = np.where(along < 18, width * .85, width * .5)
            mask |= (along >= -5) & (along <= np.linalg.norm(e - s) + 8) & (cross <= radius)
        base[mask] = base[mask] * .45 + np.array([255, 0, 0]) * .55
        im = Image.fromarray(base.astype('uint8'))
        draw = ImageDraw.Draw(im)
        for x0, y0, x1, y1 in pose.get('clearBoxes', []):
            draw.rectangle([x0, y0, x1 - 1, y1 - 1], outline='#ff00ff')
        for p, colour in ((pose['tip'], '#ffff00'), (pose['guard'], '#ff0000'), (pose['grip'], '#0000ff')):
            draw.ellipse([p[0] - 4, p[1] - 4, p[0] + 4, p[1] + 4], outline=colour, width=2)
        draw.text((6, 6), f"{k} {pose['clip'][0]}{pose['src']}", fill='black')
        overlay.paste(im.resize((tile_size, tile_size), Image.Resampling.LANCZOS),
                      (k % COLUMNS * tile_size, k // COLUMNS * tile_size))
    overlay.save(OUT / 'track-overlay.jpg', quality=85)

    # Previews at the in-game 逐月斩 / 流云斩 timing (2× of a 192 px crop around the body).
    for preview, (times, duration) in PREVIEWS.items():
        write_preview(OUT / preview, preview_ordinals(cuts, times, duration), images, frames)
    for name in ('triple-slash.png', 'triple-slash.json'):
        (RUNTIME / name).write_bytes((OUT / name).read_bytes())
    print(json.dumps({'frames': len(frames), 'atlas': atlas.size, 'cuts': cuts,
                      'source': str(args.source)}, ensure_ascii=False))


if __name__ == '__main__':
    main()
