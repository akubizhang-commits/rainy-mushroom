import subprocess, numpy as np, glob, os, json, sys
SR=48000
def load(p):
    raw=subprocess.run(['ffmpeg','-v','error','-i',p,'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout
    return np.frombuffer(raw,np.float32)
def events(x,hop=240,th_db=-30,min_gap=.08):
    n=len(x)//hop; r=np.sqrt(np.mean(x[:n*hop].reshape(n,hop)**2,1)+1e-12); db=20*np.log10(r)
    top=db.max(); on=db>top+th_db; ev=[]; i=0
    while i<n:
        if on[i]:
            j=i
            while j<n and (on[j] or (j+int(min_gap*SR/hop)<n and on[j:j+int(min_gap*SR/hop)].any())): j+=1
            ev.append((i*hop/SR,j*hop/SR,db[i:j].max(),(np.argmax(db[i:j])+i)*hop/SR)); i=j
        else: i+=1
    return ev
def centroid(seg):
    if len(seg)<512: return 0
    S=np.abs(np.fft.rfft(seg*np.hanning(len(seg)))); f=np.fft.rfftfreq(len(seg),1/SR)
    return float((S*f).sum()/(S.sum()+1e-9))
if __name__=="__main__":
    out=[]
    for p in sorted(glob.glob('sonniss/*/*.wav')):
        x=load(p); ev=events(x)
        name=p.split('/',1)[1]
        print(f"\n## {name}  peak={20*np.log10(np.abs(x).max()+1e-9):.1f}dB")
        for a,b,pk,pt in ev[:40]:
            seg=x[int(a*SR):int(b*SR)]
            att=pt-a
            print(f"  {a:6.3f}-{b:6.3f} dur={b-a:.3f} peak@{pt:.3f} attack={att*1000:4.0f}ms lvl={pk:5.1f} centroid={centroid(seg):5.0f}Hz")
