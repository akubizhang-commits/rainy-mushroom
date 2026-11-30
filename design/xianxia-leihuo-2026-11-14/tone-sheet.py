from PIL import Image, ImageDraw, ImageFont
import numpy as np
D='/Users/zhangnu/WeChatProjects/rainy-mushroom/design/xianxia-leihuo-2026-11-14/tone-review/'
names=[('sj_formation','两仪'),('sj_sancai','三才'),('evo_sixiang','四象'),('sj_qinglian','九天雷火')]
font=ImageFont.truetype('/System/Library/Fonts/STHeiti Medium.ttc',26)
c=Image.new('RGB',(1120,900));d=ImageDraw.Draw(c)
for i,(n,l) in enumerate(names):
    im=Image.open(D+n+'.png').convert('RGB').crop((380,90,900,540)).resize((560,450))
    a=np.asarray(im.convert('HSV')).astype(float);m=a[...,2]>90
    c.paste(im,((i%2)*560,(i//2)*450));d.text(((i%2)*560+10,(i//2)*450+8),f'{l} 亮区饱和{a[...,1][m].mean()/2.55:.0f} 亮区占比{m.mean()*100:.0f}%',font=font,fill='white')
c.save(D+'tone-sheet.png')
