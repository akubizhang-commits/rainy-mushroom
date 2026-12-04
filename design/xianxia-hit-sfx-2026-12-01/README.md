# 剑招音效（2026-12-01 起，2026-12-04 接入）

用户反馈旧版技能音效"像打飞机"（2026-11-11 程序合成的音调扫频）。本目录用真实录音重做：挥剑、破空、砍中。

- 来源：`sonniss/`，Sonniss GDC Game Audio Bundle（免版税，可商用，无需署名）。原始录音不改、不删；`sonniss/` 体积大，已在 `.gitignore` 中排除，清单见 `sonniss-manifest.json`。
- 旧版合成音保留在 `previous-synth-2026-11-11/`。
- 合成脚本：`python3 build_sfx.py`（产物到 `out/`），`--install` 复制到 `cocos-pilot/assets/resources/tower-skill-fx/`。每个音效由哪些录音、哪一段、多少增益叠成，都写在脚本的 `SWINGS` / `HITS` 表里。
- 试听：浏览器打开 `preview.html`（需经本地服务器，如 `python3 -m http.server` 后访问），含按真实出刀时刻排列的连招。

## 游戏内映射

出刀（`swingCues`，`js/xianxia/TowerHitFeedback.js`）：按 `castActionTiming` 的真实出刀时刻提前 lead 秒播放。
- 快斩 A/B/C 轮换：普攻、逐月斩、流云斩
- 月牙宽斩：玄月斩、双月斩（两刀各一声）
- 破空：剑破虚空、一剑开天（只第一刀）
- 飞剑出鞘：御剑术、惊鸿剑、万剑归宗（只第一刀）
- 阵法类（两仪、三才、四象、九天雷火、万剑诀环绕、无我）不加出刀声，保持原有命中音。

命中音槽位不变（slash/crescent/stab/graze/drop/heavy），只换录音。音量在 `cocos-pilot/assets/scripts/TowerHitImpact.ts` 的 `VOLUME`。
