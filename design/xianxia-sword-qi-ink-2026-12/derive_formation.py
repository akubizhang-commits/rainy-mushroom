"""剑修技能水墨统一 第二批：剑阵（九天雷火、三才、四象）运行素材本地派生（2026-12），0 CU。
原图只读，新图用新文件名；前几批的产物不受影响。两仪剑阵不改。
- 九天雷火 leihuo-plate-v2 / leihuo-fire-v2 / leihuo-bolt-v2 / leihuo-flame-v1
  -> leihuo-plate-ink-v1 / leihuo-fire-ink-v1 / leihuo-bolt-ink-v1 / leihuo-flame-ink-v1：
  雷（蓝紫）按明度映射为中墨→纸白（暗处是淡墨云，亮处是纸白芯）；火（橙红）改朱砂，饱和度 ≤ 0.66，暗处混中墨；
  金黄改赭金，饱和度 ≤ 0.5。阵印图下垫一层墨纹底（云状淡墨晕染，加三道粗细、浓淡变化并有断口的墨环）。
  地火粒子改成灰度，颜色由代码着色。
- 三才 sancai-triad-v2 -> sancai-triad-ink-v1：天（上，原水蓝）水蓝，地（右下，原粉红）赭金，人（左下，原绿）石绿；
  外圈辉光（低 alpha 部分）压到约一半，主体明度略降；下面垫淡墨描边和三角形内的淡墨晕染底。
- 四象 sixiang-spirit-seals-v1 -> sixiang-spirit-seals-ink-v1：青龙、玄武降饱和，朱雀色相拉向朱砂并略降饱和，白虎不变；
  sixiang-swords-{warm,cool}-v1 -> sixiang-swords-ink-{warm,cool}-v1：剑身同样降饱和（蓝剑原为偏青的亮蓝）。
用法：python3 -B design/xianxia-sword-qi-ink-2026-12/derive_formation.py （结果确定，可重复运行）
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from derive import HERE, INK, load, mean_sat, save  # noqa: E402
REPORT = os.path.join(HERE, 'derive-report-formation.json')
MID_INK = np.array((58, 78, 94), float)
PAPER = np.array((239, 245, 250), float)


def hsv_of(im):
    rgb = np.asarray(im.convert('RGB')).astype(float) / 255
    mx, mn = rgb.max(-1), rgb.min(-1)
    v, d = mx, mx - mn
    s = np.where(mx > 0, d / np.maximum(mx, 1e-9), 0)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    dd = np.maximum(d, 1e-9)
    h = np.where(mx == r, ((g - b) / dd) % 6, np.where(mx == g, (b - r) / dd + 2, (r - g) / dd + 4)) * 60
    h = np.where(d > 0, h, 0)
    return h, s, v


def hsv_rgb(h, s, v):
    c = v * s
    x = c * (1 - np.abs((h / 60) % 2 - 1))
    m = v - c
    z = np.zeros_like(h)
    k = (h // 60).astype(int) % 6
    r = np.select([k == 0, k == 1, k == 2, k == 3, k == 4, k == 5], [c, x, z, z, x, c])
    g = np.select([k == 0, k == 1, k == 2, k == 3, k == 4, k == 5], [x, c, c, x, z, z])
    b = np.select([k == 0, k == 1, k == 2, k == 3, k == 4, k == 5], [z, z, x, c, c, x])
    return np.stack([r + m, g + m, b + m], -1) * 255


def band(h, lo, hi, soft=12):
    """色相窗口 [lo, hi]（度，可跨 0°），两侧 soft 度羽化，0..1。"""
    d_lo = (h - lo) % 360
    width = (hi - lo) % 360
    inside = d_lo <= width
    out_lo = np.minimum((lo - h) % 360, 360)
    out_hi = (h - hi) % 360
    edge = np.minimum(out_lo, out_hi)
    return np.where(inside, 1.0, np.clip(1 - edge / soft, 0, 1))


def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def rebuild(im, rgb, alpha=None):
    a = np.asarray(im.getchannel('A')).astype(float) if alpha is None else alpha
    return Image.fromarray(np.dstack([rgb.round().clip(0, 255), a.round().clip(0, 255)]).astype(np.uint8), 'RGBA')


def cloud(size, seed, scales=(6, 14, 34), weights=(.5, .3, .2)):
    """多层模糊噪声，0..1，固定种子。"""
    rng = np.random.default_rng(seed)
    acc = np.zeros((size, size))
    for sc, w in zip(scales, weights):
        n = Image.fromarray((rng.random((max(2, size // sc),) * 2) * 255).astype(np.uint8))
        n = np.asarray(n.resize((size, size), Image.BICUBIC).filter(ImageFilter.GaussianBlur(sc / 3))).astype(float) / 255
        acc += n * w
    return (acc - acc.min()) / max(acc.max() - acc.min(), 1e-9)


def brush_ring(size, cx, cy, r, width, seed, segments=40, gap=.18):
    """粗细、浓淡随固定噪声变化并有断口的墨环 alpha（0..1）。"""
    rng = np.random.default_rng(seed)
    im = Image.new('L', (size, size), 0)
    dr = ImageDraw.Draw(im)
    step = 360 / segments
    for i in range(segments):
        if rng.random() < gap:
            continue
        w = width * (.45 + .9 * rng.random())
        a = int(255 * (.45 + .55 * rng.random()))
        a0 = i * step + rng.random() * 2
        a1 = a0 + step * (.75 + .35 * rng.random())
        dr.arc((cx - r, cy - r, cx + r, cy + r), a0, a1, fill=a, width=max(1, int(round(w))))
    return np.asarray(im.filter(ImageFilter.GaussianBlur(1.2))).astype(float) / 255


def over(base, top):
    return Image.alpha_composite(base, top)


def ink_layer(size, alpha):
    a = (np.clip(alpha, 0, 1) * 255).round().astype(np.uint8)
    rgb = np.zeros((size, size, 3), np.uint8) + np.array(INK, np.uint8)
    return Image.fromarray(np.dstack([rgb, a]), 'RGBA')


def grey_share(im):
    a = np.asarray(im.getchannel('A')).astype(float) / 255
    _, s, _ = hsv_of(im)
    return round(float((a * (s <= .25)).sum() / max(a.sum(), 1e-9)), 3)


# ---------- 九天雷火 ----------
def leihuo_grade(im):
    h, s, v = hsv_of(im)
    rgb0 = np.asarray(im.convert('RGB')).astype(float)
    sw = smooth(s, .08, .25)  # 低饱和（白、灰）像素保持原样
    w_thunder = band(h, 190, 300, 15) * sw
    w_fire = band(h, 335, 32, 10) * sw
    w_gold = band(h, 33, 70, 8) * sw * (1 - band(h, 335, 32, 10))
    # 雷：按明度从中墨到纸白
    t = (smooth(v, .5, 1.0) ** 1.4)[..., None]  # 只有雷芯是纸白，雷晕都是墨
    thunder = MID_INK * (1 - t) + PAPER * t
    # 火：朱砂，暗处混入中墨（辅色要带墨底）
    fire = hsv_rgb(np.full_like(h, 4.0), np.minimum(s, .66), v * .9)
    fi = smooth(v, .25, .7)[..., None]
    fire = MID_INK * (1 - fi) + fire * fi
    gold = hsv_rgb(np.full_like(h, 38.0), np.minimum(s * .8, .5), v * .92)
    rest = np.clip(1 - w_thunder - w_fire - w_gold, 0, 1)
    rgb = rgb0 * rest[..., None] + thunder * w_thunder[..., None] + fire * w_fire[..., None] + gold * w_gold[..., None]
    return rebuild(im, rgb)


def leihuo_base(size, node_ring, fire_edge):
    c = size / 2
    yy, xx = np.mgrid[0:size, 0:size]
    r = np.hypot(xx - c + .5, yy - c + .5)
    disc = 1 - smooth(r, fire_edge * .82, fire_edge * .97)
    wash = disc * (.30 + .32 * smooth(cloud(size, 1301), .25, .85))
    rings = (brush_ring(size, c, c, node_ring, 14, 1302, 44) * .55 + brush_ring(size, c, c, fire_edge * .8, 10, 1303, 52) * .45
             + brush_ring(size, c, c, node_ring * .34, 9, 1304, 24) * .5)
    return ink_layer(size, np.clip(wash + rings * disc, 0, .82))


def leihuo():
    rep, pairs = {}, []
    plate = load('leihuo-plate-v2')
    graded = leihuo_grade(plate)
    out = over(leihuo_base(1024, 359.2, 468.9), graded)
    save(out, 'leihuo-plate-ink-v1', 'leihuo-plate-v2')
    rep['leihuo-plate-ink-v1'] = {'source': 'leihuo-plate-v2', 'thunder': 'hue 190-300 -> mid ink..paper by smooth(value,.5,1)^1.4',
                                  'fire': 'hue 335-32 -> hue 4, sat<=.66, val x.9, mixed toward mid ink below value .25..7', 'gold': 'hue 33-70 -> hue 38, sat x.8<=.5, val x.92',
                                  'inkBase': {'disc': 'fireEdge*.82..*.97 feather', 'wash': '.30+.32*cloud(seed 1301)',
                                              'rings': [[359.2, 14, 1302], [375.1, 10, 1303], [122.1, 9, 1304]], 'maxAlpha': .82, 'rgb': INK},
                                  'satBefore': mean_sat(plate), 'satAfter': mean_sat(out), 'greyBefore': grey_share(plate), 'greyAfter': grey_share(out)}
    pairs.append((plate, out))
    for name in ('leihuo-fire-v2', 'leihuo-bolt-v2'):
        src = load(name)
        new = name.replace('-v2', '-ink-v1')
        o = leihuo_grade(src)
        save(o, new, name)
        rep[new] = {'source': name, 'grade': 'same as leihuo-plate-ink-v1 (no ink base)', 'satBefore': mean_sat(src), 'satAfter': mean_sat(o),
                    'greyBefore': grey_share(src), 'greyAfter': grey_share(o)}
        pairs.append((src, o))
    src = load('leihuo-flame-v1')
    a = np.asarray(src).astype(float)
    lum = (a[..., :3] @ np.array([.299, .587, .114]))
    lum = 255 * smooth(lum / 255, .1, .95) * .3 + lum * .7
    o = rebuild(src, np.repeat(lum[..., None], 3, -1))
    save(o, 'leihuo-flame-ink-v1', 'leihuo-flame-v1')
    rep['leihuo-flame-ink-v1'] = {'source': 'leihuo-flame-v1', 'grade': 'greyscale (luma), tinted in code', 'satBefore': mean_sat(src), 'satAfter': mean_sat(o)}
    return rep, pairs


# ---------- 三才 ----------
def sancai():
    src = load('sancai-triad-v2')
    h, s, v = hsv_of(src)
    rgb0 = np.asarray(src.convert('RGB')).astype(float)
    a0 = np.asarray(src.getchannel('A')).astype(float)
    sw = smooth(s, .05, .18)
    w_sky = band(h, 165, 260, 15) * sw
    w_earth = band(h, 320, 40, 15) * sw
    w_man = band(h, 60, 164, 10) * sw
    sky = hsv_rgb(np.full_like(h, 205.0), np.clip(s * 1.1, .18, .42), v * .9)
    earth = hsv_rgb(np.full_like(h, 38.0), np.clip(s * 1.3, .22, .42), v * .9)
    man = hsv_rgb(np.full_like(h, 145.0), np.clip(s, .18, .4), v * .88)
    rest = np.clip(1 - w_sky - w_earth - w_man, 0, 1)[..., None]
    rgb = rgb0 * rest * .92 + sky * w_sky[..., None] + earth * w_earth[..., None] + man * w_man[..., None]
    # 外圈辉光（低 alpha）压到约一半，主体 alpha 不动
    k = .5 + .5 * smooth(a0 / 255, .35, .75)
    graded = rebuild(src, rgb, a0 * k)
    size = 1024
    alpha = Image.fromarray(a0.astype(np.uint8)).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(5))
    outline = np.asarray(alpha).astype(float) / 255 * .5
    tri = Image.new('L', (size, size), 0)
    rr = 332
    ImageDraw.Draw(tri).polygon([(512, 512 - rr), (512 - np.sqrt(3) * rr / 2, 512 + rr / 2), (512 + np.sqrt(3) * rr / 2, 512 + rr / 2)], fill=255)
    tri = np.asarray(tri.filter(ImageFilter.GaussianBlur(10))).astype(float) / 255
    wash = tri * (.16 + .22 * smooth(cloud(size, 1311), .25, .85))
    out = over(ink_layer(size, np.clip(np.maximum(outline, wash), 0, .7)), graded)
    save(out, 'sancai-triad-ink-v1', 'sancai-triad-v2')
    return {'sancai-triad-ink-v1': {'source': 'sancai-triad-v2', 'sky(top)': 'hue 165-260 -> 205, sat x1.1 in [.18,.42], val x.9',
                                    'earth(bottom-right)': 'hue 320-40 -> 38, sat x1.3 in [.22,.42], val x.9',
                                    'man(bottom-left)': 'hue 60-164 -> 145, sat in [.18,.4], val x.88',
                                    'glow': 'alpha x(.5..1) by alpha .35..75', 'inkBase': {'outline': 'dilate 4, blur 5, x.5', 'wash': 'triangle r332 blur 10, .16+.22*cloud(seed 1311)', 'rgb': INK},
                                    'satBefore': mean_sat(src), 'satAfter': mean_sat(out), 'greyBefore': grey_share(src), 'greyAfter': grey_share(out)}}, [(src, out)]


# ---------- 四象 ----------
def sixiang_grade(im):
    h, s, v = hsv_of(im)
    rgb0 = np.asarray(im.convert('RGB')).astype(float)
    sw = smooth(s, .06, .2)
    w_green = band(h, 95, 175, 12) * sw
    w_blue = band(h, 176, 250, 12) * sw
    w_red = band(h, 340, 45, 10) * sw
    green = hsv_rgb(np.full_like(h, 145.0), np.minimum(s * .55, .42), v * .94)
    blue = hsv_rgb(np.full_like(h, 205.0), np.minimum(s * .55, .42), v * .92)
    red = hsv_rgb(h + ((4 - h + 180) % 360 - 180) * .5, np.minimum(s * .8, .7), v * .94)
    rest = np.clip(1 - w_green - w_blue - w_red, 0, 1)[..., None]
    return rebuild(im, rgb0 * rest + green * w_green[..., None] + blue * w_blue[..., None] + red * w_red[..., None])


def sixiang():
    rep, pairs = {}, []
    for name, new in (('sixiang-spirit-seals-v1', 'sixiang-spirit-seals-ink-v1'), ('sixiang-swords-warm-v1', 'sixiang-swords-ink-warm-v1'),
                      ('sixiang-swords-cool-v1', 'sixiang-swords-ink-cool-v1')):
        src = load(name)
        o = sixiang_grade(src)
        save(o, new, name)
        rep[new] = {'source': name, 'green': 'hue 95-175 -> 145, sat x.55<=.42, val x.94', 'blue': 'hue 176-250 -> 205, sat x.55<=.42, val x.92',
                    'red': 'hue 340-45 halfway to 4, sat x.8<=.7, val x.94', 'white': 'unchanged',
                    'satBefore': mean_sat(src), 'satAfter': mean_sat(o), 'greyBefore': grey_share(src), 'greyAfter': grey_share(o)}
        pairs.append((src, o))
    return rep, pairs


def preview(pairs, path, cell):
    """左旧右新，贴在战斗地面色 (23,46,43) 上。"""
    sheet = Image.new('RGB', (cell * 2, cell * len(pairs)), (23, 46, 43))
    for i, (a, b) in enumerate(pairs):
        for j, im in enumerate((a, b)):
            k = min(cell / im.width, cell / im.height)
            t = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
            sheet.paste(t, (j * cell + (cell - t.width) // 2, i * cell + (cell - t.height) // 2), t)
    sheet.save(path, optimize=True)


def main():
    report, pairs = {}, []
    for job in (leihuo, sancai, sixiang):
        r, p = job()
        report.update(r)
        pairs.extend(p)
    preview(pairs, os.path.join(HERE, 'preview-formation.png'), cell=480)
    for k, v in report.items():
        print(k, 'sat', v['satBefore'], '->', v['satAfter'], 'grey', v.get('greyBefore'), '->', v.get('greyAfter'))
    open(REPORT, 'w').write(json.dumps(report, ensure_ascii=False, indent=2) + '\n')


if __name__ == '__main__':
    main()
