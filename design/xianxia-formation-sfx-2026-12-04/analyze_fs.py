import sys,glob,json
sys.path.insert(0,'../xianxia-hit-sfx-2026-12-01')
from analyze import load,events,centroid,SR
import numpy as np
m={r['id']:r['title'] for r in json.load(open('freesound-manifest.json'))}
for p in sorted(glob.glob('freesound/*.mp3')):
    x=load(p); i=p.split('/')[1][:-4]
    print(f"\n## {i} {m[i][:60]} dur={len(x)/SR:.1f}s")
    for a,b,pk,pt in events(x,th_db=-24,min_gap=.25)[:12]:
        seg=x[int(a*SR):int(b*SR)]
        print(f"  {a:6.2f}-{b:6.2f} peak@{pt:6.2f} attack={(pt-a)*1000:4.0f}ms lvl={pk:5.1f} c={centroid(seg[:SR*2]):5.0f}")
