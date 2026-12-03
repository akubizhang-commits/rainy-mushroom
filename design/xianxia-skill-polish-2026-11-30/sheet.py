# Audit sheets: one row per skill, 8 frames (0.05–2.6 s after the cast), cropped around the player.
from PIL import Image, ImageDraw, ImageFont
import sys, os
D='/Users/zhangnu/WeChatProjects/rainy-mushroom/design/xianxia-skill-polish-2026-11-30/'
src=D+(sys.argv[1] if len(sys.argv)>1 else 'audit')+'/'
T=[.05,.15,.3,.5,.8,1.2,1.8,2.6]
rows=[('sj_yujian','御剑术'),('sj_arc','流云斩'),('sj_moon','玄月斩'),('sj_moon_triple','逐月斩'),('sj_cross','双月斩'),('sj_wanjian','周天剑阵'),('sj_qinglian','九天雷火'),('sj_line','剑破虚空'),
      ('sj_shadow','分光连斩'),('sj_jinghong','惊鸿剑'),('sj_sancai','三才'),('sj_formation','两仪'),('evo_wanjian','万剑归宗'),('evo_tiandi','一剑开天'),('evo_wuwo','无我剑域'),('evo_sixiang','四象')]
font=ImageFont.truetype('/System/Library/Fonts/STHeiti Medium.ttc',20)
W,H=300,220
for part in range(4):
    sel=rows[part*4:part*4+4];c=Image.new('RGB',(W*8,H*4));d=ImageDraw.Draw(c)
    for r,(k,l) in enumerate(sel):
        for i,t in enumerate(T):
            f=src+f'{k}-{t}.png'
            if os.path.exists(f):c.paste(Image.open(f).convert('RGB').crop((340,140,940,580)).resize((W,H)),(i*W,r*H))
        d.text((6,r*H+4),l,font=font,fill='yellow')
    c.save(src+f'sheet-{part}.png')
