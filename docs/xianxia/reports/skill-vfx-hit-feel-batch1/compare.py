"""第一批（命中反馈统一）前后对比拼图。改编自 ../skill-vfx-batch3/compare.py。
hits-<视口>.png：每个改动技能一行，左三格 before、右三格 after（首击当帧、首击 +2 帧、末击当帧），裁画面中部放大。
worst-<视口>.png：审计 worst 拼图（../skill-vfx-hit-feel-audit/sheets/worst-*.png）同一组 12 格，每格左 before 右 after。
before 是审计时对未改基线的截图 ../skill-vfx-hit-feel-audit/frames-<视口>，after 是本目录 after / after-844x390。
用法：python3 -B compare.py ../skill-vfx-hit-feel-audit/frames-1280x720 after 1280x720
"""
import os, sys
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__))
res = lambda p: p if os.path.isabs(p) else os.path.join(HERE, p)
BEFORE, AFTER, VP = res(sys.argv[1]), res(sys.argv[2]), sys.argv[3]
W, H = map(int, VP.split('x'))
font = next((ImageFont.truetype(f, 20) for f in ['/System/Library/Fonts/PingFang.ttc', '/System/Library/Fonts/STHeiti Medium.ttc',
             '/System/Library/Fonts/Hiragino Sans GB.ttc'] if os.path.exists(f)), None)
ROWS = [('sj_cross', '双月斩'), ('sj_moon', '玄月斩'), ('sj_jinghong', '惊鸿剑'), ('sj_shadow', '分光连斩'),
        ('sj_formation', '两仪剑阵'), ('evo_sixiang', '四象剑阵'), ('sj_sancai', '三才剑阵'), ('basic', '普攻')]
SHOTS = [('hit1-0f', '首击当帧'), ('hit1-p2f', '首击+2帧'), ('last-0f', '末击当帧')]
WORST = [
    ('sj_cross-hit1-0f', '双月斩 命中当帧'), ('sj_jinghong-last-0f', '惊鸿剑 末击'), ('sj_moon-hit1-p2f', '玄月斩 命中+2帧'),
    ('sj_line-hit1-0f', '剑破虚空 命中'), ('sj_line-0.90', '剑破虚空 0.90s'), ('sj_line-1.20', '剑破虚空 1.20s'),
    ('evo_wanjian-hit1-0f', '万剑归宗 首击'), ('sj_wanjian-0.70', '周天剑阵 0.70s'), ('sj_yujian-hit1-p2f', '御剑术 命中+2帧'),
    ('sj_formation-last-0f', '两仪剑阵 末击'), ('evo_sixiang-last-0f', '四象剑阵 末击'), ('basic-hit1-p2f', '普攻 命中+2帧'),
]
box = (int(W * .3), int(H * .08), int(W * .76), int(H * .64))
def cell(d, name, cw, text):
    ch = int(cw * (box[3] - box[1]) / (box[2] - box[0]))
    p = os.path.join(d, name + '.png')
    im = Image.open(p).convert('RGB').crop(box).resize((cw, ch), Image.LANCZOS) if os.path.exists(p) else Image.new('RGB', (cw, ch), (30, 30, 30))
    dr = ImageDraw.Draw(im); dr.rectangle((0, 0, cw, 28), fill=(0, 0, 0)); dr.text((6, 3), text if os.path.exists(p) else text + '（无此帧）', fill=(255, 230, 160), font=font)
    return im
def grid(rows, gap=4, split=None):
    w, h = rows[0][0].size; n = len(rows[0])
    sheet = Image.new('RGB', (w * n + gap * (n - 1) + (12 if split else 0), h * len(rows) + gap * (len(rows) - 1)), (40, 40, 40))
    for y, r in enumerate(rows):
        for x, im in enumerate(r):
            sheet.paste(im, (x * (w + gap) + (12 if split and x >= split else 0), y * (h + gap)))
    return sheet
out = os.path.join(HERE, 'compare'); os.makedirs(out, exist_ok=True)
rows = [[cell(BEFORE, f'{tag}-{s}', 360, f'前 {name} {lab}') for s, lab in SHOTS] + [cell(AFTER, f'{tag}-{s}', 360, f'后 {name} {lab}') for s, lab in SHOTS]
        for tag, name in ROWS]
grid(rows, split=3).save(os.path.join(out, f'hits-{VP}.png'), optimize=True)
pairs = [[cell(BEFORE, f, 400, f'前 {lab}'), cell(AFTER, f, 400, f'后 {lab}')] for f, lab in WORST]
grid([pairs[i] + pairs[i + 1] for i in range(0, len(pairs), 2)]).save(os.path.join(out, f'worst-{VP}.png'), optimize=True)
print('compare/hits-%s.png compare/worst-%s.png' % (VP, VP))
