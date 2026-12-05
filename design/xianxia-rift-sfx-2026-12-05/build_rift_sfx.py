"""剑破虚空「虚空裂开」余震音 hit-rift.wav（2026-12-05 打击感精修第二批）。

Run from this folder: python3 -B build_rift_sfx.py [--install]
Source: Sonniss GDC Game Audio Bundle (royalty-free, commercial use, no
attribution required), the same library as ../xianxia-hit-sfx-2026-12-01/
(see its sonniss-manifest.json). sonniss/ is git-ignored there; when this
worktree has no copy, point SONNISS_DIR at a folder that has it. The source
recording is only read, never modified.
"""
import os, subprocess, sys, wave, json, shutil, hashlib
import numpy as np

SR = 44100
HERE = os.path.dirname(os.path.abspath(__file__))
SONNISS = os.environ.get('SONNISS_DIR') or os.path.join(HERE, '../xianxia-hit-sfx-2026-12-01/sonniss')
SOURCE = 'Soundopolis - Blades/Machete_Hit_Ring_Fienup_001.wav'
RUNTIME = os.path.normpath(os.path.join(HERE, '../../cocos-pilot/assets/resources/tower-skill-fx'))

# 第三次敲击（源文件 3.48 s）的长余音：3.85 kHz + 3.35 kHz 两个金属泛音。
# 从 3.53 s 起取，跳过 3.48 s 的敲击"当"声，只留"嗡～"的剑鸣。
CUT = (3.53, 4.23)       # 源秒数，0.70 s
FADE_IN = .012           # 快起音，裂开那一帧就响
FADE_OUT = .30
SUSTAIN_DB_PER_S = 30.0  # 抵消一半自然衰减，让余音撑满约 0.6 s
SUSTAIN_CAP_DB = 12.0
TREMOLO_HZ = 22.0        # 颤动：嗡嗡的振感
TREMOLO_DEPTH = .3
PEAK_DB = -1.0


def load():
    cmd = ['ffmpeg', '-v', 'error', '-i', os.path.join(SONNISS, SOURCE), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-']
    return np.frombuffer(subprocess.run(cmd, capture_output=True, check=True).stdout, np.float32).astype(np.float64)


def build():
    x = load()[int(CUT[0] * SR):int(CUT[1] * SR)].copy()
    t = np.arange(len(x)) / SR
    x *= 10 ** (np.minimum(SUSTAIN_DB_PER_S * t, SUSTAIN_CAP_DB) / 20)
    x *= 1 - TREMOLO_DEPTH * .5 * (1 - np.cos(2 * np.pi * TREMOLO_HZ * t))
    a = int(FADE_IN * SR); x[:a] *= np.linspace(0, 1, a)
    f = int(FADE_OUT * SR); x[-f:] *= np.linspace(1, 0, f) ** 2
    return x * 10 ** (PEAK_DB / 20) / (np.abs(x).max() + 1e-12)


def write(path, y):
    with wave.open(path, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(y, -1, 1) * 32767).astype('<i2').tobytes())


def main():
    out = os.path.join(HERE, 'out'); os.makedirs(out, exist_ok=True)
    p = os.path.join(out, 'hit-rift.wav'); write(p, build())
    meta = {'hit-rift': {'source': 'sonniss/' + SOURCE, 'license': 'Sonniss GDC Game Audio Bundle: royalty-free, commercial use, no attribution',
                         'cut': list(CUT), 'fade_in': FADE_IN, 'fade_out': FADE_OUT, 'sustain_db_per_s': SUSTAIN_DB_PER_S,
                         'sustain_cap_db': SUSTAIN_CAP_DB, 'tremolo_hz': TREMOLO_HZ, 'tremolo_depth': TREMOLO_DEPTH, 'peak_db': PEAK_DB,
                         'sample_rate': SR, 'duration': round((CUT[1] - CUT[0]), 3),
                         'sha256': hashlib.sha256(open(p, 'rb').read()).hexdigest()}}
    json.dump(meta, open(os.path.join(out, 'meta.json'), 'w'), indent=1, ensure_ascii=False)
    print(json.dumps(meta, ensure_ascii=False))
    if '--install' in sys.argv:
        dst = os.path.join(RUNTIME, 'hit-rift.wav'); shutil.copyfile(p, dst); print('installed', dst)


if __name__ == '__main__':
    main()
