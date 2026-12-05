# 剑破虚空裂隙嗡鸣（2026-12-05）
打击感精修第二批（审计建议 6）：剑破虚空的裂隙完全张开（出招线第 0.78 秒）时，线上每个被命中过的目标补一次表现回响，配一声高频颤动的"嗡～"。只用已有录音，没有生成，没有花 Scenario 额度。

## 来源
- 录音：`../xianxia-hit-sfx-2026-12-01/sonniss/Soundopolis - Blades/Machete_Hit_Ring_Fienup_001.wav`。Sonniss GDC Game Audio Bundle，免版税，可商用，无需署名（清单见 `../xianxia-hit-sfx-2026-12-01/sonniss-manifest.json`）。原文件只读，不改不删。
- 该录音是砍刀敲击后的金属长余音。取源文件 3.53–4.23 s 一段（第三次敲击 3.48 s 之后），跳过"当"的敲击声，只留 3.85 kHz 与 3.35 kHz 两个金属泛音的余鸣。

## 处理（`build_rift_sfx.py`）
- 截取 3.53–4.23 s，0.70 s；单声道 44.1 kHz 16 bit，和其他运行时音效一致。
- 起音淡入 12 ms；结尾 0.30 s 平方淡出。
- 抵消一半自然衰减：+30 dB/s，最多 +12 dB，让余鸣撑到约 0.55 s。
- 22 Hz、深度 0.3 的颤音，给出"嗡嗡"的振感。
- 峰值归一到 -1 dBFS。游戏内音量在 `cocos-pilot/assets/scripts/TowerHitImpact.ts` 的 `VOLUME['hit-rift']=.5`。
- 运行：`SONNISS_DIR=<含 sonniss 录音的目录> python3 -B build_rift_sfx.py --install`。`sonniss/` 在 git 中被忽略；worktree 里没有时用 `SONNISS_DIR` 指到有录音的那份。产物写到 `out/hit-rift.wav`（参数与 sha256 在 `out/meta.json`），`--install` 复制到 `cocos-pilot/assets/resources/tower-skill-fx/hit-rift.wav`。

## 测量（`../xianxia-hit-sfx-2026-12-01/analyze.py` 的 events/centroid）
| 文件 | 时长（-30 dB 内） | 起音到峰值 | 频谱重心 |
|---|---|---|---|
| out/hit-rift.wav | 0.54 s | 85 ms（12 ms 起声） | 4862 Hz |

## 也看过但没选
- `../xianxia-hit-feel-2026-11-09/candidates/jinghong-ring-tail.wav`（Vrymaa 拔剑录音余音，0.43 s，6.4 kHz）：数值合适，但 2026-11-09 第七版惊鸿剑鸣用户已评"不满意"，不复用。
- `jinghong-ring.wav` / `preview-ring-v3.wav`：程序合成，用户评"像叮"。
- `jinghong-ring-rec.wav`：开头有摩擦声（用户已否）。
- Sonniss `Knife_Sword_Shing`、`Power Up ... Shimmer`、`GLASMvmt ... Glass`：噪声成分高（谱平坦度 0.35–0.64），不是持续的单音嗡鸣。
- `../xianxia-formation-sfx-2026-12-04/freesound/` 全是雷、火、石头摩擦，没有金属嗡鸣。
- 现有运行时音效都是 0.1–0.45 s 的砍中/挥剑声，或雷火、石磨，没有这类余鸣。
