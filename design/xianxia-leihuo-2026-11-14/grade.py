# 2026-11-29 色调统一：九天雷火阵印比两仪/三才/四象艳得多（霓虹橙红+电紫，亮区饱和52，三才21、四象41）。
# 本地调色出 leihuo-plate-v2.png（v1 保留）：
# - 整体饱和度 ×SAT；紫色（色相 250–300°）向淡蓝（215°）偏，接近三才/四象的冷色；橙红略向金偏。
# - 高光压一点，透明度 ×ALPHA，让阵印像其他剑阵一样略透地面。
from pathlib import Path
from PIL import Image
import numpy as np, colorsys, json, hashlib, os
D = Path(__file__).resolve().parent
SAT, ALPHA, HI = .6, .9, .92
src = Image.open(D/'leihuo-plate-v1.png').convert('RGBA')
a = np.asarray(src).astype(float) / 255
rgb, al = a[..., :3], a[..., 3]
mx, mn = rgb.max(-1), rgb.min(-1); v = mx; s = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
# hue in degrees
r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]; d = np.maximum(mx - mn, 1e-6)
h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
violet = np.clip(1 - np.abs(h - 270) / 40, 0, 1)
h = h + violet * (215 - h) * .75
warm = np.clip(1 - np.abs(((h + 180) % 360) - 180 - 15) / 30, 0, 1)
h = h + warm * 8
s = s * SAT
v = np.where(v > HI, HI + (v - HI) * .5, v)
# hsv -> rgb
c = v * s; hp = (h % 360) / 60; x = c * (1 - np.abs(hp % 2 - 1)); m = v - c
z = np.zeros_like(c); i = np.floor(hp).astype(int) % 6
sel = [(c, x, z), (x, c, z), (z, c, x), (z, x, c), (x, z, c), (c, z, x)]
out = np.zeros_like(rgb)
for k, (R, G, B) in enumerate(sel):
    mk = i == k
    out[..., 0][mk] = R[mk]; out[..., 1][mk] = G[mk]; out[..., 2][mk] = B[mk]
out += m[..., None]
im = np.dstack([out, al * ALPHA]).clip(0, 1) * 255
Image.fromarray(im.round().astype('uint8'), 'RGBA').save(D/'leihuo-plate-v2.png')
(D/'grade.json').write_text(json.dumps({'from': 'leihuo-plate-v1.png', 'to': 'leihuo-plate-v2.png', 'saturation': SAT, 'alpha': ALPHA,
  'highlight_knee': HI, 'violet_to_hue': 215, 'warm_shift_deg': 8,
  'sha256': hashlib.sha256((D/'leihuo-plate-v2.png').read_bytes()).hexdigest()}, indent=1) + '\n')
print('ok')
