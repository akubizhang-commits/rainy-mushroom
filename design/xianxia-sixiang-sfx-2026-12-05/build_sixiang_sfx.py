"""四象剑阵整阵音效（2026-12-05 打击感精修第三批）。
Run from this folder: python3 -B build_sixiang_sfx.py [--install]
四眼轮转：每次落剑按亮起的阵眼（(pulse-1)%4：朱雀火、白虎金、玄武水、青龙木）播一声元素点缀，
末跳四眼合鸣播 sixiang-finale。冲击点都在片头 0.1 秒（游戏里提前 FORMATION_RAIN_LEAD=0.1 秒播放）。
Sources (read only, never modified):
- Sonniss GDC Game Audio Bundle (royalty-free, commercial use, no attribution), the same
  library as ../xianxia-hit-sfx-2026-12-01/ (sonniss-manifest.json). sonniss/ is git-ignored;
  when this checkout has no copy, point SONNISS_DIR at a folder that has it.
- Freesound CC0 539972 "Fire Burst Flash" by Za-Games, already in
  ../xianxia-formation-sfx-2026-12-04/freesound/ (freesound-manifest.json).
"""
import os, subprocess, sys, wave, json, shutil, hashlib
import numpy as np
SR = 44100
HERE = os.path.dirname(os.path.abspath(__file__))
SONNISS = os.environ.get('SONNISS_DIR') or os.path.join(HERE, '../xianxia-hit-sfx-2026-12-01/sonniss')
FREESOUND = os.path.join(HERE, '../xianxia-formation-sfx-2026-12-04/freesound')
RUNTIME = os.path.normpath(os.path.join(HERE, '../../cocos-pilot/assets/resources/tower-skill-fx'))
ESM = 'Epic Stock Media - Elemental Mutation Whooshes and Impacts/'
SRC = {
    'fire': 'sonniss/' + ESM + 'FIREWhsh_Whoosh Fire Deep Growl Monster Saturated Crisp 03_ESM_EMWI.wav',
    'flash': 'freesound/539972.mp3',
    'shing': 'sonniss/Soundopolis - Blades/Knife_Sword_Shing_Fienup_001.wav',
    'water': 'sonniss/' + ESM + 'WATRImpt_Impact Water Deep Submerge Bubble Drown Ship Hit 05_ESM_EMWI.wav',
    'rod': 'sonniss/SoundBits -  Just Whoosh 3 _ Whoosh Essentials/Whoosh_Rod_Pole_022.wav',
    'wood': 'sonniss/The AudioVille - Wooden Staffs and Sword Fight/WOODEN SWORD HIT-11.M.wav',
    'space': 'sonniss/Glitchedtones - Impact/Impact - Large Space 02.wav',
    'bass': 'sonniss/Glitchedtones - Impact/Impact - Dark Bass 05.wav',
}
_cache = {}
def path(key):
    kind, rel = SRC[key].split('/', 1)
    return os.path.join(SONNISS if kind == 'sonniss' else FREESOUND, rel)
def load(key, af=None):
    k = (key, af)
    if k not in _cache:
        cmd = ['ffmpeg', '-v', 'error', '-i', path(key)] + (['-af', af] if af else []) + ['-ac', '1', '-ar', str(SR), '-f', 'f32le', '-']
        _cache[k] = np.frombuffer(subprocess.run(cmd, capture_output=True, check=True).stdout, np.float32).astype(np.float64)
    return _cache[k]
def L(key, start, dur, db=0.0, at=0.0, hp=None, lp=None, fin=.004, fout=None):
    """Source slice [start, start+dur) placed at `at` seconds; short fade in, power fade out."""
    af = ','.join(f for f in [hp and f'highpass=f={hp}', lp and f'lowpass=f={lp}'] if f) or None
    x = load(key, af)[int(start * SR):int((start + dur) * SR)].copy()
    n = len(x); a = max(1, int(fin * SR)); x[:a] *= np.linspace(0, 1, a)
    f = min(n, max(1, int((fout if fout is not None else dur * .5) * SR))); x[n - f:] *= np.linspace(1, 0, f) ** 1.5
    return int(at * SR), x * 10 ** (db / 20)
def mix(layers, peak_db):
    y = np.zeros(max(o + len(x) for o, x in layers))
    for o, x in layers: y[o:o + len(x)] += x
    y *= 10 ** (peak_db / 20) / (np.abs(y).max() + 1e-12)
    t = int(.006 * SR); y[-t:] *= np.linspace(1, 0, t)
    return y
# 每个元素两层以内、约 0.4 秒，冲击点对齐 0.1 秒；四声频谱重心错开，互相听得出来。
EYES = {
    # 朱雀：火焰低吼的峰值（源 0.735 s）+ 火光爆闪的起音。
    'sixiang-zhuque': lambda: [L('fire', .635, .42, 0, fout=.25), L('flash', 0, .3, -7, at=.045, fout=.18)],
    # 白虎：出鞘"铮"一声（源 0.195 s 峰值），削去低频，金气偏亮。
    'sixiang-baihu': lambda: [L('shing', .095, .4, 0, hp=1200, fout=.24)],
    # 玄武：深水沉没的冲击（源 0.06 s 峰值），压掉高频，厚而闷。
    'sixiang-xuanwu': lambda: [L('water', 0, .45, 0, at=.04, lp=3200, fout=.28)],
    # 青龙：木杖破风（源 0.23 s 峰值）+ 一下轻木击。
    'sixiang-qinglong': lambda: [L('rod', .13, .4, 0, fout=.22), L('wood', .062, .1, -12, at=.1, hp=900, fout=.06)],
}
def finale():
    # 合鸣：四眼元素同时落下，垫低频冲击与大空间余响，约 1 秒。
    lay = [L('fire', .635, .6, -4, fout=.4), L('shing', .095, .55, -3, hp=1200, fout=.35),
           L('water', 0, .7, -3, at=.04, lp=3200, fout=.45), L('rod', .13, .4, -6, fout=.22),
           L('space', .12, .95, -2, at=.0, fout=.6), L('bass', 0, .55, -6, at=.1, lp=300, fout=.35)]
    return lay
CLIPS = {**EYES, 'sixiang-finale': finale}
PEAK = {'sixiang-finale': -1.0}
def write(p, y):
    with wave.open(p, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(y, -1, 1) * 32767).astype('<i2').tobytes())
def main():
    out = os.path.join(HERE, 'out'); os.makedirs(out, exist_ok=True); meta = {}
    for name, fn in CLIPS.items():
        y = mix(fn(), PEAK.get(name, -2.0)); p = os.path.join(out, name + '.wav'); write(p, y)
        meta[name] = {'duration': round(len(y) / SR, 3), 'impact_at': .1, 'sha256': hashlib.sha256(open(p, 'rb').read()).hexdigest()}
    meta['_sources'] = SRC
    json.dump(meta, open(os.path.join(out, 'meta.json'), 'w'), indent=1, ensure_ascii=False)
    print(json.dumps(meta, ensure_ascii=False))
    if '--install' in sys.argv:
        for name in CLIPS:
            shutil.copyfile(os.path.join(out, name + '.wav'), os.path.join(RUNTIME, name + '.wav'))
        print('installed to', RUNTIME)
if __name__ == '__main__':
    main()
