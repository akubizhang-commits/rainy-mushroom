"""Preview v4: v2 cut 1 + new horizontal-slash.mp4 (frames 50-78) + v2 cut 3. No credits beyond the 10 CU clip."""
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

HERE = Path(__file__).parent
ATLAS = HERE / '../../cocos-pilot/assets/resources/tower-character'
BG = (30, 42, 38, 255)
W, H = 384, 384          # output canvas, atlas cell scale
FOOT = (150, 330)        # where the feet anchor sits on the canvas
SCALE = 160 / 330        # atlas body height / video body height

CUT1 = range(12, 41)               # v2 raw-frame numbers (1-based); trims the long hold
CUT3 = [85, 86] + list(range(91, 109))  # skip frontal windup and sleeve smear 87-90
MIDDLE = [22, 23, 24, 25, 26, 27, 28, 29, 30, 31]  # atlas frame indices (slash clip)


def key(path):
    rgb = np.asarray(Image.open(path).convert('RGB')).astype(int)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    green = (g > 150) & (g - np.maximum(r, b) > 60)
    spill = (g > np.maximum(r, b)) & ~green
    rgb[..., 1] = np.where(spill, np.maximum(r, b), g)  # simple despill
    alpha = np.where(green, 0, 255)
    return Image.fromarray(np.dstack([rgb, alpha]).astype('uint8'), 'RGBA')


def feet_x(img):
    a = np.asarray(img)[..., 3]
    ys, xs = np.where(a > 0)
    bottom = ys.max()
    return xs[ys > bottom - 12].mean(), bottom


ref = key(HERE / 'triple-slash-v2/raw-frames/001.png')
REF_X, REF_Y = feet_x(ref)


def video_frame(n, clip='triple-slash-v2'):
    img = key(HERE / f'{clip}/raw-frames/{n:03d}.png')
    size = round(img.width * SCALE)
    img = img.resize((size, size), Image.LANCZOS)
    out = Image.new('RGBA', (W, H), BG)
    out.alpha_composite(img, (round(FOOT[0] - REF_X * SCALE), round(FOOT[1] - REF_Y * SCALE)))
    return out


meta = json.loads((ATLAS / 'ground-actions.json').read_text())
sheet = Image.open(ATLAS / 'ground-actions.png')
ax, ay = meta['anchor']
blade = 72 / (108 / meta['bodyHeight'])  # default display length in cell pixels


def atlas_frame(i):
    f = meta['frames'][i]
    cell = sheet.crop((f['x'], f['y'], f['x'] + f['w'], f['y'] + f['h']))
    out = Image.new('RGBA', (W, H), BG)
    ox, oy = round(FOOT[0] - ax), round(FOOT[1] - ay)
    out.alpha_composite(cell, (ox, oy))
    gx, gy = f['guard'][0] + ox, f['guard'][1] + oy
    dx, dy = f['direction']
    n = (dx * dx + dy * dy) ** .5
    d = ImageDraw.Draw(out)
    d.line([(gx, gy), (gx + dx / n * blade, gy + dy / n * blade)], fill=(220, 228, 230, 255), width=3)
    d.line([(gx - dy / n * 5, gy + dx / n * 5), (gx + dy / n * 5, gy - dx / n * 5)], fill=(214, 189, 127, 255), width=3)
    return out


frames = [video_frame(n) for n in CUT1]
frames += [video_frame(n, 'horizontal-slash') for n in range(50, 79)]
frames += [video_frame(n) for n in CUT3]
frames += [atlas_frame(0)] * 12

(HERE / 'preview').mkdir(exist_ok=True)
big = [f.convert('RGB').resize((W * 2, H * 2), Image.LANCZOS) for f in frames]
big[0].save(HERE / 'preview/mix-v4.gif', save_all=True, append_images=big[1:], duration=42, loop=0)

cols = 12
rows = -(-len(frames) // cols)
contact = Image.new('RGB', (cols * 160, rows * 160), BG[:3])
for k, f in enumerate(frames):
    contact.paste(f.convert('RGB').crop((32, 32, 352, 352)).resize((160, 160)), (k % cols * 160, k // cols * 160))
contact.save(HERE / 'splice-v4-contact.png')
print(len(frames), 'frames')
