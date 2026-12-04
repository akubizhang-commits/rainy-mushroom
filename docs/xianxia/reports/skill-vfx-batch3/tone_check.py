"""第三批：改动技能的色调统计（修改前后），排除 0.10s 一格和顶部 HUD、怪物名牌（y < 100，1280×720 下；其余视口按比例）。
- effect：与同一 tag 2.60s 帧（技能已结束）相差 > 24 的像素，作为“技能效果面积”。
- white：效果面积内的近纯白像素（饱和度 < 0.08、明度 > 0.93）。
- red：效果面积内的朱砂/红色像素（色相 < 15° 或 > 345°、饱和度 > 0.35、明度 > 0.3）。
- neutral：效果面积内的黑白灰像素（饱和度 <= 0.25 或明度 <= 0.4）占比。
输出每个 tag 的合计，以及一剑开天单帧红色占效果面积的最大值。用法：python3 -B tone_check.py before after
"""
import json, os, sys
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
TAGS = ['evo_tiandi', 'sj_line', 'sj_shadow', 'sj_gate']
def hsv(path):
    a = np.asarray(Image.open(path).convert('RGB').convert('HSV')).astype(float)
    return a[..., 0] * 360 / 255, a[..., 1] / 255, a[..., 2] / 255
def rgb(path):
    return np.asarray(Image.open(path).convert('RGB')).astype(int)
out = {}
for tag in TAGS:
    row = {}
    for d in sys.argv[1:3]:
        fr = os.path.join(HERE, d, 'frames')
        base = rgb(os.path.join(fr, f'{tag}-2.60.png'))
        cut = round(100 * base.shape[0] / 720)
        tot = dict(effect=0, white=0, red=0, neutral=0)
        red_max = 0.0
        for n in sorted(os.listdir(fr)):
            if not n.startswith(tag + '-'):
                continue
            t = float(n[:-4].rsplit('-', 1)[1])
            if t <= .1 or t >= 2.6:
                continue
            p = os.path.join(fr, n)
            eff = np.abs(rgb(p) - base).max(-1) > 24
            eff[:cut] = False
            h, s, v = hsv(p)
            white = eff & (s < .08) & (v > .93)
            red = eff & ((h < 15) | (h > 345)) & (s > .35) & (v > .3)
            neu = eff & ((s <= .25) | (v <= .4))
            for k, m in (('effect', eff), ('white', white), ('red', red), ('neutral', neu)):
                tot[k] += int(m.sum())
            if eff.sum() > 500:
                red_max = max(red_max, float(red.sum() / eff.sum()))
        tot['neutralShare'] = round(tot['neutral'] / max(1, tot['effect']), 3)
        tot['redShareMaxFrame'] = round(red_max, 4)
        row[d] = tot
    out[tag] = row
print(json.dumps(out))
