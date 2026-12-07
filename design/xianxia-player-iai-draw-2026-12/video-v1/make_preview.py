# 2026-12 拔刀斩视频 v1（job_sXFAb6RRVVTvBNwArmSr4vfQ）按游戏节奏剪预览，只做预览，不进游戏。
# 原视频与124帧抽帧在主仓 design/xianxia-player-iai-draw-2026-12/（未入库）。
# 游戏节奏（60帧/秒）：蓄力0–11、突进12–17（共90）、第18帧出刀、动作到22帧，之后收势再留20帧。
import math, numpy as np
from PIL import Image, ImageDraw, ImageFont
RAW='/Users/zhangnu/WeChatProjects/rainy-mushroom/design/xianxia-player-iai-draw-2026-12/iai-draw/raw-frames/'
OUT='design/xianxia-player-iai-draw-2026-12/video-v1/'
FONT=ImageFont.truetype('/System/Library/Fonts/STHeiti Medium.ttc',18)
cache={}
def key(i):
    if i in cache: return cache[i]
    a=np.asarray(Image.open(f'{RAW}{i:03d}.png').convert('RGB')).astype(float)
    r,g,b=a[...,0],a[...,1],a[...,2]
    spill=g-np.maximum(r,b)
    alpha=np.clip(1-(spill-25)/60,0,1)
    g2=np.minimum(g,np.maximum(r,b)+10)
    out=np.dstack([r,g2,b,alpha*255]).astype(np.uint8)
    cache[i]=Image.fromarray(out,'RGBA');return cache[i]
# tick -> source frame
def plan(dash, hit_hold):
    seq=[]
    charge=[22,24,26,28,30,32,34,34,34,34,34,34]          # 0–11 压身收剑，定在34
    seq+=charge+dash                                   # 12–17 突进
    seq+=hit_hold                                      # 18 起出刀与定格
    while len(seq)<42: seq.append(seq[-1])
    return seq
schemes={
 'P1':('预览1：收剑蓄力(22–34) → 突进中剑后拉(35,36) → 出刀直接跳到弓步平剑(43)，跳过38–42过顶糊帧',
       plan([35,35,35,36,36,36],[43,43,44,44,45,45,46,46,47,48,49,50,52,54,56,58,60,62,64,66,68,70,72,74])),
 'P2':('预览2：同上，但突进末尾加37（剑抬到肩后），出刀仍跳到43',
       plan([35,35,36,36,37,37],[43,43,44,44,45,45,46,46,47,48,49,50,52,54,56,58,60,62,64,66,68,70,72,74])),
}
W,H,S,GROUND=640,340,.62,300
rows=[]
for name,(title,seq) in schemes.items():
    frames=[]
    for t,src in enumerate(seq):
        dash=0 if t<12 else min(90,(t-11)*15)
        bg=Image.new('RGBA',(W,H),(30,50,48,255));d=ImageDraw.Draw(bg)
        d.line((0,GROUND,W,GROUND),fill=(70,95,90),width=2)
        c=key(src);c=c.resize((int(480*S),int(480*S)))
        # 原视频脚底约在第440行，人物中心约x=240；身体在视频里自己前移，这里不抵消（接入时再按脚位对齐）
        x0=60+dash*1.6
        bg.alpha_composite(c,(int(x0),int(GROUND-440*S)))
        phase='蓄力' if t<12 else '突进' if t<18 else '出刀' if t<22 else '收势'
        d=ImageDraw.Draw(bg);d.text((10,8),f'{name}  第{t:02d}帧  {phase}  源帧{src}',font=FONT,fill=(255,230,120))
        frames.append(bg.convert('RGB'))
    frames[0].save(OUT+f'{name}-game-speed.gif',save_all=True,append_images=frames[1:]+[frames[-1]]*12,duration=17,loop=0)
    frames[0].save(OUT+f'{name}-half-speed.gif',save_all=True,append_images=frames[1:]+[frames[-1]]*12,duration=33,loop=0)
    ks=[4,11,13,16,17,18,21,30]
    row=Image.new('RGB',(len(ks)*240,34+128),(20,34,33));d=ImageDraw.Draw(row);d.text((8,6),title,font=FONT,fill=(255,255,255))
    for k,t in enumerate(ks): row.paste(frames[t].resize((240,128)),(k*240,34))
    rows.append(row)
sheet=Image.new('RGB',(rows[0].width,sum(r.height for r in rows)));y=0
for r in rows: sheet.paste(r,(0,y));y+=r.height
sheet.save(OUT+'preview-contact.jpg',quality=88)
# 原视频关键帧放大（看剑的路径）
ks=[22,34,36,37,38,40,42,43,46,49,56]
st=Image.new('RGB',(len(ks)*240,270),(30,50,48));d=ImageDraw.Draw(st)
for k,i in enumerate(ks):
    c=key(i).resize((240,240));st.paste(c,(k*240,30),c);d.text((k*240+6,6),f'源帧{i}',font=FONT,fill=(255,230,120))
st.save(OUT+'source-keyframes.jpg',quality=88)
