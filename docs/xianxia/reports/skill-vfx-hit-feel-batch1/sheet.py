"""拼图：python3 -B sheet.py frames-1280x720 1280x720
输出 sheets/hits-<视口>-<n>.png（命中瞬间：首击前 2 帧、当帧、+2、+6 帧，末击当帧、+2 帧，画面中部放大）
与 sheets/overview-<视口>-<n>.png（施放后固定时刻全画面缩略）。
可加第三个参数，逗号分隔的 tag，只拼这些（输出名带 -pick）。"""
import os, sys
from PIL import Image, ImageDraw, ImageFont
D, VP = sys.argv[1], sys.argv[2]
PICK = sys.argv[3].split(',') if len(sys.argv) > 3 else None
W, H = map(int, VP.split('x'))
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'sheets'); os.makedirs(OUT, exist_ok=True)
NAMES = {'basic': '普攻', 'sj_mark': '蚀骨剑意', 'sj_arc': '流云斩', 'sj_moon': '玄月斩', 'sj_moon_triple': '逐月斩', 'sj_cross': '双月斩',
         'sj_line': '剑破虚空', 'evo_tiandi': '一剑开天', 'sj_gate': '剑罡爆裂', 'sj_yujian': '御剑术', 'sj_yujian_flight': '御剑飞行',
         'sj_shadow': '分光连斩', 'sj_jinghong': '惊鸿剑', 'evo_wanjian': '万剑归宗', 'sj_wanjian': '周天剑阵', 'evo_wuwo': '周天剑域',
         'sj_qinglian': '九天雷火', 'sj_sancai': '三才剑阵', 'sj_formation': '两仪剑阵', 'evo_sixiang': '四象剑阵'}
ORDER = list(NAMES)
font = None
for f in ['/System/Library/Fonts/PingFang.ttc', '/System/Library/Fonts/STHeiti Medium.ttc', '/System/Library/Fonts/Hiragino Sans GB.ttc']:
    if os.path.exists(f): font = ImageFont.truetype(f, 20); break
# 画面中部（人物与木桩所在）：按视口比例取
crop = (int(W * .3), int(H * .1), int(W * .76), int(H * .62))
def sheet(kind, cols, cw, ch, per, box):
    tags = [t for t in ORDER if (PICK is None or t in PICK) and os.path.exists(os.path.join(D, f'{t}-{cols[0]}.png'))]
    for n in range(0, len(tags), per):
        part = tags[n:n + per]
        img = Image.new('RGB', (110 + cw * len(cols), 28 + ch * len(part)), (16, 20, 24)); dr = ImageDraw.Draw(img)
        for j, c in enumerate(cols): dr.text((110 + j * cw + 6, 4), c, fill=(230, 230, 230), font=font)
        for i, t in enumerate(part):
            dr.text((6, 28 + i * ch + ch // 2 - 12), NAMES[t], fill=(240, 240, 240), font=font)
            for j, c in enumerate(cols):
                p = os.path.join(D, f'{t}-{c}.png')
                if not os.path.exists(p): continue
                im = Image.open(p).convert('RGB')
                if box: im = im.crop(box)
                img.paste(im.resize((cw, ch)), (110 + j * cw, 28 + i * ch))
        suffix = '-pick' if PICK else f'-{n // per + 1}'
        img.save(os.path.join(OUT, f'{kind}-{VP}{suffix}.png'))
cw = 300; ch = int(cw * (crop[3] - crop[1]) / (crop[2] - crop[0]))
sheet('hits', ['hit1-m2f', 'hit1-0f', 'hit1-p2f', 'hit1-p6f', 'last-0f', 'last-p2f'], cw, ch, 10, crop)
ow = 230; oh = int(ow * H / W)
sheet('overview', ['0.25', '0.40', '0.55', '0.70', '0.90', '1.20', '1.60', '2.20'], ow, oh, 10, None)
