# 四象剑阵整阵音效（2026-12-05）
打击感精修第三批（审计建议 10），用户原话“四象音效做”。只用已有录音，没有生成，没有花 Scenario 额度。原文件只读，不改不删。
## 设计
四象是四眼轮转：第 k 次落剑亮起 `(k-1)%4` 号阵眼（与 `SixiangPainter` 一致：朱雀、白虎、玄武、青龙），末跳四眼合鸣。音效跟着画面走：
- 每次落剑提前 0.1 秒（`FORMATION_RAIN_LEAD`）播亮起阵眼的元素声，冲击点在片头 0.1 秒，正好落在伤害帧。
- 末跳播 `sixiang-finale`（四种元素同落 + 低频冲击 + 大空间余响）。
- 没有循环底噪，和两仪的石磨、雷火的雷声区分开。怪物命中仍有原来的落剑声 / 末击重击声。
- 逻辑：`js/xianxia/TowerHitFeedback.js` 的 `formationCues`（`z.formId==='evo_sixiang'`）；播放：`cocos-pilot/assets/scripts/TowerHitImpact.ts`（暂停时不补播）。
## 来源
| 运行时文件 | 层 | 录音 | 截取（源秒数） |
|---|---|---|---|
| sixiang-zhuque.wav（朱雀·火） | 火焰低吼峰值 + 火光爆闪 | Sonniss ESM Elemental `FIREWhsh_Whoosh Fire Deep Growl Monster Saturated Crisp 03`；Freesound CC0 539972 Za-Games “Fire Burst Flash” | .635–1.055；0–.30（-7 dB） |
| sixiang-baihu.wav（白虎·金） | 出鞘“铮” | Sonniss Soundopolis `Knife_Sword_Shing_Fienup_001`，高通 1200 Hz | .095–.495 |
| sixiang-xuanwu.wav（玄武·水） | 深水沉没冲击 | Sonniss ESM Elemental `WATRImpt_Impact Water Deep Submerge Bubble Drown Ship Hit 05`，低通 3200 Hz | 0–.45 |
| sixiang-qinglong.wav（青龙·木） | 木杖破风 + 轻木击 | Sonniss SoundBits `Whoosh_Rod_Pole_022`；AudioVille `WOODEN SWORD HIT-11.M`（高通 900，-12 dB） | .13–.53；.062–.162 |
| sixiang-finale.wav（合鸣） | 上面四种 + 大空间 + 低频 | 另加 Glitchedtones `Impact - Large Space 02`（.12–1.07）、`Impact - Dark Bass 05`（低通 300，-6 dB） | |
Sonniss GDC Game Audio Bundle：免版税、可商用、无需署名，清单见 `../xianxia-hit-sfx-2026-12-01/sonniss-manifest.json`。Freesound 539972 已在 `../xianxia-formation-sfx-2026-12-04/freesound-manifest.json`。
## 制作
`SONNISS_DIR=<含 sonniss 录音的目录> python3 -B build_sixiang_sfx.py --install`。`sonniss/` 在 git 中被忽略；worktree 里没有时用 `SONNISS_DIR` 指到主仓库那份。产物在 `out/`（参数、sha256 在 `out/meta.json`），`--install` 复制到 `cocos-pilot/assets/resources/tower-skill-fx/`。单声道 44.1 kHz 16 bit；阵眼声峰值 -2 dBFS，合鸣 -1 dBFS。
游戏内音量（`VOLUME`）：朱雀 .28、白虎 .24、玄武 .3、青龙 .28、合鸣 .5（两仪剑雨 .3、雷火合围 .6）。
## 测量（`../xianxia-hit-sfx-2026-12-01/analyze.py` 的 events/centroid）
| 文件 | 时长 | 峰值位置 | 频谱重心 |
|---|---|---|---|
| sixiang-zhuque | .42 s | .100 s | 4173 Hz |
| sixiang-baihu | .40 s | .100 s | 6411 Hz |
| sixiang-xuanwu | .49 s | .100 s | 1009 Hz |
| sixiang-qinglong | .40 s | .100 s | 2519 Hz |
| sixiang-finale | .95 s | .160 s | 4661 Hz |
四个阵眼的重心从 1 kHz 到 6.4 kHz 错开，轮转时能听出换了一眼。
## 也看过但没选
- ESM `GLASMvmt ... Glass Crystal Fragments`：2 秒长的碎玻璃沙沙声，峰值在 1.5 s，做不成短点缀。
- ESM `ELECMisc ... Electric Tonal`：电声，和九天雷火撞色。
- `../xianxia-formation-sfx-2026-12-04/freesound/` 里的雷、石头摩擦：分别属于雷火和两仪。
