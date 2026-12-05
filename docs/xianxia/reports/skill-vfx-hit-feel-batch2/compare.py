"""打击感精修第二批前后对比拼图（改编自 ../skill-vfx-hit-feel-batch1/compare.py）。
rift-<视口>.png：剑破虚空。上两行 before/after 同一时刻；第三行 after 的裂隙张开序列（rift-seq-after*，标出镜头偏移和这一帧的音效）。
wanjian-<视口>.png：万剑归宗起手放射（0.25、0.40 s、首击前 2 帧、首击当帧），上前下后。
orbit-<视口>.png：周天剑阵 0.40–1.20 s，上前下后。
before = ../skill-vfx-hit-feel-batch1/after[-844x390]（第一批的状态，没有重拍）。
用法：python3 -B compare.py ../skill-vfx-hit-feel-batch1/after after rift-seq-after 1280x720
"""
import json, os, sys
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__))
res = lambda p: p if os.path.isabs(p) else os.path.join(HERE, p)
BEFORE, AFTER, SEQ, VP = res(sys.argv[1]), res(sys.argv[2]), res(sys.argv[3]), sys.argv[4]
W, H = map(int, VP.split('x'))
font = next((ImageFont.truetype(f, 18) for f in ['/System/Library/Fonts/PingFang.ttc', '/System/Library/Fonts/STHeiti Medium.ttc',
             '/System/Library/Fonts/Hiragino Sans GB.ttc'] if os.path.exists(f)), None)
CENTER = (int(W * .3), int(H * .08), int(W * .76), int(H * .64))
WIDE = (int(W * .22), int(H * .04), int(W * .94), int(H * .7))
def cell(d, name, cw, text, box=CENTER):
    ch = int(cw * (box[3] - box[1]) / (box[2] - box[0]))
    p = os.path.join(d, name + '.png')
    im = Image.open(p).convert('RGB').crop(box).resize((cw, ch), Image.LANCZOS) if os.path.exists(p) else Image.new('RGB', (cw, ch), (30, 30, 30))
    dr = ImageDraw.Draw(im); dr.rectangle((0, 0, cw, 26), fill=(0, 0, 0)); dr.text((6, 2), text if os.path.exists(p) else text + '（无此帧）', fill=(255, 230, 160), font=font)
    return im
def grid(rows, gap=4):
    w, h = rows[0][0].size; n = max(len(r) for r in rows)
    sheet = Image.new('RGB', (w * n + gap * (n - 1), h * len(rows) + gap * (len(rows) - 1)), (40, 40, 40))
    for y, r in enumerate(rows):
        for x, im in enumerate(r): sheet.paste(im, (x * (w + gap), y * (h + gap)))
    return sheet
def pair(tag, shots, cw, box=CENTER):
    return [[cell(BEFORE, f'{tag}-{s}', cw, f'前 {lab}', box) for s, lab in shots], [cell(AFTER, f'{tag}-{s}', cw, f'后 {lab}', box) for s, lab in shots]]
out = os.path.join(HERE, 'compare'); os.makedirs(out, exist_ok=True)
# 剑破虚空：裂隙序列标注镜头偏移和音效。
tl = json.load(open(os.path.join(SEQ, 'timeline', 'sj_line.json')))
frame = lambda t: min(tl['frames'], key=lambda f: abs(f['t'] - t))
def seq(label, t):
    f = frame(t); snd = ','.join(s['name'] for s in f['sounds'])
    return cell(SEQ, f'sj_line-{label}', 300, f'后 {label}s 镜头{f["cam"]:.1f}px {snd}', WIDE)
line = pair('sj_line', [('hit1-0f', '第1刀'), ('0.55', '0.55s'), ('0.70', '0.70s'), ('0.90', '0.90s'), ('1.20', '1.20s')], 300, WIDE)
line.append([seq(l, t) for l, t in [('1.00', 1.0), ('1.10', 1.1), ('1.13', 1.13), ('1.15', 1.15), ('1.20', 1.2)]])
grid(line).save(os.path.join(out, f'rift-{VP}.png'), optimize=True)
grid(pair('evo_wanjian', [('0.25', '0.25s'), ('0.40', '0.40s'), ('hit1-m2f', '首击前2帧'), ('hit1-0f', '首击当帧')], 340)).save(
    os.path.join(out, f'wanjian-{VP}.png'), optimize=True)
grid(pair('sj_wanjian', [('0.40', '0.40s'), ('0.55', '0.55s'), ('0.70', '0.70s'), ('0.90', '0.90s'), ('1.20', '1.20s')], 300)).save(
    os.path.join(out, f'orbit-{VP}.png'), optimize=True)
print(f'compare/rift-{VP}.png compare/wanjian-{VP}.png compare/orbit-{VP}.png')
