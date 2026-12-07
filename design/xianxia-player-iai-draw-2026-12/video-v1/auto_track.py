import numpy as np, json
from PIL import Image, ImageDraw
from PIL import ImageFilter
from collections import deque
def erode(m,k): return np.asarray(Image.fromarray((m*255).astype(np.uint8)).filter(ImageFilter.MinFilter(k)))>127
def dilate(m,k): return np.asarray(Image.fromarray((m*255).astype(np.uint8)).filter(ImageFilter.MaxFilter(k)))>127
def label(m):
    lab=np.zeros(m.shape,int);n=0;H,W=m.shape
    for y,x in zip(*np.where(m)):
        if lab[y,x]:continue
        n+=1;q=deque([(y,x)]);lab[y,x]=n
        while q:
            cy,cx=q.popleft()
            for dy in(-1,0,1):
                for dx in(-1,0,1):
                    yy,xx=cy+dy,cx+dx
                    if 0<=yy<H and 0<=xx<W and m[yy,xx] and not lab[yy,xx]:lab[yy,xx]=n;q.append((yy,xx))
    return lab,n
RAW='/Users/zhangnu/WeChatProjects/rainy-mushroom/design/xianxia-player-iai-draw-2026-12/iai-draw/raw-frames/'
SEL=[22,25,28,31,34,35,36,37,43,44,45,46,48,52,60,70,80,95,107]
out=[]
tiles=[]
for i in SEL:
    a=np.asarray(Image.open(f'{RAW}{i:03d}.png').convert('RGB')).astype(int)
    fg=(a[...,1]-np.maximum(a[...,0],a[...,2]))<40
    body=dilate(erode(fg,9),9)
    body=dilate(body,5)
    thin=fg&~body
    lab,n=label(thin)
    comps=[]
    for k in range(1,n+1):
        ys,xs=np.where(lab==k)
        if len(xs)<25: continue
        P=np.stack([xs,ys],1).astype(float);c=P.mean(0);u,s,vt=np.linalg.svd(P-c,full_matrices=False)
        d=vt[0];proj=(P-c)@d;L=proj.max()-proj.min()
        if L<30 or s[1]/max(s[0],1e-6)>.25: continue
        e1=c+d*proj.min();e2=c+d*proj.max()
        comps.append((L,e1,e2))
    comps.sort(key=lambda t:-t[0])
    out.append({'src':i,'comps':[[round(L,1),[round(x,1) for x in e1],[round(x,1) for x in e2]] for L,e1,e2 in comps[:3]]})
    im=Image.fromarray(a.astype(np.uint8));dr=ImageDraw.Draw(im)
    for j,(L,e1,e2) in enumerate(comps[:3]):
        dr.line([tuple(e1),tuple(e2)],fill=['red','blue','yellow'][j],width=3)
    dr.text((5,5),str(i),fill='black')
    tiles.append(im.resize((240,240)))
sh=Image.new('RGB',(7*240,3*240))
for k,t in enumerate(tiles): sh.paste(t,((k%7)*240,(k//7)*240))
sh.save('/tmp/iai2/track.jpg',quality=85)
json.dump(out,open("/tmp/iai2/auto.json","w"))
