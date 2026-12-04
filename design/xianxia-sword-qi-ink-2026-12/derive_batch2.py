"""剑气流水墨统一第二批（2026-12）：剑破虚空、一剑开天运行素材本地派生，0 CU。
原图只读，新图用新文件名；第一批 derive.py 的产物不受影响。
- 剑破虚空剑体 line-sunlight-sword-blue-v3 -> line-sunlight-sword-ink-v1：grade(208, sat x0.40)，电青光晕降为钢蓝。
- 剑破虚空裂隙 line-rift-reference-v1 -> line-rift-ink-v1：黑芯改墨色 22,33,41（保留为墨痕）；
  电蓝边 grade(208, sat x0.30) 成灰白/钢蓝，并在预乘空间高斯模糊 3px 羽化、外晕 alpha x0.75。
- 一剑开天剑光序列 sword-tiandi-v1 -> sword-tiandi-ink-v1：grade(208, sat x0.35)，16 格布局不变。
- 一剑开天余光 convergence-ice-aura-v1 -> tiandi-ink-aura-v1：grade(208, sat x0.30, val x0.97)，
  底部垫一层淡墨（alpha 膨胀 4px、模糊 6px、下移 10px，墨影色 22,33,41，alpha x0.30）。
  原图仅一剑开天使用；万剑归宗用的是 convergence-ice-aura-sharp-v2，不受影响。
- 巨剑本体 tiandi-solid-sword-v2 不改（已是灰白，且万剑归宗共用）。
用法：python3 design/xianxia-sword-qi-ink-2026-12/derive_batch2.py （结果确定，可重复运行）
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageChops, ImageFilter
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from derive import FX, HERE, INK, grade, load, mean_sat, preview, save  # noqa: E402
REPORT = os.path.join(HERE, 'derive-report-batch2.json')
def sword():
    src = load('line-sunlight-sword-blue-v3')
    out = grade(src, 208, .40)
    save(out, 'line-sunlight-sword-ink-v1', 'line-sunlight-sword-blue-v3')
    return {'line-sunlight-sword-ink-v1': {'source': 'line-sunlight-sword-blue-v3', 'grade': [208, .40, 1.0],
                                           'satBefore': mean_sat(src), 'satAfter': mean_sat(out)}}, (src, out)
def rift():
    src = load('line-rift-reference-v1')
    a = np.asarray(src).astype(float)
    v = a[..., :3].max(-1)
    # 黑芯权重：越暗越接近墨色
    core = np.clip((90 - v) / 60, 0, 1) * (a[..., 3] / 255)
    edge = grade(src, 208, .30)
    e = np.asarray(edge).astype(float)
    # 边缘层：去掉黑芯部分，外晕 alpha x0.75，预乘后模糊羽化
    ea = e[..., 3] * (1 - core) * .75
    pre = np.dstack([e[..., :3] * ea[..., None] / 255, ea])
    blurred = [np.asarray(Image.fromarray(pre[..., i].round().clip(0, 255).astype(np.uint8)).filter(
        ImageFilter.GaussianBlur(3))).astype(float) for i in range(4)]
    ba = blurred[3]
    brgb = np.dstack(blurred[:3]) * 255 / np.maximum(ba, 1)[..., None]
    edge_layer = Image.fromarray(np.dstack([brgb.clip(0, 255), ba]).round().astype(np.uint8), 'RGBA')
    # 墨芯层：原 alpha 中黑芯部分，填墨色，边缘轻微柔化
    ca = Image.fromarray((core * 255).round().astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))
    core_layer = Image.new('RGBA', src.size, INK + (0,))
    core_layer.putalpha(ca)
    out = Image.alpha_composite(edge_layer, core_layer)
    save(out, 'line-rift-ink-v1', 'line-rift-reference-v1')
    return {'line-rift-ink-v1': {'source': 'line-rift-reference-v1', 'core': {'rgb': INK, 'darkThreshold': [30, 90]},
                                 'edge': {'grade': [208, .30, 1.0], 'alpha': .75, 'featherBlur': 3},
                                 'satBefore': mean_sat(src), 'satAfter': mean_sat(out)}}, (src, out)
def tiandi_sequence():
    src = load('sword-tiandi-v1')
    out = grade(src, 208, .35)
    save(out, 'sword-tiandi-ink-v1', 'sword-tiandi-v1')
    return {'sword-tiandi-ink-v1': {'source': 'sword-tiandi-v1', 'grade': [208, .35, 1.0],
                                    'satBefore': mean_sat(src), 'satAfter': mean_sat(out)}}, (src, out)
def aura():
    src = load('convergence-ice-aura-v1')
    graded = grade(src, 208, .30, .97)
    a = src.getchannel('A').filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(6))
    a = ImageChops.offset(a, 0, 10).point(lambda x: round(x * .30))
    shadow = Image.new('RGBA', src.size, INK + (0,))
    shadow.putalpha(a)
    out = Image.alpha_composite(shadow, graded)
    save(out, 'tiandi-ink-aura-v1', 'convergence-ice-aura-v1')
    return {'tiandi-ink-aura-v1': {'source': 'convergence-ice-aura-v1', 'grade': [208, .30, .97],
                                   'inkShadow': {'dilate': 4, 'blur': 6, 'offset': [0, 10], 'rgb': INK, 'alpha': .30},
                                   'satBefore': mean_sat(src), 'satAfter': mean_sat(out)}}, (src, out)
def main():
    report, pairs = {}, []
    for job in (sword, rift, tiandi_sequence, aura):
        r, pair = job()
        report.update(r)
        pairs.append(pair)
    preview(pairs, os.path.join(HERE, 'preview-batch2.png'), cell=640)
    for k, v in report.items():
        print(k, 'sat', v['satBefore'], '->', v['satAfter'])
    open(REPORT, 'w').write(json.dumps(report, ensure_ascii=False, indent=2) + '\n')
if __name__ == '__main__':
    main()
