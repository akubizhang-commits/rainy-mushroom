"""证明本批没有改战斗：逐个 tag 比较 before/after 的 timeline/<tag>.json 命中列表。
每次正伤害命中取（帧时刻、命中时刻、目标、伤害、来源、技能、段号/段数、暴击、role），before 与 after 必须完全一致。
用法：python3 -B timeline_check.py ../skill-vfx-hit-feel-audit/frames-1280x720 after
不一致时打印第一处差异并以非零退出。"""
import json, os, sys
BEFORE, AFTER = (p if os.path.isabs(p) else os.path.join(os.path.dirname(os.path.abspath(__file__)), p) for p in sys.argv[1:3])
def hits(d, name):
    F = json.load(open(os.path.join(d, 'timeline', name)))['frames']
    return [(f['t'], h['at'], h['target'], h['dmg'], h['source'], h['skill'], h.get('pulse'), h.get('count'), h['crit'], h.get('role'))
            for f in F for h in f['hits']]
names = sorted(os.listdir(os.path.join(BEFORE, 'timeline')))
assert names == sorted(os.listdir(os.path.join(AFTER, 'timeline'))), 'tag sets differ'
bad = 0
for name in names:
    a, b = hits(BEFORE, name), hits(AFTER, name)
    if a == b:
        print(f'OK   {name[:-5]:18s} {len(a)} hits identical')
        continue
    bad += 1
    i = next((i for i, (x, y) in enumerate(zip(a, b)) if x != y), min(len(a), len(b)))
    print(f'DIFF {name[:-5]:18s} before {len(a)} / after {len(b)} hits; first difference at #{i}:',
          a[i] if i < len(a) else None, '->', b[i] if i < len(b) else None)
print(f'{len(names) - bad}/{len(names)} tags identical')
sys.exit(1 if bad else 0)
