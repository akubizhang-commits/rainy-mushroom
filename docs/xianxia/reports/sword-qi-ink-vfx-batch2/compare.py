"""剑气流水墨统一第二批（剑破虚空、一剑开天）：修改前后对比拼图。
每个技能一张：上排 before、下排 after；每排左两格为参考（流云斩 0.60s、双月斩 0.40s，取自同一目录），
右四格为该技能关键帧（剑破虚空 .40 .60 1.00 1.40 s；一剑开天 .15 .40 .50 .60 s）。每格缩到 320 宽，左上角写 tag 和时刻。
用法：python3 compare.py --before before --after after --out compare --suffix 1280x720
"""
import argparse, os
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
TAGS = ['sj_line', 'evo_tiandi']
REFS = [('sj_arc', .60), ('sj_cross', .40)]
TIMES = {'sj_line': [.40, .60, 1.00, 1.40], 'evo_tiandi': [.15, .40, .50, .60]}
CELL_W = 320


def cell(d, tag, t):
    im = Image.open(os.path.join(d, 'frames', f'{tag}-{t:.2f}.png')).convert('RGB')
    im = im.resize((CELL_W, round(im.height * CELL_W / im.width)), Image.LANCZOS)
    dr = ImageDraw.Draw(im)
    label = f'{os.path.basename(d.rstrip("/"))} {tag} {t:.2f}s'
    dr.rectangle((0, 0, 8 + 6 * len(label), 14), fill=(0, 0, 0))
    dr.text((4, 2), label, fill=(255, 255, 255))
    return im


def row(d, tag):
    return [cell(d, r, t) for r, t in REFS] + [cell(d, tag, t) for t in TIMES[tag]]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--before', required=True)
    ap.add_argument('--after', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--suffix', default='')
    ap.add_argument('--tags', default=','.join(TAGS))
    a = ap.parse_args()
    res = lambda p: p if os.path.isabs(p) else os.path.join(HERE, p)
    before, after, out = res(a.before), res(a.after), res(a.out)
    os.makedirs(out, exist_ok=True)
    for tag in a.tags.split(','):
        if not os.path.exists(os.path.join(after, 'frames', f'{tag}-{TIMES[tag][0]:.2f}.png')):
            continue
        rows = [row(before, tag), row(after, tag)]
        h = rows[0][0].height
        sheet = Image.new('RGB', (CELL_W * len(rows[0]) + 4 * (len(rows[0]) - 1), h * 2 + 4), (40, 40, 40))
        for y, r in enumerate(rows):
            for x, im in enumerate(r):
                sheet.paste(im, (x * (CELL_W + 4), y * (h + 4)))
        name = f'side-by-side-{tag}' + (f'-{a.suffix}' if a.suffix else '') + '.png'
        sheet.save(os.path.join(out, name), optimize=True)
        print(name, sheet.size)


if __name__ == '__main__':
    main()
