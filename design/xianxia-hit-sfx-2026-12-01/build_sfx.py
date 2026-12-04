"""Build sword swing / air-rip / flesh-hit SFX from the Sonniss GDC recordings.

Run from this folder: python3 build_sfx.py [--install]
Writes design candidates to out/ and, with --install, copies the runtime
clips into cocos-pilot/assets/resources/tower-skill-fx/.
Sources: Sonniss GDC Game Audio Bundles (royalty-free, commercial use, no
attribution required). The original recordings stay untouched in sonniss/.
"""
import os, subprocess, sys, wave, json, shutil
import numpy as np

SR = 44100
HERE = os.path.dirname(os.path.abspath(__file__))
S = os.path.join(HERE, 'sonniss')
RUNTIME = os.path.normpath(os.path.join(HERE, '../../cocos-pilot/assets/resources/tower-skill-fx'))

SRC = {
    'knife': 'Gamemaster Audio - Punch and Combat Sounds/whoosh_weapon_knife_swing_04.wav',
    'wet': 'Gamemaster Audio - Punch and Combat Sounds/punch_grit_wet_impact_05.wav',
    'blade': 'David Dumais Audio - Melee Weapons Sound Effects Pack 2/METLFric_SWING SCRAPE Swift Melee Weapon Swing With A Long Blade 14_DDUMAIS_MWP2.wav',
    'swsh': 'David Dumais Audio - Melee Weapons Sound Effects Pack 2/SWSH_SWING IMPACTS Quick Heavy Weapon Swing To Thud Impact Var 01_DDUMAIS_MWP2.wav',
    'hk115w': 'NoizBoy - Hong Kong Action Kit - Hit Kit #1/Seq1.15 whoosh #1 96 HK1.wav',
    'hk227w': 'NoizBoy - Hong Kong Action Kit - Hit Kit #1/Seq 2.27 whoosh #1 96 HK1.wav',
    'hk21w': 'NoizBoy - Hong Kong Action Kit - Hit Kit #1/Seq 2.1 whoosh #1 96 HK1.wav',
    'hk115h1': 'NoizBoy - Hong Kong Action Kit - Hit Kit #1/Seq1.15 Hit #1 96 HK1.wav',
    'hk115h2': 'NoizBoy - Hong Kong Action Kit - Hit Kit #1/Seq1.15 Hit #2 96 HK1.wav',
    'hk227h1': 'NoizBoy - Hong Kong Action Kit - Hit Kit #1/Seq 2.27 Hit #1 96 HK1.wav',
    'hk21h3': 'NoizBoy - Hong Kong Action Kit - Hit Kit #1/Seq 2.1 Hit #3 96 HK1.wav',
    'hkbig': 'NoizBoy - Hong Kong Action Kit - Hit Kit #2/HKAP2 Seq1.1 Hits 4.wav',
    'rope': 'SoundBits -  Just Whoosh 3 _ Whoosh Essentials/Swoosh_Rope_Whip_075.wav',
    'rod': 'SoundBits -  Just Whoosh 3 _ Whoosh Essentials/Whoosh_Rod_Pole_022.wav',
    'cloth': 'SoundBits -  Just Whoosh 3 _ Whoosh Essentials/Whoosh_Cloth_Leather_Fight_174.wav',
    'shing': 'Soundopolis - Blades/Knife_Sword_Shing_Fienup_001.wav',
    'clink': 'Soundopolis - Blades/Knife_Sword_Hit_Multiple_Fienup_003.wav',
    'machete': 'Soundopolis - Blades/Machete_Hit_Ring_Fienup_001.wav',
    'wood': 'The AudioVille - Wooden Staffs and Sword Fight/WOODEN SWORD HIT-11.M.wav',
    'bass': 'Glitchedtones - Impact/Impact - Dark Bass 05.wav',
}
_cache = {}


def load(key, af=None):
    k = (key, af)
    if k not in _cache:
        cmd = ['ffmpeg', '-v', 'error', '-i', os.path.join(S, SRC[key])]
        if af: cmd += ['-af', af]
        cmd += ['-ac', '1', '-ar', str(SR), '-f', 'f32le', '-']
        _cache[k] = np.frombuffer(subprocess.run(cmd, capture_output=True, check=True).stdout, np.float32).astype(np.float64)
    return _cache[k]


def L(key, start, dur, db=0.0, at=0.0, hp=None, lp=None, rate=1.0, fin=.002, fout=None):
    """One layer: source slice [start, start+dur) in source seconds, placed at `at`.
    rate > 1 raises pitch and shortens the slice (tape-style)."""
    af = ','.join(f for f in [hp and f'highpass=f={hp}', lp and f'lowpass=f={lp}'] if f) or None
    x = load(key, af)[int(start * SR):int((start + dur) * SR)]
    if rate != 1.0:
        n = int(len(x) / rate)
        x = np.interp(np.arange(n) * rate, np.arange(len(x)), x)
    n = len(x); env = np.ones(n)
    a = max(1, int(fin * SR)); env[:a] = np.linspace(0, 1, a)
    f = max(1, int((fout if fout is not None else dur / rate * .45) * SR)); f = min(f, n)
    env[n - f:] *= np.linspace(1, 0, f) ** 1.5
    return int(at * SR), x * env * 10 ** (db / 20)


def mix(layers, peak_db=-1.0):
    end = max(o + len(x) for o, x in layers); y = np.zeros(end)
    for o, x in layers: y[o:o + len(x)] += x
    y *= 10 ** (peak_db / 20) / (np.abs(y).max() + 1e-12)
    t = int(.004 * SR); y[-t:] *= np.linspace(1, 0, t)
    return y


def write(path, y):
    with wave.open(path, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(y, -1, 1) * 32767).astype('<i2').tobytes())


# Swings (挥剑 / 破空): played just before each real sword release.
# `lead` = seconds from clip start to its loudest point; the game starts the
# clip that much earlier so the whoosh peaks on the release frame.
SWINGS = {
    # Quick one-handed cuts: basic attack and every cut of 逐月斩/流云斩. Three
    # variants rotate so a triple slash never repeats the same clip.
    'swing-a': (.07, [L('knife', 0, .23), L('hk115w', 0, .16, -7, at=.035, lp=6000)]),
    'swing-b': (.05, [L('hk227w', 0, .24), L('knife', .02, .2, -6, rate=1.12)]),
    'swing-c': (.05, [L('hk21w', 0, .16, 4), L('rope', .09, .22, -3, hp=800, at=.012)]),
    # Wide crescent cuts (玄月斩, 双月斩): long blade swing with cloth body.
    'swing-wide': (.1, [L('blade', 0, .42, fout=.22), L('cloth', .19, .3, -8, at=0)]),
    # Air rip (剑破虚空, 一剑开天): long blade + heavy pole + steel ring.
    'swing-heavy': (.11, [L('blade', 0, .67), L('rod', .12, .41, -3, lp=3000), L('shing', .12, .33, -11, at=.03)]),
    # Flying sword launch (御剑术, 惊鸿剑, 万剑归宗): shing plus a fast whoosh.
    'launch': (.11, [L('shing', .08, .37), L('hk115w', 0, .14, -4, at=.075, rate=1.15)]),
}
# Hits (砍中): transient at t=0 so the cut lands on the hit frame.
HITS = {
    'hit-slash': [L('wet', 0, .17, hp=150), L('hk115h1', .087, .14, -3), L('clink', .315, .06, -17, hp=3000)],
    'hit-crescent': [L('wet', 0, .17, -1, hp=150), L('hk227h1', .112, .15, -2), L('blade', .25, .2, -15, at=.01)],
    'hit-stab': [L('wet', 0, .15, rate=1.15, hp=200), L('hk115h2', .082, .13, -4, rate=1.1), L('wood', .062, .11, -12, hp=2000)],
    'hit-graze': [L('hk115h1', .088, .085, hp=1500), L('wet', 0, .08, -8, hp=600, rate=1.2)],
    'hit-drop': [L('hk21h3', .077, .17), L('wet', 0, .17, -4, hp=150), L('machete', 0, .3, -16, lp=9000, fout=.2)],
    'hit-heavy': [L('swsh', 15.2, .35), L('hkbig', .04, .1, -3), L('wet', 0, .17, -3), L('bass', 0, .45, -9, lp=400)],
}


def main():
    out = os.path.join(HERE, 'out'); os.makedirs(out, exist_ok=True)
    meta = {}
    for name, (lead, layers) in SWINGS.items():
        y = mix(layers); write(os.path.join(out, name + '.wav'), y)
        meta[name] = {'lead': lead, 'duration': round(len(y) / SR, 3)}
    for name, layers in HITS.items():
        y = mix(layers); write(os.path.join(out, name + '.wav'), y)
        meta[name] = {'duration': round(len(y) / SR, 3)}
    json.dump(meta, open(os.path.join(out, 'meta.json'), 'w'), indent=1, ensure_ascii=False)
    print(json.dumps(meta, ensure_ascii=False))
    if '--install' in sys.argv:
        for name in meta:
            dst = os.path.join(RUNTIME, ('swing-' + name if name == 'launch' else name) + '.wav')
            shutil.copyfile(os.path.join(out, name + '.wav'), dst); print('installed', dst)


if __name__ == '__main__':
    main()
