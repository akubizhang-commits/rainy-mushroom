# 2026-12-09 M6: store some boss clips in larger atlas cells. No new footage.
# The 480-px composed frames written by the earlier exporters (xianxia-boss-skills-2026-11-26 tail,
# xianxia-motion-2026-12-02 crocodile-humanoid death, xianxia-motion-2026-12-01 white-tiger hit/death) are copied
# into m6-composed/. Checked first: each current runtime cell equals LANCZOS(composed 480 -> cell) exactly, so the
# composed frames are the true masters (visible pixels and alpha identical). Every other runtime cell is copied byte-identically; displayScale and
# anchor stay (the runtime sizes a frame as bodySize*displayScale whatever the cell size).
# Output goes to <family>/ here; installing into cocos-pilot is done by the integration step.
# usage: python3 design/xianxia-motion-2026-12-09/m6_reexport.py [crocodile-humanoid] [white-tiger]
from pathlib import Path
from PIL import Image
import hashlib, json, sys
import numpy as np
ROOT = Path(__file__).resolve().parents[2]; RES = ROOT / 'cocos-pilot/assets/resources/tower-monsters-motion'; HERE = Path(__file__).resolve().parent
LIMIT = 4096
# Cell sizes are the largest that still pack into 4096x4096 (row packer below); see README for the size search.
JOBS = {'crocodile-humanoid': {'tail': 416, 'death': 352}, 'white-tiger': {'hit': 352, 'death': 352}}
def pack(cells, width=LIMIT):
    """Rows: each row is as tall as its largest remaining cell; fill it largest-first with whatever still fits."""
    todo = sorted(cells, key=lambda c: -c[1].width); place = {}; y = 0
    while todo:
        h = todo[0][1].height; x = 0; i = 0
        while i < len(todo):
            k, f, _ = todo[i]
            if x + f.width <= width: place[k] = (x, y); x += f.width; todo.pop(i)
            else: i += 1
        y += h
    return place, y
def build(fam):
    out = HERE / fam; out.mkdir(exist_ok=True); name = f'{fam}-v1'
    meta = json.loads((RES / f'{name}.json').read_text()); old = Image.open(RES / f'{name}.png').convert('RGBA')
    for ext in ('png', 'json'):
        keep = out / f'runtime-before.{ext}'
        if not keep.exists(): keep.write_bytes((RES / f'{name}.{ext}').read_bytes())
    sizes = JOBS[fam]; target = {k: c for c in sizes for k in meta['clips'][c]['frames']}; cells = []; kept = {}; report = {}
    for k, r in meta['frames'].items():
        ex = {kk: v for kk, v in r.items() if kk not in 'xywh'}; cell = old.crop((r['x'], r['y'], r['x'] + r['w'], r['y'] + r['h']))
        if k in target:
            src = Image.open(HERE / 'm6-composed' / fam / f'{k}.png').convert('RGBA'); assert src.size == (480, 480), k
            a, b = np.array(src.resize((r['w'], r['h']), Image.Resampling.LANCZOS), int), np.array(cell, int)
            assert (a[..., 3] == b[..., 3]).all() and (np.abs(a - b)[b[..., 3] > 0] == 0).all(), f'{k}: composed master does not match runtime'  # RGB under alpha 0 may differ
            n = sizes[target[k]]; cell = src.resize((n, n), Image.Resampling.LANCZOS)
            report.setdefault(target[k], dict(before=r['w'], after=n, displayScale=r.get('displayScale', 1.0), frames=0))['frames'] += 1
        else: kept[k] = hashlib.sha256(cell.tobytes()).hexdigest()
        cells.append((k, cell, ex))
    place, height = pack(cells)
    if height > LIMIT: raise SystemExit(f'{fam}: packed height {height} > {LIMIT}')
    atlas = Image.new('RGBA', (LIMIT, height)); fr = {}
    for k, f, ex in cells:
        x, y = place[k]; atlas.alpha_composite(f, (x, y)); fr[k] = dict(x=x, y=y, w=f.width, h=f.height, **ex)
    rects = [(v['x'], v['y'], v['x'] + v['w'], v['y'] + v['h']) for v in fr.values()]
    for i, a in enumerate(rects):
        for b in rects[i + 1:]: assert a[2] <= b[0] or b[2] <= a[0] or a[3] <= b[1] or b[3] <= a[1], ('overlap', a, b)
    for k, h in kept.items():
        v = fr[k]; assert hashlib.sha256(atlas.crop((v['x'], v['y'], v['x'] + v['w'], v['y'] + v['h'])).tobytes()).hexdigest() == h, k
    atlas.save(out / f'{name}.png', optimize=True); meta.update(width=LIMIT, height=height, frames={k: fr[k] for k in meta['frames']})
    meta['sourceSha256'] = hashlib.sha256((out / f'{name}.png').read_bytes()).hexdigest(); (out / f'{name}.json').write_text(json.dumps(meta, indent=2) + '\n')
    for clip in sizes:
        ks = meta['clips'][clip]['frames']; sheet = Image.new('RGBA', (8 * 240, -(-len(ks) // 8) * 240), '#253632')
        for i, k in enumerate(ks):
            v = fr[k]; sheet.alpha_composite(atlas.crop((v['x'], v['y'], v['x'] + v['w'], v['y'] + v['h'])).resize((240, 240), Image.Resampling.LANCZOS), (i % 8 * 240, i // 8 * 240))
        sheet.convert('RGB').save(out / f'contact-{clip}.png')
    (out / 'export.json').write_text(json.dumps(dict(family=fam, atlas=[LIMIT, height], clips=report, keptPixelHashes=len(kept)), indent=2) + '\n')
    print(fam, 'atlas', LIMIT, height, report, f'RGBA {LIMIT * height * 4 / 2 ** 20:.1f} MiB')
for fam in sys.argv[1:] or JOBS: build(fam)
