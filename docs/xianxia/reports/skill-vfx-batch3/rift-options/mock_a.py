"""剑破虚空裂隙 方案 A（纯本地）试制：由 line-rift-reference-v1 的撕裂轮廓派生水墨版。
只写 scratch，不进运行目录。
- 轮廓：保留参考图的撕裂锯齿，但把闪电式长尖刺压到 ±16px 内，再叠细碎高频毛边（撕纸纤维）。
- 撕裂边：纸白（236,238,232）窄边，外缘带纤维毛刺；外面一圈淡墨晕（不是蓝光），极淡钢蓝。
- 虚空分层：靠边一圈中墨（被撕开的纸背阴影），向内过渡到浓墨，再向内最深；
  深处有低频墨云旋涡（浓淡交替）和几颗极淡纸白微点，表现"后面还有空间"。
"""
import os
import numpy as np
from PIL import Image, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__))
FX = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(HERE))))), 'cocos-pilot', 'assets', 'resources', 'tower-skill-fx')
rng = np.random.default_rng(20261205)
PAPER = np.array((236, 238, 232), float)
MID = np.array((70, 86, 98), float)
INK = np.array((22, 33, 41), float)
DEEP = np.array((8, 12, 17), float)
def smooth1d(v, win):
    k = np.hanning(win); k /= k.sum(); p = win // 2
    return np.convolve(np.pad(v, p, mode='edge'), k, mode='valid')[:len(v)]
def blur(a, r):
    return np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))) / 255
def grow(a, n):
    return np.asarray(Image.fromarray((a * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(n))) > 127
def shrink(a, n):
    return np.asarray(Image.fromarray((a * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(n))) > 127
def build():
    src = np.asarray(Image.open(os.path.join(FX, 'line-rift-reference-v1.png')).convert('RGBA')).astype(float)
    H, W = src.shape[:2]
    al, mx, mn = src[..., 3], src[..., :3].max(-1), src[..., :3].min(-1)
    # 开口 = 黑洞 + 亮边（参考图里亮边就是撕口的唇）。
    hole = (al > 150) & ((mx < 70) | (mn > 170))
    xs = np.arange(W)
    top = np.full(W, np.nan); bot = np.full(W, np.nan)
    for x in range(W):
        ys = np.nonzero(hole[:, x])[0]
        if len(ys) > 2: top[x], bot[x] = ys.min(), ys.max()
    ok = ~np.isnan(top)
    x0, x1 = xs[ok].min(), xs[ok].max()
    ti = np.interp(xs, xs[ok], top[ok]); bi = np.interp(xs, xs[ok], bot[ok])
    mid = smooth1d((ti + bi) / 2, 81)
    # 压尖刺：相对平滑包络的偏差限幅，保留锯齿节奏。
    def tame(edge, sign):
        base = smooth1d(edge, 61)
        d = np.clip(edge - base, -16, 16)
        fine = smooth1d(rng.normal(0, 1, W), 5) * 5  # 撕纸细毛边
        return base + d * .9 + fine
    up = tame(ti, -1); dn = tame(bi, 1)
    t = np.clip((xs - x0) / (x1 - x0), 0, 1)
    # 两端收尖（裂口两头是缝），不让端部方钝。
    taper = np.clip(np.minimum(t / .06, (1 - t) / .10), 0, 1) ** .6
    up = mid - (mid - up) * taper; dn = mid + (dn - mid) * taper
    yy = np.arange(H)[:, None]
    valid = ((xs >= x0) & (xs <= x1))[None]
    open_ = (yy >= up[None]) & (yy <= dn[None]) & valid
    # 参考图尾端的碎洞保留为"裂开的小口"。
    tail = hole & (xs[None] > x1 - 120)
    open_ = open_ | tail
    # 纸白撕口：开口外缘 3-5px，外缘再长纤维毛刺。
    # 撕口宽度沿边变化（2-9px）：低频噪声决定每处纸边厚薄，外缘再长纤维毛刺。
    wn = blur(rng.random((H, W)), 6); wn = (wn - wn.min()) / (wn.max() - wn.min())
    ring = [grow(open_, n) & ~open_ for n in (3, 5, 7, 9, 11, 13, 15, 17, 19)]
    lip = ring[0].copy()
    for i, r in enumerate(ring[1:], 1):
        lip |= r & (wn > .18 + i * .085)
    fibers = (blur(rng.random((H, W)), .6) > .6) & (rng.random((H, W)) > .45)
    lip |= grow(lip, 5) & ~lip & ~open_ & fibers
    # 虚空分层：到边距离。
    d1 = shrink(open_, 7); d2 = shrink(open_, 17); d3 = shrink(open_, 31)
    depth = (open_.astype(float) * .25 + d1 * .25 + d2 * .25 + d3 * .25)
    depth = blur(depth, 4) * open_
    cloud = blur(rng.random((H, W)), 9)
    cloud = (cloud - cloud.min()) / (cloud.max() - cloud.min())
    swirl = blur(rng.random((H, W)), 3)
    swirl = (swirl - swirl.min()) / (swirl.max() - swirl.min())
    k = np.clip(depth + (cloud - .5) * .55 + (swirl - .5) * .25, 0, 1)[..., None]
    col = np.where(k < .5, MID * (1 - k / .5) + INK * (k / .5), INK * (1 - (k - .5) / .5) + DEEP * ((k - .5) / .5))
    # 纸背阴影：撕口内侧 4px 偏亮中墨（翻起的纸背）
    inner_rim = open_ & ~shrink(open_, 9)
    col = np.where(inner_rim[..., None], col * .55 + MID * .45, col)
    # 深处极淡微点
    dots = (rng.random((H, W)) > .9993) & d2
    dots = blur(dots.astype(float) * 6, .8)
    col = col * (1 - dots[..., None] * .6) + PAPER * dots[..., None] * .6
    rgb = np.where(lip[..., None], PAPER, col)
    a = np.where(open_ | lip, 1., 0.)
    a = np.maximum(blur(a, .6) * (open_ | lip | grow(open_ | lip, 3)), a)
    # 外晕：先一层淡墨洇开（宣纸受潮），再极淡一层浅灰蓝，只为暗底上可见。
    wash = blur(grow(open_ | lip, 7).astype(float), 7) * .42 * (.6 + .4 * cloud)
    haze = blur(grow(open_, 11).astype(float), 16) * .22
    a_in = a[..., None]
    rgb2 = rgb * a_in + MID * wash[..., None] * (1 - a_in)
    a2 = a + wash * (1 - a)
    hz = np.array((170, 186, 198), float)
    out_rgb = rgb2 + hz * haze[..., None] * (1 - a2[..., None])
    out_a = a2 + haze * (1 - a2)
    out_rgb = out_rgb / np.maximum(out_a[..., None], 1e-6)
    img = np.dstack([out_rgb, out_a * 255]).round().clip(0, 255).astype(np.uint8)
    return Image.fromarray(img, 'RGBA')
BG = (24, 44, 42, 255)
from PIL import ImageDraw, ImageFont
FONT = ImageFont.truetype('/System/Library/Fonts/STHeiti Medium.ttc', 22)
def stage(tex, reach, prof, size, scale):
    """按 drawRift 的方式把纹理拉伸到 reach 长；prof(t)=该处开口高度（px，1280 基准），
    逐列竖向缩放，模拟"撕口从剑出发处向前推进"。"""
    W, H = size
    canvas = Image.new('RGBA', (W, H), BG)
    rw = int(reach * scale)
    base = tex.resize((rw, tex.height), Image.LANCZOS)
    ox, cy = int(W * .08), H // 2
    layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    step = 4
    for x in range(0, rw, step):
        h = max(1, int(prof(x / rw) * scale))
        col = base.crop((x, 0, min(rw, x + step), tex.height)).resize((min(step, rw - x), h), Image.LANCZOS)
        layer.alpha_composite(col, (ox + x, cy - h // 2))
    canvas.alpha_composite(layer)
    return canvas
def board(tex, path, title):
    sm = lambda v: max(0., min(1., v)) ** 2 * (3 - 2 * max(0., min(1., v)))
    full = 154
    stages = [
        ('0.52 s 细缝先行（纸白一线）', lambda t: 6),
        ('0.62 s 撕口由剑出发处向前推进', lambda t: 6 + (full - 6) * sm((.55 - t) / .25)),
        ('0.80 s 全开：撕边 + 分层虚空', lambda t: full),
        ('1.50 s 合拢', lambda t: 6 + (full - 6) * .4),
    ]
    out = []
    for size, sc, vp in (((1280, 720), 1.0, '1280x720'), ((844, 390), 844 / 1280, '844x390')):
        for name, prof in stages:
            im = stage(tex, 980, prof, size, sc)
            im = im.crop((0, int(size[1] * .3), size[0], int(size[1] * .7))).convert('RGB')
            ImageDraw.Draw(im).text((12, 8), f'{vp}  {name}', font=FONT, fill=(230, 230, 220))
            out.append(im)
    Wt = 1280
    rows = [out[i:i + 2] for i in range(0, len(out), 2)]
    hh = sum(max(t.height for t in r) + 6 for r in rows) + 44
    sheet = Image.new('RGB', (Wt * 2 + 6, hh), (0, 0, 0))
    ImageDraw.Draw(sheet).text((12, 8), title, font=FONT, fill=(255, 255, 255))
    y = 44
    for r in rows:
        for i, t in enumerate(r):
            sheet.paste(t, (i * (Wt + 6), y))
        y += max(t.height for t in r) + 6
    sheet.save(path)
if __name__ == '__main__':
    tex = build()
    tex.save(os.path.join(HERE, 'option-a-candidate.png'))
    bg = Image.new('RGBA', tex.size, (40, 60, 60, 255)); bg.alpha_composite(tex)
    bg.convert('RGB').save(os.path.join(HERE, 'option-a-texture.png'))
    board(tex, os.path.join(HERE, 'option-a-mock.png'), '方案A 纯本地：参考图撕口轮廓派生水墨版 + 撕口分段推进（示意，非实机）')
