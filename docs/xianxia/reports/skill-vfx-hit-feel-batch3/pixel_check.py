"""打击感精修第三批（复制自第二批，只改 TOUCHED）。原说明：打击感精修第二批：本批没改的技能，before/after 每一帧逐像素对比（改编自 ../skill-vfx-batch3/pixel_check.py）。
本目录的截图直接写在 <dir>/*.png（不是 <dir>/frames）。忽略右上角 HUD 计时框（HUD_CLOCK，按视口）。
用法：python3 -B pixel_check.py ../skill-vfx-hit-feel-batch1/after after [tag,tag,...]
缺省 tag = 全部，去掉本批改动的 sj_line、evo_wanjian、sj_wanjian、evo_wuwo。有任何一帧不同就以非零退出。"""
import json, os, sys
from PIL import Image, ImageChops
HERE = os.path.dirname(os.path.abspath(__file__))
TOUCHED = {'sj_line', 'evo_tiandi'}  # 第三批：顿帧只落在这两个 tag；四象只加声音，不在此列
# 右上角计时框（两次截图的墙钟秒数不同）：1280x720 实测差异框 (1040,25)-(1093,43)，844x390 实测见 README。
HUD_CLOCK = {(1280, 720): (1030, 18, 1104, 50), (844, 390): (674, 8, 732, 34)}
b, a = (x if os.path.isabs(x) else os.path.join(HERE, x) for x in sys.argv[1:3])
pick = set(sys.argv[3].split(',')) if len(sys.argv) > 3 else None
out, sizes = {}, set()
for name in sorted(os.listdir(a)):
    if not name.endswith('.png'):
        continue
    tag = name.split('-', 1)[0]
    if (pick and tag not in pick) or (not pick and tag in TOUCHED):
        continue
    x, y = Image.open(os.path.join(b, name)).convert('RGB'), Image.open(os.path.join(a, name)).convert('RGB')
    sizes.add(x.size)
    hud = HUD_CLOCK.get(x.size)
    if hud:
        for im in (x, y):
            im.paste((0, 0, 0), hud)
    box = ImageChops.difference(x, y).getbbox()
    out[name] = list(box) if box else None
diff = {k: v for k, v in out.items() if v}
print(json.dumps({'frames': len(out), 'identical': len(out) - len(diff), 'sizes': sorted(sizes), 'hudClock': [HUD_CLOCK.get(s) for s in sorted(sizes)],
                  'diff': diff}, ensure_ascii=False))
sys.exit(1 if diff or not out else 0)
