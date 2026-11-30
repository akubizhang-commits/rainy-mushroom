# 九天雷火剑阵技能图标：用户出图（非付费生成）。整幅保留不旋转，缩到 256px 的 84% 并降饱和；纸底校正到其他技能图标共用的宣纸色。
# 圆形图标遮罩下检查四周火焰不被裁。旧青莲图标保留在 source/previous-qinglian-icon.png。
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import json, hashlib, colorsys
import numpy as np
folder = Path(__file__).resolve().parent
root = folder.parents[2]
src = Image.open(folder/'source'/'icon-user-original.png').convert('RGB')
paper = Image.open(root/'cocos-pilot/assets/resources/tower-skill-icons/sj_shadow.png').convert('RGB').getpixel((2, 2))
own = tuple(int(v) for v in np.asarray(src.crop((8, 8, 60, 60))).reshape(-1, 3).mean(0).round())
gain = [p / o for p, o in zip(paper, own)]
# 原图主体几乎铺满画布，同系列图标四周留白更多：先校正纸色，再把整幅缩到 SCALE 铺在同色宣纸底上；
# 前景饱和度乘 SAT（同 2026-11-07 三才降饱和做法），让平均饱和度接近两仪/惊鸿。
SCALE, SAT = .84, .62
fixed = Image.merge('RGB', [ch.point(lambda v, g=g: min(255, round(v * g))) for ch, g in zip(src.split(), gain)])
hsv = np.asarray(fixed.convert('HSV')).astype(float); hsv[..., 1] *= SAT
fixed = Image.fromarray(hsv.clip(0, 255).astype('uint8'), 'HSV').convert('RGB')
inner = round(256 * SCALE)
icon = Image.new('RGB', (256, 256), tuple(paper))
# 原图纸纹与纯色底不同，边缘 14px 羽化，避免出现方框接缝。
ramp = np.clip(np.minimum(np.arange(inner), np.arange(inner)[::-1]) / 14, 0, 1)
mask = Image.fromarray((np.minimum.outer(ramp, ramp) * 255).astype('uint8'), 'L')
icon.paste(fixed.resize((inner, inner), Image.Resampling.LANCZOS), ((256 - inner) // 2, (256 - inner) // 2), mask)
icon.save(folder/'sj_qinglian.png')
def sat(im):
    a = np.asarray(im.convert('HSV')).astype(float); return round(a[..., 1].mean() / 2.55, 1)
ref = lambda n: Image.open(root/f'cocos-pilot/assets/resources/tower-skill-icons/{n}.png').convert('RGB')
font = ImageFont.truetype('/System/Library/Fonts/STHeiti Medium.ttc', 18)
board = Image.new('RGB', (1000, 340), (34, 43, 46)); draw = ImageDraw.Draw(board)
board.paste(icon, (20, 46)); draw.text((20, 16), '256px 运行图', font=font, fill='white')
row = [(320, 88, icon, '88px'), (440, 64, icon, '64px'), (540, 64, ref('sj_sancai'), '三才'), (640, 64, ref('sj_formation'), '两仪'),
       (740, 64, ref('sj_jinghong'), '惊鸿'), (840, 64, Image.open(folder/'source'/'previous-qinglian-icon.png').convert('RGB'), '旧青莲')]
for x, size, img, label in row:
    small = img.resize((size, size), Image.Resampling.LANCZOS)
    m = Image.new('L', (size, size)); ImageDraw.Draw(m).ellipse((0, 0, size - 1, size - 1), fill=255)
    board.paste(small, (x, 108), m); draw.text((x - 4, 218), label, font=font, fill='white')
    draw.text((x - 4, 244), f'饱和{sat(img)}', font=font, fill='white')
board.save(folder/'review.png')
(folder/'manifest.json').write_text(json.dumps({'source': 'source/icon-user-original.png', 'sourceSize': list(src.size),
  'runtimeSize': [256, 256], 'scale': SCALE, 'saturationGain': SAT, 'paperFrom': list(own), 'paperTo': list(paper), 'paidGeneration': False,
  'saturation': {'leihuo': sat(icon), 'sancai': sat(ref('sj_sancai')), 'formation': sat(ref('sj_formation')), 'jinghong': sat(ref('sj_jinghong'))},
  'originalSha256': hashlib.sha256((folder/'source'/'icon-user-original.png').read_bytes()).hexdigest(),
  'runtimeSha256': hashlib.sha256((folder/'sj_qinglian.png').read_bytes()).hexdigest()}, ensure_ascii=False, indent=2) + '\n')
print(open(folder/'manifest.json').read())
