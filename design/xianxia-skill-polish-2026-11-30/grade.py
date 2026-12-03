"""Phase 2 colour grades. Originals stay untouched; graded copies get a new version suffix.

双月斩 dark wake: violet 240 deg -> muted ice blue, saturation x0.55.
逐月斩/流云 projectile crescents: saturation x0.5, hue 209 -> 203 (matches 玄月斩 moon-sweep-v3, sat 30).
"""
from PIL import Image
import numpy as np

FX = '/Users/zhangnu/WeChatProjects/rainy-mushroom/cocos-pilot/assets/resources/tower-skill-fx'
JOBS = [
    ('cross-layered-rear-v11', 'cross-layered-rear-v12', 208, .55, 1.08),
    ('cross-layered-front-v11', 'cross-layered-front-v12', 208, .55, 1.0),
    ('sword-qi-crescent-ice-diagonal-v1', 'sword-qi-crescent-ice-diagonal-v2', 203, .5, 1.0),
    ('sword-qi-crescent-ice-sweep-v1', 'sword-qi-crescent-ice-sweep-v2', 203, .5, 1.0),
    ('sword-qi-crescent-ice-down-v1', 'sword-qi-crescent-ice-down-v2', 203, .5, 1.0),
]


def grade(src, dst, hue, sat, val):
    im = Image.open(f'{FX}/{src}.png').convert('RGBA')
    alpha = im.getchannel('A')
    hsv = np.asarray(im.convert('RGB').convert('HSV')).astype(float)
    h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    # Pull every coloured pixel toward the target hue, weighted by its saturation,
    # so near-white cores keep their own (almost irrelevant) hue.
    target = hue / 360 * 255
    d = ((target - h + 128) % 256) - 128
    w = np.clip(s / 80, 0, 1)
    h = (h + d * w) % 256
    s = s * sat
    v = np.clip(v * val, 0, 255)
    out = Image.fromarray(np.stack([h, s, v], -1).round().astype(np.uint8), 'HSV').convert('RGB')
    out.putalpha(alpha)
    out.save(f'{FX}/{dst}.png', optimize=True)
    a = np.asarray(alpha) > 76
    st = np.asarray(out.convert('HSV')).astype(float)[..., 1][a] / 2.55
    print(dst, 'sat %.0f' % st.mean())


for job in JOBS:
    grade(*job)
