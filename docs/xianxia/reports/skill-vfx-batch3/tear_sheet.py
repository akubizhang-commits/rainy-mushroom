"""剑破虚空撕裂过程的连续帧拼图（只有修改后构建；修改前对比见 compare/side-by-side-sj_line-*.png）。
用法：python3 -B docs/xianxia/reports/skill-vfx-batch3/tear_sheet.py"""
import os
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
for d, box in (('tear-seq-after', (380, 0, 1000, 420)), ('tear-seq-after-844x390', (250, 0, 660, 260))):
    fr = sorted(os.listdir(os.path.join(HERE, d, 'frames')))
    tiles = [Image.open(os.path.join(HERE, d, 'frames', f)).convert('RGB').crop(box) for f in fr]
    w, h = tiles[0].size
    sheet = Image.new('RGB', (w * 4 + 12, h * 3 + 8))
    for i, t in enumerate(tiles):
        sheet.paste(t, ((i % 4) * (w + 4), (i // 4) * (h + 4)))
    sheet.save(os.path.join(HERE, 'compare', f'tear-sequence-{d.replace("tear-seq-after", "1280x720").replace("1280x720-", "")}.png'))
