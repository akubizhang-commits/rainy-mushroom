"""Package approved existing video frames; no generation or synthesized motion."""
from pathlib import Path
from PIL import Image
import numpy as np
import json, uuid, hashlib, math
root=Path(__file__).resolve().parent
out=root/'export';out.mkdir(exist_ok=True)
specs=[('move',list(range(37,49)),12,True,None),
 ('bite',list(range(7,30,2))+list(range(44,50))+list(range(50,63,2)),18,False,{'windup':[0,12],'active':[12,6],'recovery':[18,7]}),
 ('cast',list(range(7,48,2)),12,False,{'windup':[0,10],'active':[10,3],'recovery':[10,11]}),
 ('hit',list(range(8,25)),42.5,False,None),
 ('death',list(range(7,43)),18,False,None)]
count=sum(len(s[1]) for s in specs);w=2048;h=math.ceil(count/8)*256
atlas={'version':2,'width':w,'height':h,'facing':'front','anchor':[.5,.79296875],'frames':{},'clips':{},'damageEvents':[],'source':'design/xianxia-spider-actions-2026-11-02/production.json'}
sheet=Image.new('RGBA',(w,h));records=[];i=0
for name,indices,fps,loop,phases in specs:
 keys=[]
 for j,n in enumerate(indices):
  src=root/'review'/('death-v2' if name=='death' else f'{name}-v1')/f'alpha-{n:03}.png';im=Image.open(src).convert('RGBA');assert im.size==(480,480)
  pixels=np.array(im);a=pixels[:,:,3];assert max(a[0].max(),a[-1].max(),a[:,0].max(),a[:,-1].max())<=20
  pixels[pixels[:,:,3]<=20]=0;im=Image.fromarray(pixels).resize((256,256),Image.Resampling.LANCZOS)
  key=f'{name}-{j:03}';x=i%8*256;y=i//8*256;i+=1;sheet.paste(im,(x,y));atlas['frames'][key]={'x':x,'y':y,'w':256,'h':256};keys.append(key)
 clip={'frames':keys,'fps':fps,'loop':loop}
 if phases:clip['phases']=phases
 atlas['clips'][name]=clip;records.append({'clip':name,'reviewIndicesOneBased':indices,'sourceIndicesZeroBased':[2*(n-1) for n in indices],'sourceFps':24,'playbackFps':fps,'phases':phases})
sheet.save(out/'spider-v1.png');atlas['sourceSha256']=hashlib.sha256((out/'spider-v1.png').read_bytes()).hexdigest()
(out/'spider-v1.json').write_text(json.dumps(atlas,indent=2)+'\n')
(out/'cuts.json').write_text(json.dumps({'frames':i,'textureBytesRGBA':w*h*4,'records':records,'notes':'Bite uses final single extended strike; middle repeated swipes removed. Phase timing follows combat. Death uses approved death-v2 frames7-42; rejected death-v1 preserved. Native480 to256 exactly once, fixed canvas/anchor.'},indent=2)+'\n')
target=root.parents[1]/'cocos-pilot/assets/resources/tower-monsters-motion'
for ext in ['png','json']:
 (target/f'spider-v1.{ext}').write_bytes((out/f'spider-v1.{ext}').read_bytes())
 meta=target/f'spider-v1.{ext}.meta'
 if not meta.exists():
  data=json.loads((target/f'wolf-v1.{ext}.meta').read_text());old=data['uuid'];new=str(uuid.uuid4());meta.write_text(json.dumps(data,indent=2).replace(old,new).replace('wolf-v1','spider-v1')+'\n')
print(f'{i} frames, {w}x{h}, {w*h*4/1024**2} MiB RGBA')
