# 2026-12 用户反馈：玄月斩"蓄力→突进→斩击"现在是从上往下劈，希望是拔刀斩的感觉。
# 不花额度：用已有的突进刺击图集（lunge-thrust）与三连斩第二刀（horizontal-slash）剪帧重排，做方案预览。
# 时间轴按游戏60帧/秒：蓄力0–11、突进12–17（共90）、第18帧出刀、22帧收招，后续为收招帧。
import json, math, sys
from PIL import Image, ImageDraw, ImageFont
R='cocos-pilot/assets/resources/tower-character/'
OUT='design/xianxia-player-iai-draw-2026-12/'
FONT=ImageFont.truetype('/System/Library/Fonts/STHeiti Medium.ttc',18)
at={n:(json.load(open(R+n+'.json')),Image.open(R+n+'.png').convert('RGBA')) for n in ['lunge-thrust','triple-slash']}
def cell(n,i):
    d,im=at[n]; f=d['frames'][i]; return im.crop((f['x'],f['y'],f['x']+256,f['y']+384)), f
L=lambda i:('lunge-thrust',i); T=lambda i:('triple-slash',i)
def seq(parts): return [fr for fr,k in parts for _ in range(k)]
REC=[(L(i),2) for i in range(9,17)]
schemes={
 'A':('方案A：腰侧收剑蓄力 → 低身弓步突进 → 抽剑前斩（全用突进图）',
   seq([(L(0),2),(L(1),2),(L(2),2),(L(3),2),(L(4),4),(L(5),3),(L(6),3),(L(7),2),(L(8),2)]+REC),'flat'),
 'B':('方案B：剑收身后低位 → 突进 → 自后下方向前横抽（三连斩第二刀）',
   seq([(T(15),2),(T(16),2),(T(17),2),(T(18),2),(T(19),2),(T(20),6),(T(21),3),(T(21),3),(T(22),2),(T(23),2)]+[(T(i),2) for i in range(24,30)]),'rise'),
 'C':('方案C：剑收身后低位蓄力 → 弓步突进抽剑前斩（混剪）',
   seq([(T(15),2),(T(16),2),(T(17),2),(T(18),2),(T(19),2),(T(20),2),(L(5),3),(L(6),3),(L(7),2),(L(8),2)]+REC),'flat'),
}
W,H,S,GROUND=560,320,.7,270
def render(key,frames,arc):
    out=[]
    for t,(n,i) in enumerate(frames):
        dash=0 if t<12 else min(90,(t-11)*15)
        bg=Image.new('RGBA',(W,H),(30,50,48,255)); dr=ImageDraw.Draw(bg)
        dr.line((0,GROUND,W,GROUND),fill=(70,95,90),width=2)
        dr.ellipse((300-10,GROUND-40,300+10,GROUND),outline=(140,90,80),width=2)  # 前方的怪（位置示意）
        c,f=cell(n,i); c=c.resize((int(256*S),int(384*S)))
        x0=80+dash*1.6
        bg.alpha_composite(c,(int(x0-133.33*S),int(GROUND-285.33*S)))
        # 剑身朝向（金线）：素材里剑很细，标出来方便看挥向
        gx=x0+(f['grip'][0]-133.33)*S; gy=GROUND+(f['grip'][1]-285.33)*S
        dr=ImageDraw.Draw(bg); dr.line((gx,gy,gx+f['direction'][0]*62,gy-f['direction'][1]*62),fill=(255,205,90),width=3)
        if 18<=t<=23:
            k=1-(t-18)/6; ov=Image.new('RGBA',(W,H)); od=ImageDraw.Draw(ov); cx,cy=x0+25,GROUND-85; pts=[]
            for a in range(21):
                u=a/20
                if arc=='flat': ang=math.radians(200-u*220); pts.append((cx+math.cos(ang)*110,cy-math.sin(ang)*30))
                else: ang=math.radians(250-u*250); pts.append((cx+math.cos(ang)*100,cy-math.sin(ang)*60))
            for w,fa in [(12,.3),(5,1)]: od.line(pts,fill=(225,240,245,int(255*k*fa)),width=w)
            bg.alpha_composite(ov)
        phase='蓄力' if t<12 else '突进' if t<18 else '斩击' if t<22 else '收招'
        dr=ImageDraw.Draw(bg); dr.text((10,8),f'{key}  第{t:02d}帧  {phase}',font=FONT,fill=(255,230,120))
        out.append(bg.convert('RGB'))
    return out
sheet_rows=[]
for key,(title,frames,arc) in schemes.items():
    g=render(key,frames,arc)
    g[0].save(OUT+f'iai-{key}-half-speed.gif',save_all=True,append_images=g[1:]+[g[-1]]*10,duration=33,loop=0)
    keys=[4,11,14,17,18,21,26]
    row=Image.new('RGB',(len(keys)*280,200+34),(20,34,33)); d=ImageDraw.Draw(row); d.text((10,6),title,font=FONT,fill=(255,255,255))
    for k,t in enumerate(keys): row.paste(g[t].crop((0,40,W,H)).resize((280,140)),(k*280,34))
    sheet_rows.append(row.crop((0,0,row.width,174)))
sheet=Image.new('RGB',(sheet_rows[0].width,sum(r.height for r in sheet_rows)))
y=0
for r in sheet_rows: sheet.paste(r,(0,y)); y+=r.height
sheet.save(OUT+'iai-contact.jpg',quality=88)
