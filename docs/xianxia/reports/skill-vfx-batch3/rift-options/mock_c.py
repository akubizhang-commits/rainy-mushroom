"""方案 C 分镜示意：6 帧时间线（用方案 A 的纹理示意构图，C 的实际画面由视频逐帧提供）。"""
import os
from PIL import Image, ImageDraw
import mock_a as A
HERE = os.path.dirname(os.path.abspath(__file__))
tex = Image.open(os.path.join(HERE, 'option-a-candidate.png'))
sm = lambda v: max(0., min(1., v)) ** 2 * (3 - 2 * max(0., min(1., v)))
full = 154
frames = [
    ('0.50 s 剑过处留纸白细缝', lambda t: 4),
    ('0.56 s 撕口从起点裂开', lambda t: 4 + (full - 4) * sm((.25 - t) / .2)),
    ('0.64 s 撕口推进过半，纸边翻卷', lambda t: 4 + (full - 4) * sm((.6 - t) / .25)),
    ('0.80 s 全开，虚空内墨云流动', lambda t: full),
    ('1.40 s 合拢，纸边回贴', lambda t: 4 + (full - 4) * .45),
    ('1.80 s 余一道淡墨痕后消失', lambda t: 3),
]
tiles = []
for name, prof in frames:
    im = A.stage(tex, 980, prof, (1280, 720), 1.0).crop((0, 230, 1280, 490)).convert('RGB')
    ImageDraw.Draw(im).text((12, 8), name, font=A.FONT, fill=(230, 230, 220))
    tiles.append(im)
sheet = Image.new('RGB', (1280 * 2 + 6, 260 * 3 + 6 * 2 + 44), (0, 0, 0))
ImageDraw.Draw(sheet).text((12, 8), '方案B/C 时间线示意（1280x720 原大；B=静态新图+同样的程序推进，C=视频逐帧，纸边翻卷与墨云流动是逐帧画出的）', font=A.FONT, fill=(255, 255, 255))
for i, t in enumerate(tiles):
    sheet.paste(t, ((i % 2) * 1286, 44 + (i // 2) * 266))
sheet.save(os.path.join(HERE, 'option-bc-timeline.png'))
