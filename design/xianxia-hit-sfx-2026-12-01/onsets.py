import sys,numpy as np
from analyze import load,SR,centroid
p=sys.argv[1]; a=float(sys.argv[2]); b=float(sys.argv[3])
x=load(p)[int(a*SR):int(b*SR)]; hop=96
n=len(x)//hop; db=20*np.log10(np.sqrt(np.mean(x[:n*hop].reshape(n,hop)**2,1))+1e-9)
jump=np.diff(db); idx=np.argsort(jump)[-4:][::-1]
for i in sorted(idx): 
  t=a+(i+1)*hop/SR; seg=x[(i+1)*hop:(i+1)*hop+2400]
  print(f"  transient {t:.3f}s jump={jump[i]:.1f}dB lvl={db[i+1]:.1f} c={centroid(seg):.0f}")
# coarse envelope 10ms
step=480; m=len(x)//step
print('  env10ms:',' '.join(f"{20*np.log10(np.sqrt(np.mean(x[k*step:(k+1)*step]**2))+1e-9):.0f}" for k in range(m)))
