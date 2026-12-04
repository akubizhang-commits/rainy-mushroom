"""第二批：改动技能每帧的“亮青/冰蓝”像素数（HSV 色相 170–230°、饱和度 > 0.45、明度 > 0.55）和高饱和像素数（任意色相、饱和度 > 0.6、明度 > 0.45），修改前后对比。
排除 0.10s 一格和顶部 HUD（y < 60）。用法：python3 -B cyan_check.py before after
"""
import json, os, sys
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
TAGS = ['sj_qinglian', 'sj_qinglian_floor', 'sj_sancai', 'evo_sixiang']
def count(path):
    hsv = np.asarray(Image.open(path).convert('RGB').convert('HSV')).astype(float)
    h, s, v = hsv[..., 0] * 360 / 255, hsv[..., 1] / 255, hsv[..., 2] / 255
    m = (h >= 170) & (h <= 230) & (s > .45) & (v > .55)
    hot = (s > .6) & (v > .45)
    m[:60] = False
    hot[:60] = False
    return np.array([int(m.sum()), int(hot.sum())])
out = {}
for tag in TAGS:
    row = {}
    for d in sys.argv[1:3]:
        fr = os.path.join(HERE, d, 'frames')
        row[d] = dict(zip(('cyan', 'saturated'), map(int, sum(count(os.path.join(fr, n)) for n in sorted(os.listdir(fr)) if n.startswith(tag + '-') and float(n[:-4].rsplit('-', 1)[1]) > .1))))
    out[tag] = row
print(json.dumps(out))
