"""命中时间线汇总：python3 -B analyze.py frames-1280x720 > summary-1280x720.md
每个 tag 一行：命中来源、首次命中时刻、出刀时刻（actions.current.releaseAt）、段数、
定格帧数（任一目标处于 hold 的帧数 / 每次命中）、镜头最大偏移 px、受击最大位移 px、
命中帧有无闪光、伤害数字与命中的帧差、音效（名字@相对命中的毫秒）。"""
import json, os, sys
from collections import Counter
D = sys.argv[1]
DT = 1 / 60
rows = []
for name in sorted(os.listdir(os.path.join(D, 'timeline'))):
    d = json.load(open(os.path.join(D, 'timeline', name)))
    F = d['frames']
    hits = [h for f in F for h in f['hits']]
    if not hits:
        rows.append((d['tag'], '无命中')); continue
    src = Counter(h['skill'] for h in hits)
    main = [h for h in hits if h['skill'] not in ('basic_attack',)] or hits
    on = sorted({h['at'] for h in main})
    rel = next((f['action']['releaseAt'] for f in F if f['action'] and f['action']['skill'] == main[0]['skill']), None)
    holdf = sum(1 for f in F if f['holds'])
    cam = max(f['cam'] for f in F)
    body = max(f['body'] for f in F)
    hitframes = [f for f in F if any(h in main for h in f['hits'])]
    fl = sum(1 for f in hitframes if f['flashes']) , len(hitframes)
    fl2 = sum(1 for f in F if f['flashes'])
    # 剑阵循环声道每帧被截图脚本的暂停/恢复重新 play，只保留每个名字第一次以及间隔 0.2 秒以上的记录
    snds, lastp = [], {}
    for f in F:
        for x in f['sounds']:
            n = x.get('name') or '?'
            if n == '?': continue
            if x['how'] == 'play' and x['t'] - lastp.get(n, -9) < .2: lastp[n] = x['t']; continue
            lastp[n] = x['t']; snds.append((n, x['t']))
    def near(t):
        return min((round((t - o) * 1000) for o in on), key=abs) if on else None
    snd = ', '.join(f"{n}@{near(t):+d}ms" for n, t in snds[:8]) + (' …' if len(snds) > 8 else '')
    crit = sum(1 for h in main if h['crit'])
    tiers = Counter(c for f in F for c in f['poses'])
    rows.append((d['tag'], f"来源 {dict(src)}；主命中 {len(main)} 次 / {len(on)} 个时刻，首击 {on[0]:.3f}s，末击 {on[-1]:.3f}s；"
                 f"出刀 {rel if rel is not None else '—'}；定格帧 {holdf}；镜头最大 {cam:.2f}px；受击最大 {body:.2f}px；"
                 f"命中帧带闪光 {fl[0]}/{fl[1]}（共 {fl2} 帧有闪光）；姿态档位帧数 {dict(tiers)}；暴击 {crit}；音效 {snd or '无'}"))
for t, r in rows:
    print(f"- **{t}**：{r}")
