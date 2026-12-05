"""打击感精修第三批：重击顿帧逐帧对比条（改编自 ../skill-vfx-hit-feel-batch2/compare.py）。
stop-<tag>-<视口>.png：命中帧 -1 到 +6，每格 1/60 秒。上行 NOSTOP（同一构建关掉顿帧，等于第二批画面），下行本批。
格子标题写帧号、模拟时刻；本批被顿住（画面保留上一帧）的格子标“停”。
用法：python3 -B compare.py stop-seq-before stop-seq-after 1280x720
"""
import json, os, sys
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__))
res = lambda p: p if os.path.isabs(p) else os.path.join(HERE, p)
BEFORE, AFTER, VP = res(sys.argv[1]), res(sys.argv[2]), sys.argv[3]
W, H = map(int, VP.split('x'))
font = next((ImageFont.truetype(f, 17) for f in ['/System/Library/Fonts/PingFang.ttc', '/System/Library/Fonts/STHeiti Medium.ttc',
             '/System/Library/Fonts/Hiragino Sans GB.ttc'] if os.path.exists(f)), None)
WIDE = (int(W * .22), int(H * .04), int(W * .94), int(H * .7))
# 命中帧（模拟时刻，来自第二批时间线）：一剑开天唯一一击 0.45 s；剑破虚空裂隙张开回响 1.1333 s。
HITS = {'evo_tiandi': (.45, '一剑开天 命中'), 'sj_line': (1.1333, '剑破虚空 裂隙张开')}
def cell(d, name, cw, text, mark=False):
    box = WIDE; ch = int(cw * (box[3] - box[1]) / (box[2] - box[0])); p = os.path.join(d, name + '.png')
    im = Image.open(p).convert('RGB').crop(box).resize((cw, ch), Image.LANCZOS) if os.path.exists(p) else Image.new('RGB', (cw, ch), (30, 30, 30))
    dr = ImageDraw.Draw(im); dr.rectangle((0, 0, cw, 24), fill=(150, 30, 30) if mark else (0, 0, 0))
    dr.text((5, 2), text if os.path.exists(p) else text + '（无此帧）', fill=(255, 230, 160), font=font)
    return im
def grid(rows, gap=4):
    w, h = rows[0][0].size; n = max(len(r) for r in rows)
    sheet = Image.new('RGB', (w * n + gap * (n - 1), h * len(rows) + gap * (len(rows) - 1)), (40, 40, 40))
    for y, r in enumerate(rows):
        for x, im in enumerate(r): sheet.paste(im, (x * (w + gap), y * (h + gap)))
    return sheet
out = os.path.join(HERE, 'compare'); os.makedirs(out, exist_ok=True)
for tag, (t0, title) in HITS.items():
    tl = json.load(open(os.path.join(AFTER, 'timeline', f'{tag}.json')))
    frozen = lambda t: min(tl['frames'], key=lambda f: abs(f['t'] - t)).get('frozen', False)
    ks = range(-1, 7); rows = [[], []]
    for k in ks:
        t = round(t0 + k / 60, 4)
        # 同一时刻若也是 capture.cjs 的命中截图（hit1-0f 等），文件名用那个标签。
        lab = next((l for l, v in tl['shots'].items() if abs(v - t) < 1e-3), f'{t:.2f}'); name = f'{tag}-{lab}'
        rows[0].append(cell(BEFORE, name, 240, f'前 {k:+d}帧 {t:.3f}s'))
        rows[1].append(cell(AFTER, name, 240, f'后 {k:+d}帧 {t:.3f}s' + (' 停' if frozen(t) else ''), frozen(t)))
    grid(rows).save(os.path.join(out, f'stop-{tag}-{VP}.png'), optimize=True)
    print(f'compare/stop-{tag}-{VP}.png', title, 'frozen frames:', [k for k in ks if frozen(round(t0 + k / 60, 4))])
