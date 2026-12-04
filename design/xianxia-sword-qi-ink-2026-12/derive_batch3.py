"""剑修技能水墨统一 第三批：剑破虚空裂隙改成墨痕笔触（2026-12），本地派生，0 CU。
原图只读，新图用新文件名；line-rift-ink-v1 / line-rift-reference-v1 不动。
- line-rift-ink-v1 -> line-rift-ink-v2：
  取 v1 墨芯每一列的上下边界，沿横向大窗口平滑，去掉闪电式尖刺，只保留整体的起伏；
  再套一条笔锋包络：左端（剑出发处）起笔重、略圆，向右逐渐变细，右端收尖；
  边缘加 ±3px 的低频毛边（笔毛），尾段约 35% 起加横向飞白断丝，越往尾越多；尾端外散两三点墨滴。
  墨芯浓墨 22,33,41，内部带少量中墨横纹（浓淡）；外面一圈淡白羽化边和更淡的钢蓝外晕（规则第 2 条第 5 款）。
  尺寸 816x344 不变（SwordLineArt 校验尺寸），透明背景。
用法：python3 -B design/xianxia-sword-qi-ink-2026-12/derive_batch3.py （结果确定，可重复运行）
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageFilter
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from derive import HERE, INK, load, mean_sat, save  # noqa: E402
REPORT = os.path.join(HERE, 'derive-report-batch3.json')
MID_INK = np.array((58, 78, 94), float)
FEATHER = (214, 226, 236)
STEEL = (145, 192, 232)
def smooth1d(v, win):
    k = np.hanning(win)
    k /= k.sum()
    pad = win // 2
    return np.convolve(np.pad(v, pad, mode='edge'), k, mode='valid')[:len(v)]
def rift():
    src = load('line-rift-ink-v1')
    a = np.asarray(src).astype(float)
    W, H = src.size
    core = (a[..., 3] > 200) & (a[..., :3].max(-1) < 80)
    cols = np.nonzero(core.any(0))[0]
    x0, x1 = int(cols.min()), int(cols.max())
    top = np.full(W, np.nan)
    bot = np.full(W, np.nan)
    for x in range(x0, x1 + 1):
        ys = np.nonzero(core[:, x])[0]
        if len(ys):
            top[x], bot[x] = ys.min(), ys.max()
    xs = np.arange(W)
    ok = ~np.isnan(top)
    # 笔锋终点取主体（从左端起墨芯断口不超过 8px 的一段）的右端，v1 尾后的散点不算主体。
    x1 = x0
    for x in range(x0, W):
        if ok[x]:
            x1 = x
        elif x - x1 > 8:
            break
    top = np.interp(xs, xs[ok], top[ok])
    bot = np.interp(xs, xs[ok], bot[ok])
    # 中线平滑去尖刺，半厚取中位附近的稳健值并大窗口平滑，只留缓慢起伏。
    mid = smooth1d((top + bot) / 2, 161)
    half = smooth1d(np.minimum((bot - top) / 2, 46), 121)
    rng = np.random.default_rng(20261204)
    t = np.clip((xs - x0) / (x1 - x0), 0, 1)
    # 起笔重：前 5% 圆起；中段略收；尾段收尖。
    start = np.clip(t / .05, 0, 1) ** .45
    body = (1 - t) ** .32 * (1 + .30 * np.exp(-((t - .12) / .12) ** 2))
    env = start * body
    hw = half * env * 1.2
    # 笔毛：上下边各自 ±3px 的低频抖动。
    j_top = smooth1d(rng.normal(0, 1, W), 25) * 9
    j_bot = smooth1d(rng.normal(0, 1, W), 25) * 9
    yy = np.arange(H)[:, None]
    up = mid - hw + np.clip(j_top, -3, 3)
    dn = mid + hw + np.clip(j_bot, -3, 3)
    inside = (yy >= up[None]) & (yy <= dn[None]) & (hw[None] > .6)
    # 1px 抗锯齿边。
    edge = np.clip(np.minimum(yy - up[None] + 1, dn[None] - yy + 1), 0, 1) * (hw[None] > .6)
    alpha = edge.astype(float)
    # 飞白：按相对高度分成横向细丝，每丝一个沿 x 缓变的噪声；尾段阈值逐渐放宽。
    v = (yy - mid[None]) / np.maximum(hw[None], 1)
    lanes = 22
    lane = np.clip(((v + 1) / 2 * lanes).astype(int), 0, lanes - 1)
    streak = np.stack([smooth1d(rng.random(W), 41) for _ in range(lanes)])
    streak = (streak - streak.min()) / (streak.max() - streak.min())
    s = np.take_along_axis(streak, lane, axis=0)
    dry = np.clip((t[None] - .35) / .65, 0, 1) ** 1.1
    gap = s < dry * .62
    alpha = np.where(gap, 0, alpha)
    # 墨滴：笔锋尖端外 3 点。
    tip = x1
    for cx, cy, r in ((tip + 10, mid[tip] - 3, 3.6), (tip + 22, mid[tip] + 4, 2.4), (tip + 32, mid[tip] - 1, 1.6)):
        d = np.hypot(np.arange(W)[None] - cx, yy - cy)
        alpha = np.maximum(alpha, np.clip(r - d + .5, 0, 1))
    # 墨色浓淡：横纹混少量中墨，越往尾越淡。
    tone = np.take_along_axis(np.stack([smooth1d(rng.random(W), 61) for _ in range(lanes)]), lane, axis=0)
    mix = np.clip((tone - .55) * 1.6, 0, .5) + .25 * t[None]
    rgb = np.array(INK, float)[None, None] * (1 - mix[..., None]) + MID_INK[None, None] * mix[..., None]
    ink = np.dstack([rgb, alpha * 255]).round().clip(0, 255).astype(np.uint8)
    ink_im = Image.fromarray(ink, 'RGBA')
    A = Image.fromarray((alpha * 255).astype(np.uint8), 'L')
    feather_a = A.filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.GaussianBlur(3)).point(lambda q: round(q * .95))
    haze_a = A.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(14)).point(lambda q: round(q * .38))
    out = Image.new('RGBA', (W, H), STEEL + (0,))
    out.putalpha(haze_a)
    feather = Image.new('RGBA', (W, H), FEATHER + (0,))
    feather.putalpha(feather_a)
    out = Image.alpha_composite(out, feather)
    out = Image.alpha_composite(out, ink_im)
    save(out, 'line-rift-ink-v2', 'line-rift-ink-v1')
    # 黑白灰占比（alpha 加权，饱和度 <= .25 或明度 <= .4）
    o = np.asarray(out).astype(float) / 255
    mx, mn = o[..., :3].max(-1), o[..., :3].min(-1)
    sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-9), 0)
    w = o[..., 3]
    neutral = float((w * ((sat <= .25) | (mx <= .4))).sum() / w.sum())
    return {'line-rift-ink-v2': {'source': 'line-rift-ink-v1', 'size': [W, H], 'stroke': [x0, tip],
                                 'midSmooth': 161, 'halfSmooth': 121, 'halfCap': 46, 'dryFrom': .35,
                                 'feather': list(FEATHER), 'haze': list(STEEL), 'neutralShare': round(neutral, 3),
                                 'satBefore': mean_sat(src), 'satAfter': mean_sat(out)}}, (src, out)
def preview(pairs, path):
    rows = []
    for a, b in pairs:
        for im in (a, b):
            bg = Image.new('RGBA', im.size, (28, 44, 44, 255))
            bg.alpha_composite(im)
            rows.append(bg)
            rows.append(bg.resize((im.width, im.height // 3), Image.LANCZOS))
    sheet = Image.new('RGB', (rows[0].width, sum(r.height + 6 for r in rows)), (0, 0, 0))
    y = 0
    for r in rows:
        sheet.paste(r.convert('RGB'), (0, y))
        y += r.height + 6
    sheet.save(path, optimize=True)
def main():
    report, pair = rift()
    preview([pair], os.path.join(HERE, 'preview-batch3.png'))
    with open(REPORT, 'w') as f:
        json.dump(report, f, ensure_ascii=False, indent=2)
        f.write('\n')
    print(json.dumps(report, ensure_ascii=False))
if __name__ == '__main__':
    main()
