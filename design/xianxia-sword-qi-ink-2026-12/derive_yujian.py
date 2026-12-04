"""剑修技能水墨统一 第一批：御剑尾流（2026-12）运行素材本地派生，0 CU。
原图只读，新图用新文件名；derive.py、derive_batch2.py 的产物不受影响。
黑白混色尾流：白芯在前（剑尖一侧），往尾端逐渐混入中墨，尾端用顺着笔势的干笔噪声断续（飞白），下面垫一层淡墨。
- 御剑飞行 flight-stream-v3 -> flight-stream-ink-v1：4096x1152，8x4 共 32 格 512x288，布局不变；
  grade(208, sat x0.12)，每格按横向位置（左尾右尖）混墨、加飞白，垫淡墨。
- 万剑归宗剑芒 convergence-ice-aura-sharp-v2 -> convergence-ink-aura-v1：1024x384；
  grade(208, sat x0.15, val x0.95)，同样左尾右尖混墨、加飞白，垫淡墨。
- 万剑归宗收束剑 convergence-gold-sword-v2 -> convergence-steel-sword-v1：1280x224；
  grade(208, sat x0.25)，金黄去掉，剩钢灰金属本色，纹样不变。
用法：python3 -B design/xianxia-sword-qi-ink-2026-12/derive_yujian.py （结果确定，可重复运行）
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageChops, ImageFilter
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from derive import HERE, INK, grade, load, mean_sat, preview, save  # noqa: E402
REPORT = os.path.join(HERE, 'derive-report-yujian.json')
MID_INK = (58, 78, 94)


def grey_share(im):
    """alpha 加权的黑白灰占比（HSV 饱和度 <= 0.25 视为黑白灰）。"""
    a = np.asarray(im.getchannel('A')).astype(float) / 255
    s = np.asarray(im.convert('RGB').convert('HSV')).astype(float)[..., 1] / 255
    return round(float((a * (s <= .25)).sum() / max(a.sum(), 1e-9)), 3)


def dry_brush(h, w, seed):
    """顺着横向笔势的干笔噪声，0..1。"""
    rng = np.random.default_rng(seed)
    n = rng.random((h, w))
    im = Image.fromarray((n * 255).astype(np.uint8))
    # 横向拉长：先缩到 1/24 宽再放大，形成横向的丝缕
    im = im.resize((max(1, w // 24), h), Image.BILINEAR).resize((w, h), Image.BICUBIC)
    im = im.filter(ImageFilter.GaussianBlur(.8))
    v = np.asarray(im).astype(float) / 255
    v = (v - v.min()) / max(v.max() - v.min(), 1e-9)
    return v


def ink_tail(im, cell_w, cell_h, seed, ink_start=.55, ink_max=.75, dry_start=.45, dry_max=.85):
    """每格左尾右尖：u<ink_start 时 RGB 混向中墨，u<dry_start 时 alpha 乘干笔噪声。"""
    a = np.asarray(im).astype(float)
    H, W = a.shape[:2]
    u = (np.arange(W) % cell_w) / cell_w
    mix = (np.clip((ink_start - u) / ink_start, 0, 1) ** 1.2 * ink_max)[None, :, None]
    a[..., :3] = a[..., :3] * (1 - mix) + np.array(MID_INK)[None, None, :] * mix
    noise = np.tile(dry_brush(cell_h, cell_w, seed), (H // cell_h, W // cell_w))
    k = np.clip((dry_start - u) / dry_start, 0, 1)[None, :] * dry_max
    gate = np.clip((noise - .35) / .3, 0, 1)
    a[..., 3] = a[..., 3] * (1 - k * (1 - gate))
    return Image.fromarray(a.round().clip(0, 255).astype(np.uint8), 'RGBA')


def ink_under(src, out, dilate, blur, alpha):
    a = src.getchannel('A').filter(ImageFilter.MaxFilter(dilate * 2 + 1)).filter(ImageFilter.GaussianBlur(blur))
    a = a.point(lambda x: round(x * alpha))
    shadow = Image.new('RGBA', src.size, INK + (0,))
    shadow.putalpha(a)
    return Image.alpha_composite(shadow, out)


def flight():
    src = load('flight-stream-v3')
    out = ink_tail(grade(src, 208, .12), 512, 288, 1201)
    out = ink_under(src, out, 4, 6, .35)
    save(out, 'flight-stream-ink-v1', 'flight-stream-v3')
    return {'flight-stream-ink-v1': {'source': 'flight-stream-v3', 'grade': [208, .12, 1.0],
                                     'inkTail': {'cell': [512, 288], 'inkStart': .55, 'inkMax': .75, 'rgb': MID_INK,
                                                 'dryStart': .45, 'dryMax': .85, 'seed': 1201},
                                     'inkShadow': {'dilate': 4, 'blur': 6, 'rgb': INK, 'alpha': .35},
                                     'satBefore': mean_sat(src), 'satAfter': mean_sat(out),
                                     'greyBefore': grey_share(src), 'greyAfter': grey_share(out)}}, (src.crop((0, 0, 1024, 288)), out.crop((0, 0, 1024, 288)))


def aura():
    src = load('convergence-ice-aura-sharp-v2')
    out = ink_tail(grade(src, 208, .15, .95), 1024, 384, 1202, ink_start=.6, ink_max=.7)
    out = ink_under(src, out, 4, 6, .30)
    save(out, 'convergence-ink-aura-v1', 'convergence-ice-aura-sharp-v2')
    return {'convergence-ink-aura-v1': {'source': 'convergence-ice-aura-sharp-v2', 'grade': [208, .15, .95],
                                        'inkTail': {'cell': [1024, 384], 'inkStart': .6, 'inkMax': .7, 'rgb': MID_INK,
                                                    'dryStart': .45, 'dryMax': .85, 'seed': 1202},
                                        'inkShadow': {'dilate': 4, 'blur': 6, 'rgb': INK, 'alpha': .30},
                                        'satBefore': mean_sat(src), 'satAfter': mean_sat(out),
                                        'greyBefore': grey_share(src), 'greyAfter': grey_share(out)}}, (src, out)


def steel_sword():
    src = load('convergence-gold-sword-v2')
    out = grade(src, 208, .25)
    save(out, 'convergence-steel-sword-v1', 'convergence-gold-sword-v2')
    return {'convergence-steel-sword-v1': {'source': 'convergence-gold-sword-v2', 'grade': [208, .25, 1.0],
                                           'satBefore': mean_sat(src), 'satAfter': mean_sat(out),
                                           'greyBefore': grey_share(src), 'greyAfter': grey_share(out)}}, (src, out)


def main():
    report, pairs = {}, []
    for job in (flight, aura, steel_sword):
        r, pair = job()
        report.update(r)
        pairs.append(pair)
    preview(pairs, os.path.join(HERE, 'preview-yujian.png'), cell=640)
    for k, v in report.items():
        print(k, 'sat', v['satBefore'], '->', v['satAfter'], 'grey', v['greyBefore'], '->', v['greyAfter'])
    open(REPORT, 'w').write(json.dumps(report, ensure_ascii=False, indent=2) + '\n')


if __name__ == '__main__':
    main()
