"""第三批（点睛与收尾）修改前后对比拼图。复制自 ../skill-vfx-batch2/compare.py，只换了 tag、时刻和近景裁切。
side-by-side-<tag>-<suffix>.png：上排 before、下排 after，每格缩到 320 宽，左两格为参考（流云斩 0.45s、双月斩 0.45s）。
closeup-<suffix>.png：每个改动技能一行，前/后各两格，裁画面中上部（1280×720 下 x 400–1040、y 0–360，844×390 按比例），放大到 640 宽。
用法：python3 -B compare.py --before before --after after --out compare --suffix 1280x720
"""
import argparse, os
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__))
REFS = [('sj_arc', .45), ('sj_cross', .45)]
TIMES = {'evo_tiandi': [.45, .55, .70, .90], 'sj_line': [.45, .90, 1.50, 1.90], 'sj_shadow': [.90, 1.10, 1.50, 1.90],
         'sj_gate': [.35, .45, .55, .70], 'basic': [.25, .35, .45, .55], 'sj_mark': [.25, .45, .90, 1.50]}
CLOSE = {'evo_tiandi': [.55, .70], 'sj_line': [.90, 1.50], 'sj_shadow': [1.10, 1.50], 'sj_gate': [.45, .55], 'basic': [.25, .35], 'sj_mark': [.25, .90]}
CELL_W = 320


def label(im, text):
    dr = ImageDraw.Draw(im)
    dr.rectangle((0, 0, 8 + 6 * len(text), 14), fill=(0, 0, 0))
    dr.text((4, 2), text, fill=(255, 255, 255))
    return im


def frame(d, tag, t):
    return Image.open(os.path.join(d, 'frames', f'{tag}-{t:.2f}.png')).convert('RGB')


def cell(d, tag, t):
    im = frame(d, tag, t)
    im = im.resize((CELL_W, round(im.height * CELL_W / im.width)), Image.LANCZOS)
    return label(im, f'{os.path.basename(d.rstrip("/"))} {tag} {t:.2f}s')


def crop(d, tag, t):
    im = frame(d, tag, t)
    k = im.width / 1280
    c = im.crop(tuple(round(v * k) for v in (400, 0, 1040, 360)))
    return label(c.resize((640, 360), Image.LANCZOS), f'{os.path.basename(d.rstrip("/"))} {tag} {t:.2f}s')


def grid(rows, w, h):
    sheet = Image.new('RGB', (w * len(rows[0]) + 4 * (len(rows[0]) - 1), h * len(rows) + 4 * (len(rows) - 1)), (40, 40, 40))
    for y, r in enumerate(rows):
        for x, im in enumerate(r):
            sheet.paste(im, (x * (w + 4), y * (h + 4)))
    return sheet


def main():
    ap = argparse.ArgumentParser()
    for k in ('--before', '--after', '--out'):
        ap.add_argument(k, required=True)
    ap.add_argument('--suffix', default='')
    a = ap.parse_args()
    res = lambda p: p if os.path.isabs(p) else os.path.join(HERE, p)
    before, after, out = res(a.before), res(a.after), res(a.out)
    os.makedirs(out, exist_ok=True)
    for tag, times in TIMES.items():
        rows = [[cell(d, r, t) for r, t in REFS] + [cell(d, tag, t) for t in times] for d in (before, after)]
        name = f'side-by-side-{tag}-{a.suffix}.png'
        grid(rows, CELL_W, rows[0][0].height).save(os.path.join(out, name), optimize=True)
        print(name)
    rows = [[crop(before, tag, t) for t in ts] + [crop(after, tag, t) for t in ts] for tag, ts in CLOSE.items()]
    grid(rows, 640, 360).save(os.path.join(out, f'closeup-{a.suffix}.png'), optimize=True)


if __name__ == '__main__':
    main()
