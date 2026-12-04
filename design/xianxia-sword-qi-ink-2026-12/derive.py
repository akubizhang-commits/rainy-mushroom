"""剑气流水墨统一（2026-12）：本地派生运行素材，0 CU。原图只读，新图用新文件名。

第一组
- 玄月斩 sword-qi-moon-sweep-v3 -> sword-qi-moon-sweep-v4：grade(208, sat x0.45)，再垫一层淡墨影
  （alpha 膨胀 6px、模糊 4px、平移 (-10,-8)，墨影色 22,33,41，alpha x0.40）。
- 逐月斩三姿态 sword-qi-crescent-ice-{diagonal,sweep,down}-v2 -> sword-qi-crescent-ink-*-v1：
  用双月斩底层 cross-layered-rear-v12（白刃加错位墨影）做仿射拟合旧图掩膜（IoU 最大），
  画布 512x512 与刀锋前沿位置保持不变，SwordQiArt SPECS 的锚点/span 无需改。
第二组
- 分光连斩 sword-shadow-luminous-v1 -> sword-shadow-ink-v1：三行分别调色，残影行再与钢蓝混合。

调色算法同 design/xianxia-skill-polish-2026-11-30/grade.py 的 grade()。
用法：python3 design/xianxia-sword-qi-ink-2026-12/derive.py （结果确定，可重复运行）
"""
import json, os, re, uuid
import numpy as np
from PIL import Image, ImageChops, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
FX = os.path.join(ROOT, 'cocos-pilot', 'assets', 'resources', 'tower-skill-fx')
INK = (22, 33, 41)
STEEL = (119, 158, 192)
REPORT = os.path.join(HERE, 'derive-report.json')


def load(name):
    return Image.open(os.path.join(FX, name + '.png')).convert('RGBA')


def grade(im, hue, sat, val=1.0):
    """按饱和度加权把色相拉向 hue（度），饱和度乘 sat，明度乘 val，alpha 不动。"""
    alpha = im.getchannel('A')
    hsv = np.asarray(im.convert('RGB').convert('HSV')).astype(float)
    h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    target = hue / 360 * 255
    d = ((target - h + 128) % 256) - 128
    w = np.clip(s / 80, 0, 1)
    h = (h + d * w) % 256
    s = s * sat
    v = np.clip(v * val, 0, 255)
    out = Image.fromarray(np.stack([h, s, v], -1).round().astype(np.uint8), 'HSV').convert('RGB')
    out.putalpha(alpha)
    return out


def mean_sat(im):
    a = np.asarray(im.getchannel('A')) > 8
    s = np.asarray(im.convert('RGB').convert('HSV')).astype(float)[..., 1][a] / 255
    return round(float(s.mean()), 3) if s.size else 0.0


def save(im, name, meta_src):
    path = os.path.join(FX, name + '.png')
    im.save(path, optimize=True)
    meta_path = path + '.meta'
    if not os.path.exists(meta_path):
        text = open(os.path.join(FX, meta_src + '.png.meta')).read()
        old = json.loads(text)['uuid']
        # 由新文件名派生固定 uuid，重复运行 .meta 不变
        new = str(uuid.uuid5(uuid.NAMESPACE_URL, 'rainy-mushroom/tower-skill-fx/' + name))
        text = text.replace(old, new)
        text = re.sub(r'"displayName": "[^"]*"', f'"displayName": "{name}"', text)
        open(meta_path, 'w').write(text)
    return path


# ---------- 第一组：玄月斩 ----------
def moon():
    src = load('sword-qi-moon-sweep-v3')
    graded = grade(src, 208, .45)
    a = src.getchannel('A').filter(ImageFilter.MaxFilter(13)).filter(ImageFilter.GaussianBlur(4))
    a = ImageChops.offset(a, -10, -8).point(lambda v: round(v * .40))
    shadow = Image.new('RGBA', src.size, INK + (0,))
    shadow.putalpha(a)
    out = Image.alpha_composite(shadow, graded)
    save(out, 'sword-qi-moon-sweep-v4', 'sword-qi-moon-sweep-v3')
    return {'sword-qi-moon-sweep-v4': {'source': 'sword-qi-moon-sweep-v3', 'grade': [208, .45, 1.0],
                                       'inkShadow': {'dilate': 6, 'blur': 4, 'offset': [-10, -8], 'rgb': INK, 'alpha': .40},
                                       'satBefore': mean_sat(src), 'satAfter': mean_sat(out)}}, (src, out)


# ---------- 第一组：逐月斩三姿态 ----------
def affine(im, size, rot, sx, sy, c_src, c_dst, resample):
    """前向：p' = R S (p - c_src) + c_dst；PIL 要逆变换系数。"""
    t = np.radians(rot)
    m = np.array([[np.cos(t), -np.sin(t)], [np.sin(t), np.cos(t)]]) @ np.diag([sx, sy])
    inv = np.linalg.inv(m)
    off = np.array(c_src) - inv @ np.array(c_dst)
    return im.transform(size, Image.AFFINE, (inv[0, 0], inv[0, 1], off[0], inv[1, 0], inv[1, 1], off[1]), resample=resample)


def centroid(mask):
    ys, xs = np.nonzero(mask)
    return xs.mean(), ys.mean()


def iou(a, b):
    return np.logical_and(a, b).sum() / max(1, np.logical_or(a, b).sum())


def shifted_iou(m, tgt, reach, step):
    """质心对齐后的掩膜再在 ±reach 内平移，返回 (iou, dx, dy)。"""
    return max(((iou(np.roll(np.roll(m, dy, 0), dx, 1), tgt), dx, dy)
                for dx in range(-reach, reach + 1, step) for dy in range(-reach, reach + 1, step)), key=lambda x: x[0])


def fit(src_a, tgt, scale, reach, step):
    """在 scale 分辨率下给 rot/sx/sy 打分：质心对齐后再做平移搜索，取最大 IoU。"""
    n = tgt.shape[0]
    s_img = src_a.resize((round(src_a.width * scale), round(src_a.height * scale)), Image.BILINEAR)
    c_src = centroid(np.asarray(s_img) > 32)
    c_tgt = centroid(tgt)
    def score(rot, sx, sy):
        m = np.asarray(affine(s_img, (n, n), rot, sx, sy, c_src, c_tgt, Image.BILINEAR)) > 32
        return shifted_iou(m, tgt, reach, step)[0]
    return score


def crescents():
    rear = load('cross-layered-rear-v12')
    rear_a = rear.getchannel('A')
    rep, previews = {}, []
    for pose in ('diagonal', 'sweep', 'down'):
        old_name = f'sword-qi-crescent-ice-{pose}-v2'
        new_name = f'sword-qi-crescent-ink-{pose}-v1'
        old = load(old_name)
        tgt_full = np.asarray(old.getchannel('A')) > 32
        # 粗搜：1/4 分辨率，旋转 5°、缩放 0.05 步长，平移 ±12px（4px 步长）
        tgt_q = np.asarray(old.getchannel('A').resize((128, 128), Image.BILINEAR)) > 32
        score = fit(rear_a, tgt_q, .25, 3, 1)
        best = max(((score(r, sx, sy), r, sx, sy)
                    for r in range(-35, 36, 5)
                    for sx in np.arange(.25, .751, .05)
                    for sy in np.arange(.15, .751, .05)), key=lambda x: x[0])
        # 精搜：全分辨率，旋转 1°、缩放 0.01 步长，平移 ±12px（3px 步长）
        score = fit(rear_a, tgt_full, 1, 12, 3)
        _, r0, sx0, sy0 = best
        best = max(((score(r, sx, sy), r, sx, sy)
                    for r in range(max(-35, r0 - 4), min(35, r0 + 4) + 1)
                    for sx in np.arange(max(.25, sx0 - .04), min(.75, sx0 + .04) + 1e-6, .01)
                    for sy in np.arange(max(.15, sy0 - .04), min(.75, sy0 + .04) + 1e-6, .01)), key=lambda x: x[0])
        _, rot, sx, sy = best
        rot, sx, sy = int(rot), round(float(sx), 2), round(float(sy), 2)
        c_src = centroid(np.asarray(rear_a) > 32)
        c_tgt = centroid(tgt_full)
        m = np.asarray(affine(rear_a, (512, 512), rot, sx, sy, c_src, c_tgt, Image.BILINEAR)) > 32
        # 平移微调 ±12px
        _, dx, dy = shifted_iou(m, tgt_full, 12, 1)
        c_dst = (c_tgt[0] + dx, c_tgt[1] + dy)
        # 预乘 alpha 再变换，避免半透明边缘发黑/发白
        out = affine(rear.convert('RGBa'), (512, 512), rot, sx, sy, c_src, c_dst, Image.BICUBIC).convert('RGBA')
        out_m = np.asarray(out.getchannel('A')) > 32
        score_iou = round(float(iou(out_m, tgt_full)), 3)
        front_old = int(np.nonzero(tgt_full.any(0))[0].max())
        front_new = int(np.nonzero(out_m.any(0))[0].max())
        save(out, new_name, old_name)
        rep[new_name] = {'source': 'cross-layered-rear-v12', 'fitTarget': old_name, 'rot': rot, 'sx': sx, 'sy': sy,
                         'dx': dx, 'dy': dy, 'iou': score_iou, 'frontOld': front_old, 'frontNew': front_new,
                         'frontDiff': front_new - front_old, 'satBefore': mean_sat(old), 'satAfter': mean_sat(out)}
        print(f'{new_name}: IoU {score_iou}  front {front_old}->{front_new} (diff {front_new - front_old})  rot {rot} sx {sx} sy {sy}')
        previews.append((old, out))
    return rep, previews


# ---------- 第二组：分光连斩 ----------
def shadow():
    src = load('sword-shadow-luminous-v1')
    rows = [(0, 128), (128, 128), (256, 64)]
    out = Image.new('RGBA', src.size, (0, 0, 0, 0))
    sats = []
    for i, (y, h) in enumerate(rows):
        band = src.crop((0, y, src.width, y + h))
        if i == 1:
            g = grade(band, 208, .5)
            rgb = np.asarray(g.convert('RGB')).astype(float)
            rgb = rgb * .45 + np.array(STEEL, float) * .55
            g2 = Image.fromarray(rgb.round().astype(np.uint8), 'RGB')
            g2.putalpha(band.getchannel('A'))
            g = g2
        else:
            g = grade(band, 208, .45)
        out.paste(g, (0, y))
        sats.append(mean_sat(g))
    save(out, 'sword-shadow-ink-v1', 'sword-shadow-luminous-v1')
    return {'sword-shadow-ink-v1': {'source': 'sword-shadow-luminous-v1',
                                    'rows': {'main': [208, .45], 'ghost': [208, .5, 'mix steel 119,158,192 x0.55'], 'glow': [208, .45]},
                                    'satBefore': mean_sat(src), 'satAfterRows': sats}}, (src, out)


def preview(pairs, path, cell=320):
    sheet = Image.new('RGB', (cell * 2, cell * len(pairs)), (60, 90, 60))
    for i, (a, b) in enumerate(pairs):
        for j, im in enumerate((a, b)):
            k = min(cell / im.width, cell / im.height)
            t = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
            sheet.paste(t, (j * cell + (cell - t.width) // 2, i * cell + (cell - t.height) // 2), t)
    sheet.save(path, optimize=True)


def main():
    report = {}
    r, moon_pair = moon()
    report.update(r)
    r, cres_pairs = crescents()
    report.update(r)
    preview([moon_pair] + cres_pairs, os.path.join(HERE, 'preview-group1.png'))
    r, shadow_pair = shadow()
    report.update(r)
    preview([shadow_pair], os.path.join(HERE, 'preview-group2.png'), cell=544)
    for k, v in report.items():
        print(k, 'sat', v.get('satBefore'), '->', v.get('satAfter', v.get('satAfterRows')))
    open(REPORT, 'w').write(json.dumps(report, ensure_ascii=False, indent=2) + '\n')
    bad = [k for k, v in report.items() if 'iou' in v and (v['iou'] < .55 or abs(v['frontDiff']) > 8)]
    if bad:
        raise SystemExit('fit check failed: ' + ', '.join(bad))


if __name__ == '__main__':
    main()
