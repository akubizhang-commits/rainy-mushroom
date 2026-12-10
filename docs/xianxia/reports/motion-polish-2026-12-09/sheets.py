# Contact sheets for the 2026-12-09 motion polish verification (reads raw/ and player/).
import os,re,glob
from PIL import Image,ImageDraw,ImageFont
D=os.path.dirname(os.path.abspath(__file__));font=ImageFont.truetype('/Library/Fonts/Arial Unicode.ttf',14)
def sheet(files,out,T=170,cols=10):
    files=[f for f in files if os.path.exists(f)]
    rows=(len(files)+cols-1)//cols;im=Image.new('RGB',(T*cols,(T+20)*rows),(250,250,245));d=ImageDraw.Draw(im)
    for i,f in enumerate(files):
        t=Image.open(f).convert('RGB');t.thumbnail((T,T));x,y=(i%cols)*T,(i//cols)*(T+20)
        im.paste(t,(x+(T-t.width)//2,y));d.text((x+2,y+T+2),os.path.basename(f).replace('-1280x720','').replace('-844x390','')[:26],fill=(0,0,0),font=font)
    im.save(os.path.join(D,out),quality=85)
R=os.path.join(D,'raw')
for tag in ['1280x720','844x390']:
    stand=sorted(f for f in glob.glob(f'{R}/*-{tag}-*-stand_hit_0.jpg') if not os.path.basename(f).startswith('rage-'))
    sheet(stand,f'contact-M1-stand-{tag}.jpg')
    sheet(sorted(glob.glob(f'{R}/spider_normal_r1-{tag}-*dead_death_*.jpg')),f'contact-M2-spider-death-{tag}.jpg',cols=6)
    m6=[f for a in ['crocodile_boss','tiger_boss_zhenyan'] for f in sorted(glob.glob(f'{R}/{a}-{tag}-*'))if re.search(r'(tail|stand_hit\.|dead_death_)',f)]
    sheet(m6,f'contact-M6-boss-{tag}.jpg',cols=8)
    rage=sorted(glob.glob(f'{R}/rage-*-{tag}-*stand_hit_0*.jpg'))+sorted(glob.glob(f'{R}/rage-*-{tag}-*dead_death*.jpg'))
    sheet(rage,f'contact-rage-{tag}.jpg',cols=8)
    P=os.path.join(D,'player')
    sheet([f'{P}/{tag}-sj_line-{p}.jpg' for p in [8,30,50,62,75,92,130]]+[f'{P}/{tag}-flight-idle-{i}.jpg' for i in range(4)]+[f'{P}/{tag}-flight-sj_line-50.jpg'],f'contact-P1-P6-player-{tag}.jpg',T=220,cols=6)
print('ok')
