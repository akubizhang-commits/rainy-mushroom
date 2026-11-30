# 2026-11-29 色调对照：九天雷火阵印与两仪、三才、四象等已验收剑阵素材，在演武场地面色上并排，统计不透明像素的饱和度与亮度。
from PIL import Image
import numpy as np, json
R='/Users/zhangnu/WeChatProjects/rainy-mushroom/'
FX=R+'cocos-pilot/assets/resources/tower-skill-fx/'
D=R+'design/xianxia-leihuo-2026-11-14/'
names={'九天雷火':'leihuo-plate-v1.png','两仪':'liangyi-monochrome-v1.png','三才':'sancai-triad-v2.png','四象印':'sixiang-spirit-seals-v1.png','四象剑':'sixiang-swords-cool-v1.png'}
ground=(25,45,42)
out={};tiles=[]
for k,n in names.items():
    im=Image.open(FX+n).convert('RGBA');a=np.asarray(im).astype(float);al=a[...,3]/255
    hsv=np.asarray(im.convert('RGB').convert('HSV')).astype(float)
    w=al>.25
    out[k]={'size':im.size,'sat':round(float((hsv[...,1][w]).mean()/2.55),1),'val':round(float((hsv[...,2][w]).mean()/2.55),1),'cover':round(float(w.mean()),2)}
    bg=Image.new('RGBA',im.size,ground+(255,));bg.alpha_composite(im);tiles.append(bg.convert('RGB').resize((360,360)))
c=Image.new('RGB',(360*len(tiles),360))
for i,t in enumerate(tiles):c.paste(t,(360*i,0))
c.save(D+'tone-compare.png');print(json.dumps(out,ensure_ascii=False))
