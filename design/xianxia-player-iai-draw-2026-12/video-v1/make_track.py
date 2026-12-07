import json, numpy as np
from PIL import Image, ImageDraw
D='design/xianxia-player-iai-draw-2026-12/'
RAW='/Users/zhangnu/WeChatProjects/rainy-mushroom/design/xianxia-player-iai-draw-2026-12/iai-draw/raw-frames/'
auto={o['src']:o['comps'] for o in json.load(open('/tmp/iai2/auto.json'))}
def u(a,b): v=np.subtract(b,a,dtype=float); return v/np.linalg.norm(v)
frames=[]
# blade: (near end at hand, far end) taken from the auto track; pole: extra stick to remove
SEL=[22,25,28,31,34,35,36,37,43,44,45,46,48,52,60,70,80,95,107]
for s in SEL:
    c=auto[s]
    if s in (43,44,45,46,48,52,60,70,80,95,107):
        blade=[c2 for c2 in c if max(c2[1][0],c2[2][0])>455][0]
    elif s==37:
        blade=c[1]
    else:
        blade=c[0]
    a,b=blade[1],blade[2]
    near,far=(a,b) if (s>=43) == (a[0]<b[0]) else (b,a)
    if s==37: near,far=[216.7,209.2],[177.8,203.3]
    d=u(near,far)
    guard=list(np.round(np.array(near)-d*4,1)); grip=list(np.round(np.array(near)-d*10,1))
    tip=list(np.round(np.array(far)+d*6,1))
    poles=[p for p in c if p is not blade and p[0]>=40 and min(p[1][1],p[2][1])>280 and s not in (22,25,28,31,34)]
    # Remove the blade all the way to the frame edge (the tip glow/remnant sits past the detected end).
    t=(479.5-near[0])/d[0] if d[0]>0 else (0.5-near[0])/d[0]
    edge=list(np.round(np.array(near)+d*t,1))
    rem=[[guard,edge,16]]
    for L,e1,e2 in poles:
        e1,e2=np.array(e1),np.array(e2);dd=u(e1,e2)
        rem.append([list(np.round(e1-dd*14,1)),list(np.round(e2+dd*8,1)),14])
    frames.append({'src':s,'grip':grip,'guard':guard,'tip':tip,'removeSegments':rem})
json.dump({'source':'iai-draw.mp4 (job_sXFAb6RRVVTvBNwArmSr4vfQ), 480x480 24fps raw frames','hit':8,'chargeHold':4,'dashFrames':[5,6,7],'frames':frames},open(D+'iai-track.json','w'),indent=1)
tiles=[]
for f in frames:
    im=Image.open(f"{RAW}{f['src']:03d}.png").convert('RGB');dr=ImageDraw.Draw(im)
    for a,b,w in f['removeSegments']: dr.line([tuple(a),tuple(b)],fill='magenta',width=3)
    for p,col in((f['guard'],'red'),(f['grip'],'blue'),(f['tip'],'yellow')): dr.ellipse([p[0]-4,p[1]-4,p[0]+4,p[1]+4],outline=col,width=2)
    dr.text((5,5),str(f['src']),fill='black');tiles.append(im.resize((300,300)))
sh=Image.new('RGB',(7*300,3*300))
for k,t in enumerate(tiles): sh.paste(t,((k%7)*300,(k//7)*300))
sh.save(D+'video-v1/track-review.jpg',quality=85)
