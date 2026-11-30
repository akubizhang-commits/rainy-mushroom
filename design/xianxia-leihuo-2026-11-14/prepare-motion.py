# 2026-11-29 九天雷火剑阵动态层（0 额度，本地处理）：
# - leihuo-fire-v1.png：从用户阵印图里按颜色和半径取出外圈火环（r >= 405，橙红色、偏暖），512²，游戏里两层反向缓慢旋转叠加，让火环流动。
# - leihuo-bolt-v1.png：取出阵印里的蓝紫雷纹（偏冷且亮），512²，游戏里快速明灭，让雷纹噼啪闪动。
# - leihuo-glow-v1.png / leihuo-flame-v1.png：程序生成的柔光点和火舌粒子贴图（不是美术静态图），用于雷印光、地火粒子和火星。
from pathlib import Path
from PIL import Image
import numpy as np, json, hashlib
D = Path(__file__).resolve().parent
OUT = D.parents[1]/'cocos-pilot/assets/resources/tower-skill-fx'
# 2026-11-29: VERSION=v2 cuts the layers from the colour-graded plate (grade.py); v1 files stay.
import os
V = os.environ.get('VERSION', 'v1')
plate = np.asarray(Image.open(D/f'leihuo-plate-{V}.png').convert('RGBA')).astype(float)
h, w = plate.shape[:2]; y, x = np.mgrid[:h, :w]; r = np.hypot(x - w/2 + .5, y - h/2 + .5)
rgb, a = plate[..., :3], plate[..., 3] / 255
R, G, B = rgb[..., 0], rgb[..., 1], rgb[..., 2]
warm = np.clip((R - B) / 120, 0, 1)                  # orange / red
cool = np.clip((B - R + 40) / 120, 0, 1)             # blue / violet
if os.environ.get('VERSION', 'v1') != 'v1': warm = np.clip((R - B) / 70, 0, 1); cool = np.clip((B - R + 30) / 70, 0, 1); bright = np.clip((rgb.max(-1) - 130) / 80, 0, 1)
bright = np.clip((rgb.max(-1) - 150) / 80, 0, 1)
def save(alpha, name, size):
    im = np.dstack([rgb, np.clip(alpha, 0, 1) * 255]).astype('uint8')
    Image.fromarray(im, 'RGBA').resize((size, size), Image.Resampling.LANCZOS).save(OUT/name)
    return name
rim = np.clip((r - 395) / 20, 0, 1)
save(a * warm * rim, f'leihuo-fire-{V}.png', 512)
save(a * cool * bright, f'leihuo-bolt-{V}.png', 512)
if V != 'v1':
    Image.open(D/f'leihuo-plate-{V}.png').save(OUT/f'leihuo-plate-{V}.png')
# Soft round glow, white; tinted in game.
g = np.mgrid[:128, :128]; d = np.hypot(g[0] - 63.5, g[1] - 63.5) / 64
glow = np.clip(1 - d, 0, 1) ** 2.2
Image.fromarray(np.dstack([np.full((128, 128, 3), 255), glow * 255]).astype('uint8'), 'RGBA').save(OUT/'leihuo-glow-v1.png')
# Flame tongue 64x128: teardrop (round bottom, pointed top), white-hot core, soft edge; tinted in game.
fy, fx = np.mgrid[:128, :64].astype(float); v = 1 - fy / 127                   # v: 0 bottom .. 1 top
half = np.where(v < .25, np.sqrt(np.clip(1 - ((.25 - v) / .25) ** 2, 0, 1)), (1 - (v - .25) / .75) ** 1.4) * 26 + 1e-6
u = np.abs(fx - 31.5) / half
body = np.clip(1 - u, 0, 1) ** 1.3 * np.clip(v / .06, 0, 1)
core = np.clip(1 - u * 1.8, 0, 1) * np.clip(1 - v * 1.3, 0, 1)
col = np.stack([np.full_like(v, 255), 150 + 105 * core, 60 + 195 * core ** 2], -1)
Image.fromarray(np.dstack([col, body * 255]).clip(0, 255).astype('uint8'), 'RGBA').save(OUT/'leihuo-flame-v1.png')
names = [f'leihuo-fire-{V}.png', f'leihuo-bolt-{V}.png', 'leihuo-glow-v1.png', 'leihuo-flame-v1.png'] + ([f'leihuo-plate-{V}.png'] if V != 'v1' else [])
(D/f'motion-{V}.json' if V != 'v1' else D/'motion.json').write_text(json.dumps({n: hashlib.sha256((OUT/n).read_bytes()).hexdigest() for n in names}, indent=1) + '\n')
for n in names: print(n, Image.open(OUT/n).size)
