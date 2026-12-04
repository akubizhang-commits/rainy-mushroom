"""九天雷火剑阵（雷+火）与两仪剑阵（石磨旋转摩擦+剑雨）音效。

Run from this folder: python3 build_formation_sfx.py [--install]
Sources: freesound/ (CC0 recordings, list in freesound-manifest.json) and the
Sonniss GDC clips in ../xianxia-hit-sfx-2026-12-01/sonniss/. Originals untouched.
Timeline facts used (TowerSkillForms / TowerGrowth LEIHUO, checked in a run):
- 九天雷火: zone pulse 1 at release, every 0.15 s; pulses 1-8 thunder swords,
  9 pause, 10 finale (t=1.35 s), 11-14 ground fire (to t=1.95 s).
  Windup before release is 0.8 s / (1 + cast speed).
- 两仪: pulses every 0.5 s from 0.5 s after the zone appears; zone lasts 8.2 s.
"""
import os, sys, json, shutil
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../xianxia-hit-sfx-2026-12-01'))
import build_sfx as B
from build_sfx import L, SR, write

HERE = os.path.dirname(os.path.abspath(__file__))
FS = os.path.join(HERE, 'freesound')
for k, i in {'crackA': '840628', 'crackB': '717907', 'zap': '136542', 'tesla': '853286',
             'firewhoosh': '260555', 'fireflash': '539972', 'flameburst': '592572', 'flame': '828434',
             'slab': '844329', 'door': '578491', 'mill': '345846'}.items():
    B.SRC[k] = os.path.join(FS, i + '.mp3')


def place(layers, end=None):
    n = end or max(o + len(x) for o, x in layers); y = np.zeros(n)
    for o, x in layers:
        m = min(len(x), n - o)
        if m > 0: y[o:o + m] += x[:m]
    return y


def norm(y, peak_db=-1.0):
    y = y * 10 ** (peak_db / 20) / (np.abs(y).max() + 1e-12)
    t = int(.006 * SR); y[-t:] *= np.linspace(1, 0, t)
    return y


def leihuo_charge():
    # Electric crackle building toward the release, with fire stirring underneath (~0.62 s).
    y = place([L('tesla', .45, .62, fout=.06), L('firewhoosh', .07, .6, -16, lp=2200, fout=.15),
               L('zap', .2, .3, -8, at=.36, hp=1500, fout=.08)])
    return norm(y * np.linspace(.35, 1, len(y)) ** 1.5)  # swell into the release


def leihuo_strike():
    lay = []
    for k in range(8):  # 8 thunder swords, 0.15 s apart, alternating recordings
        src, st = (('crackA', .645), ('crackB', .625))[k % 2]
        lay.append(L(src, st, .16, -5 - k * .3, at=k * .15, rate=(1, 1.06, .96, 1.03)[k % 4], fout=.08))
        lay.append(L('zap', .25, .14, -13, at=k * .15 + .005, hp=2000, fout=.06))
    lay.append(L('crackA', .8, 1.6, -9, at=.06, lp=1500, fin=.08, fout=.6))  # rolling rumble bed
    f = 1.35  # finale: big crack crash + fire burst + low hit
    lay += [L('crackB', .625, 1.7, 0, at=f, fout=1.0), L('fireflash', 0, .42, -2, at=f),
            L('flameburst', .12, 1.3, -4, at=f + .02, fout=.6), L('bass', 0, .5, -7, at=f, lp=300)]
    lay.append(L('flame', 4.0, 1.5, -9, at=f + .12, fin=.1, fout=.8))  # ground fire crackle
    return norm(place(lay))


def grind_loop(seconds=4.0, xf=.5):
    # Millstone grinding: heavy stone scrape + stone door + low rotating rumble, with a
    # slow 0.75 Hz swell for the turning disk. Seamless: tail crossfaded into the head.
    n, x = int(seconds * SR), int(xf * SR)
    lay = [L('slab', 5.3, seconds + xf, 0, lp=3000, fout=0), L('door', 5.0, seconds + xf, 7, lp=2500, fout=0),
           L('mill', 10.0, seconds + xf, -2, lp=500, fout=0)]
    y = place(lay, n + x)
    t = np.arange(n + x) / SR; y *= 1 + .18 * np.sin(2 * np.pi * .75 * t)
    head = y[:x] * np.linspace(0, 1, x) + y[n:n + x] * np.linspace(1, 0, x)
    y = np.concatenate([head, y[x:n]])
    return y * 10 ** (-3 / 20) / (np.abs(y).max() + 1e-12)  # no end fade: it loops


def rain(two):
    # A sword dropping out of the air and biting into the stone (impact at 0.1 s).
    lay = [L('rope', .09, .2, -2, rate=.82, hp=600), L('hk21h3', .077, .17, -1, at=.1),
           L('wood', .062, .11, -8, at=.1, hp=1500), L('clink', .315, .06, -13, at=.1, hp=2500),
           L('machete', 0, .3, -15, at=.1, lp=8000, fout=.2)]
    if two:
        lay += [L('hk227w', 0, .2, -6, at=.08, rate=.9), L('hk115h2', .082, .13, -6, at=.19),
                L('clink', .73, .06, -16, at=.19, hp=2500)]
    return norm(place(lay), -1.5)


CLIPS = {'leihuo-charge': (leihuo_charge, None), 'leihuo-strike': (leihuo_strike, None),
         'liangyi-grind': (grind_loop, None), 'liangyi-rain-a': (lambda: rain(False), .1),
         'liangyi-rain-b': (lambda: rain(True), .1)}


def main():
    out = os.path.join(HERE, 'out'); os.makedirs(out, exist_ok=True); meta = {}
    for name, (fn, lead) in CLIPS.items():
        y = fn(); write(os.path.join(out, name + '.wav'), y)
        meta[name] = {'duration': round(len(y) / SR, 3), **({'lead': lead} if lead else {})}
    json.dump(meta, open(os.path.join(out, 'meta.json'), 'w'), indent=1)
    print(json.dumps(meta))
    if '--install' in sys.argv:
        for name in meta:
            shutil.copyfile(os.path.join(out, name + '.wav'), os.path.join(B.RUNTIME, name + '.wav'))
        print('installed to', B.RUNTIME)


if __name__ == '__main__':
    main()
