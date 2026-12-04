# 只收 CC0 的 Freesound 音效：搜索页取 id，再读详情页拿标题、时长、授权和公开试听 mp3 地址。
import re, sys, json, subprocess, html, concurrent.futures as cf
UA = 'Mozilla/5.0'
def get(u):
    return subprocess.run(['curl', '-s', '-m', '25', '-A', UA, u], capture_output=True, text=True).stdout
def search(q, n=12):
    h = get('https://freesound.org/search/?q=' + q.replace(' ', '+') + '&f=license%3A%22Creative+Commons+0%22&s=Rating+highest+first')
    return list(dict.fromkeys(re.findall(r'/people/([^/"]+)/sounds/(\d+)/', h)))[:n]
def detail(user, sid):
    h = get(f'https://freesound.org/people/{user}/sounds/{sid}/')
    t = re.search(r'<meta property="og:title" content="([^"]*)"', h)
    a = re.search(r'<meta property="og:audio" content="([^"]*)"', h)
    d = re.search(r'Duration</dt>\s*<dd[^>]*>([^<]+)<', h) or re.search(r'(\d+:\d+\.\d+)', h)
    lic = 'cc0' if 'publicdomain/zero' in h else 'other'
    desc = re.search(r'<meta name="description" content="([^"]*)"', h)
    return dict(id=sid, user=user, title=html.unescape(t.group(1)) if t else '', preview=a.group(1) if a else '',
                duration=d.group(1).strip() if d else '', license=lic, desc=html.unescape(desc.group(1))[:140] if desc else '')
out = {}
for q in sys.argv[1:]:
    ids = search(q)
    with cf.ThreadPoolExecutor(6) as ex: out[q] = list(ex.map(lambda x: detail(*x), ids))
    for r in out[q]: print(f"[{q}] {r['id']} {r['license']} {r['duration']} | {r['title']} | {r['desc'][:90]}")
json.dump(out, open('freesound-search.json', 'a'), ensure_ascii=False); open('freesound-search.json','a').write('\n')
