import json,os,sys
from PIL import Image,ImageDraw,ImageFont
D='/Users/zhangnu/WeChatProjects/rainy-mushroom/.worktrees/motion-audit-polish/docs/xianxia/reports/motion-audit-2026-12-09'
d=json.load(open(f'{D}/samples.json'))
font=ImageFont.truetype('/Library/Fonts/Arial Unicode.ttf',15)
os.makedirs(f'{D}/sheets',exist_ok=True)
T=170
for k,v in d.items():
    shots=[s for s in v['shots'] if not s.get('full') and os.path.exists(f"{D}/raw/{s['file']}")]
    if not shots: continue
    W=T*len(shots); im=Image.new('RGB',(W,T+40),(250,250,245)); dr=ImageDraw.Draw(im)
    for i,s in enumerate(shots):
        t=Image.open(f"{D}/raw/{s['file']}").convert('RGB'); t.thumbnail((T,T)); im.paste(t,(i*T+(T-t.width)//2,0))
        lab=s['newCat'].replace('|R','*').split('|'); mode=lab[0].replace('skill:','').replace('atk:','');
        dr.text((i*T+3,T+1),mode[:22],fill=(0,0,0),font=font); dr.text((i*T+3,T+19),'→'+lab[1][:18],fill=(170,30,30) if 'portrait' in lab[1] else (20,90,40),font=font)
    im.save(f"{D}/sheets/{k.replace('@','_')}.jpg",quality=85)
print('ok')
