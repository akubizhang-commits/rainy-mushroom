"""剑破虚空裂隙 撕裂版（2026-12，第三批复审 B3-1，用户选方案 B）。本地派生，0 CU。
原图只读，新图用新文件名；line-rift-reference-v1 / line-rift-ink-v1 / line-rift-ink-v2 不动。
- line-rift-tear-a-v1（方案 A 占位，等用户出图期间使用，保留不删）：
  由 line-rift-reference-v1 的撕口轮廓派生，算法见
  docs/xianxia/reports/skill-vfx-batch3/rift-options/mock_a.py 的 build()：
  闪电长尖刺压到 ±16px、纸白撕边 2–9px 带纤维、虚空三层（中墨边/浓墨/近黑）加墨云浓淡、外圈淡墨洇与极淡灰蓝晕。
- line-rift-ink-v3（用户按方案 B prompt 出图，source/line-rift-ink-v3-source.png，1942x809 纯绿底，0 CU）：
  绿度 k=G-max(R,B)，k<=24 全不透明、k>=150 全透明，其间线性；边缘去绿溢色（G 不超过 max(R,B)+4）。
  裁到主体外框（两端尖头外留 6px），预乘 alpha 后 LANCZOS 缩放：横向填满 816 两侧各留 8px，
  纵向缩到画布 58%（和 v1/参考图的开口占比一致，游戏里整张再拉伸到 154px 高）。
  撕边纸色由暖米白（均值约 217,210,205）向规则的偏冷纸白 236,238,232 拉近：按明度加权的逐通道增益，
  只动亮部，墨色虚空不动。
尺寸 816x344（SwordLineArt 校验尺寸），透明背景。
用法：python3 -B design/xianxia-sword-qi-ink-2026-12/derive_rift_tear.py （结果确定，可重复运行）
"""
import json, os, sys
import numpy as np
from PIL import Image
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(ROOT, 'docs', 'xianxia', 'reports', 'skill-vfx-batch3', 'rift-options'))
from derive import load, mean_sat, save  # noqa: E402
import mock_a  # noqa: E402
REPORT = os.path.join(HERE, 'derive-report-rift-tear.json')
def tear_a():
    out = mock_a.build()
    assert out.size == (816, 344)
    save(out, 'line-rift-tear-a-v1', 'line-rift-ink-v2')
    return {'line-rift-tear-a-v1': {'source': 'line-rift-reference-v1', 'size': list(out.size),
                                    'satBefore': mean_sat(load('line-rift-reference-v1')), 'satAfter': mean_sat(out)}}
SOURCE = os.path.join(HERE, 'source', 'line-rift-ink-v3-source.png')
PAPER = np.array((236, 238, 232), float)
def ink_v3():
    src = np.asarray(Image.open(SOURCE).convert('RGB')).astype(float)
    r, g, b = src[..., 0], src[..., 1], src[..., 2]
    k = g - np.maximum(r, b)
    alpha = np.clip((150 - k) / (150 - 24), 0, 1)
    rgb = src.copy()
    rgb[..., 1] = np.minimum(g, np.maximum(r, b) + 4)
    # 纸色：亮部向偏冷纸白拉近。
    lum = rgb.mean(-1)
    paper = alpha > .9
    paper &= lum > 150
    mean_paper = rgb[paper].mean(0)
    gain = PAPER / mean_paper
    w = np.clip((lum - 110) / 90, 0, 1)[..., None]
    rgb = np.clip(rgb * (1 + (gain[None, None] - 1) * w), 0, 255)
    ys, xs = np.nonzero(alpha > .05)
    pad = 6
    x0, x1 = max(0, xs.min() - pad), min(src.shape[1], xs.max() + 1 + pad)
    y0, y1 = max(0, ys.min() - pad), min(src.shape[0], ys.max() + 1 + pad)
    pre = np.dstack([rgb * alpha[..., None], alpha * 255])[y0:y1, x0:x1]
    W, H, side = 816, 344, 8
    tw, th = W - side * 2, round(H * .58)
    chans = [np.asarray(Image.fromarray(pre[..., c].astype(np.float32), 'F').resize((tw, th), Image.LANCZOS)) for c in range(4)]
    a = np.clip(chans[3], 0, 255)
    col = np.stack(chans[:3], -1) / np.maximum(a[..., None] / 255, 1e-6)
    out = np.zeros((H, W, 4), float)
    oy = (H - th) // 2
    out[oy:oy + th, side:side + tw, :3] = np.clip(col, 0, 255)
    out[oy:oy + th, side:side + tw, 3] = a
    out[out[..., 3] < 1, :3] = 0
    im = Image.fromarray(out.round().clip(0, 255).astype(np.uint8), 'RGBA')
    save(im, 'line-rift-ink-v3', 'line-rift-ink-v2')
    o = out / 255
    mx, mn = o[..., :3].max(-1), o[..., :3].min(-1)
    sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-9), 0)
    wt = o[..., 3]
    neutral = float((wt * ((sat <= .25) | (mx <= .4))).sum() / wt.sum())
    green = float((wt * ((o[..., 1] - np.maximum(o[..., 0], o[..., 2])) > .06)).sum() / wt.sum())
    return {'line-rift-ink-v3': {'source': 'source/line-rift-ink-v3-source.png', 'sourceSize': [src.shape[1], src.shape[0]],
                                 'crop': [int(x0), int(y0), int(x1), int(y1)], 'size': [W, H], 'subject': [tw, th],
                                 'key': [24, 150], 'paperMeanBefore': [round(v, 1) for v in mean_paper],
                                 'paperTarget': list(PAPER), 'neutralShare': round(neutral, 3), 'greenTintShare': round(green, 4),
                                 'satAfter': mean_sat(im)}}
def main():
    report = tear_a()
    report.update(ink_v3())
    with open(REPORT, 'w') as f:
        json.dump(report, f, ensure_ascii=False, indent=2)
        f.write('\n')
    print(json.dumps(report, ensure_ascii=False))
if __name__ == '__main__':
    main()
