# 惊鸿剑剑体 v2：复用已验收的守山剑手持图（tower-held-weapons-v2/eq_sword_shoushan.png），
# 裁到可见主体并留 6px 透明边，剑尖朝右（+X）。原图与 v1（断流剑）保留，无生成费用。
from PIL import Image
import hashlib, json
ROOT = '/Users/zhangnu/WeChatProjects/rainy-mushroom/'
SRC = ROOT + 'cocos-pilot/assets/resources/tower-held-weapons-v2/eq_sword_shoushan.png'
OUT = ROOT + 'cocos-pilot/assets/resources/tower-skill-fx/jinghong-sword-v2.png'
src = Image.open(SRC).convert('RGBA')
l, t, r, b = src.getbbox()
pad = 6
crop = src.crop((l - pad, t - pad, r + pad, b + pad))
crop.save(OUT)
with open(ROOT + 'design/xianxia-skill-polish-2026-11-30/jinghong-sword-v2.json', 'w') as f:
    json.dump({'source': SRC.replace(ROOT, ''), 'crop': [l - pad, t - pad, r + pad, b + pad],
               'runtime': OUT.replace(ROOT, ''), 'runtimeSize': list(crop.size), 'paidGeneration': False,
               'runtimeSha256': hashlib.sha256(open(OUT, 'rb').read()).hexdigest()}, f, ensure_ascii=False, indent=2)
print(crop.size)
