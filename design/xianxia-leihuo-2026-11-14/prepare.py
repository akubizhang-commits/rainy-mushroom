# 2026-11-14 九天雷火剑阵 plate: user art source/plate-user-original.png (1254², pure black background).
# Black key like the 四象 seals: alpha = max channel, unpremultiply RGB. The plate is recentred on the measured
# centre of the 8 thunder nodes and cropped square; runtime size 1024². Node geometry is written to plate.json.
import numpy as np, json, math
from PIL import Image
HERE = __import__('pathlib').Path(__file__).resolve().parent
src = Image.open(HERE / 'source/plate-user-original.png').convert('RGB'); a = np.array(src).astype(int); H, W, _ = a.shape
s = 1254 / 1024
guess = [(512,155),(765,240),(865,500),(765,740),(512,845),(255,740),(155,500),(255,240)]
nodes = []
for gx, gy in guess:
    x0, y0, w = int(gx*s), int(gy*s), int(75*s); sub = a[y0-w:y0+w, x0-w:x0+w]
    m = (sub[:,:,2] > 120) & (sub[:,:,2] > sub[:,:,1] + 40); ys, xs = np.where(m); nodes.append((x0-w+xs.mean(), y0-w+ys.mean()))
cx, cy = np.mean([n[0] for n in nodes]), np.mean([n[1] for n in nodes])
ring = float(np.mean([math.hypot(x-cx, y-cy) for x, y in nodes]))
half = int(min(cx, cy, W-cx, H-cy))  # largest square around the centre inside the source
box = (round(cx-half), round(cy-half), round(cx+half), round(cy+half))
rgb = np.array(src.crop(box)).astype(float) / 255
alpha = rgb.max(axis=2); alpha[alpha < .02] = 0
colour = np.clip(rgb / np.maximum(alpha[..., None], .001), 0, 1)
rgba = Image.fromarray(np.round(np.dstack((colour, alpha))*255).astype('uint8'), 'RGBA')
side = box[2]-box[0]; out = rgba.resize((1024, 1024), Image.Resampling.LANCZOS); out.save(HERE / 'leihuo-plate-v1.png')
k = 1024 / side
meta = dict(source='source/plate-user-original.png', crop=box, runtime=[1024, 1024], method='max-channel alpha, unpremultiply RGB',
            nodeRingPx=round(ring*k, 1), nodeAngles=[round(math.degrees(math.atan2(-(y-cy), x-cx)), 1) for x, y in nodes],
            fireEdgePx=round(555*k, 1), wispEdgePx=round(605*k, 1))
(HERE / 'plate.json').write_text(json.dumps(meta, indent=1) + '\n'); print(meta)
