"""第三批（点睛与收尾）：复制自 ../skill-vfx-batch2/pixel_check.py，tag 加了普攻 basic 与蚀骨剑意 sj_mark。未改技能的修改前后帧逐像素对比。忽略顶部计时 HUD 框与 0.10s 一格（多数仍是载入画面）。
用法：python3 pixel_check.py before after  /  python3 pixel_check.py before-844x390 after-844x390
"""
import json, os, sys
from PIL import Image, ImageChops
HERE = os.path.dirname(os.path.abspath(__file__))
TAGS = ['sj_arc', 'sj_cross', 'sj_moon', 'sj_moon_triple', 'sj_formation', 'basic', 'sj_mark']
b, a = (os.path.join(HERE, x, 'frames') for x in sys.argv[1:3])
out = {}
for name in sorted(os.listdir(a)):
    tag, t = name[:-4].rsplit('-', 1)
    if tag not in TAGS or float(t) <= .1:
        continue
    box = ImageChops.difference(Image.open(os.path.join(b, name)).convert('RGB'), Image.open(os.path.join(a, name)).convert('RGB')).getbbox()
    out[name] = list(box) if box else None
boxes = sorted({tuple(v) for v in out.values() if v})
print(json.dumps({'frames': len(out), 'identical': sum(v is None for v in out.values()), 'diffBoxes': boxes}))
