"""最差情况近景：python3 -B worst.py frames-844x390 844x390 → sheets/worst-<视口>.png
每格是画面中部放大，左上角标技能和时刻（相对施放起点）。"""
import os, sys
from PIL import Image, ImageDraw, ImageFont
D, VP = sys.argv[1], sys.argv[2]
W, H = map(int, VP.split('x'))
HERE = os.path.dirname(os.path.abspath(__file__))
font = next((ImageFont.truetype(f, 22) for f in ['/System/Library/Fonts/PingFang.ttc', '/System/Library/Fonts/STHeiti Medium.ttc', '/System/Library/Fonts/Hiragino Sans GB.ttc'] if os.path.exists(f)), None)
CELLS = [
    ('sj_cross-hit1-0f', '双月斩 命中当帧：白色大光团'), ('sj_jinghong-last-0f', '惊鸿剑 末击：白色星芒'), ('sj_moon-hit1-p2f', '玄月斩 命中+2帧：白光团'),
    ('sj_line-hit1-0f', '剑破虚空 0.35s 命中（剑身经过）'), ('sj_line-0.90', '剑破虚空 0.90s 三击已结束'), ('sj_line-1.20', '剑破虚空 1.20s 才撕开，无命中反馈'),
    ('evo_wanjian-hit1-0f', '万剑归宗 首击：整屏放射剑痕'), ('sj_wanjian-0.70', '周天剑阵 0.70s：剑环细、剑很小'), ('sj_yujian-hit1-p2f', '御剑术 命中+2帧：反馈很小'),
    ('sj_formation-last-0f', '两仪剑阵 末击：金色光团'), ('evo_sixiang-last-0f', '四象剑阵 末击：金色光团'), ('basic-hit1-p2f', '普攻 命中+2帧：只有伤害数字'),
]
box = (int(W * .3), int(H * .08), int(W * .76), int(H * .64))
cw = 520; ch = int(cw * (box[3] - box[1]) / (box[2] - box[0]))
img = Image.new('RGB', (cw * 3, ch * 4), (16, 20, 24)); dr = ImageDraw.Draw(img)
for i, (f, label) in enumerate(CELLS):
    p = os.path.join(D, f + '.png')
    if not os.path.exists(p): print('missing', p); continue
    x, y = (i % 3) * cw, (i // 3) * ch
    img.paste(Image.open(p).convert('RGB').crop(box).resize((cw, ch)), (x, y))
    dr.rectangle((x, y, x + cw - 1, y + 32), fill=(0, 0, 0)); dr.text((x + 8, y + 3), label, fill=(255, 230, 160), font=font)
os.makedirs(os.path.join(HERE, 'sheets'), exist_ok=True)
img.save(os.path.join(HERE, 'sheets', f'worst-{VP}.png'))
