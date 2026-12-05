# 打击感精修第三批：重击顿帧、四象整阵音效（2026-12-05）
审计建议 4、10。用户原话：“照建议，剑破虚空落在裂缝，四象音效做”。只改表现：伤害、命中判定、时序、冷却都没动。代码提交 e50ec4df、db1b65cc。
## 改了什么
| 项目 | 修改前 | 修改后 |
|---|---|---|
| 一剑开天 顿帧 | 无 | 唯一一击的命中帧在画面上停 4 帧（0.066 s），之后一次追上 |
| 剑破虚空 顿帧 | 无 | 裂隙完全张开的回响帧（出招线第 0.78 秒，实测 1.133 s）停 3 帧（0.05 s）；三刀本身不停 |
| 四象剑阵 音效 | 只有命中落剑声 | 每次落剑提前 0.1 秒播亮起阵眼的元素声（朱雀火、白虎金、玄武水、青龙木轮转），末跳播四眼合鸣 `sixiang-finale`；无循环底噪 |
- 顿帧只让 `TowerView.draw()` 跳过绘制（`TowerHitImpact.frozen(s)`），屏幕保留命中那一帧；模拟、伤害、判定、时间照常推进。暂停、菜单、结算、时间回退和“减少动态”下都不停。其余技能（含剑阵）没有顿帧。
- 秒数按 60 帧算：命中帧本身算第 1 帧，之后再停 3 帧 / 2 帧（`frozen` 留 4 ms 余量，避免浮点误差多停或少停一帧）。
- 四象音效来源、处理参数、频谱测量见 `design/xianxia-sixiang-sfx-2026-12-05/README.md`。全部取自已有 Sonniss / Freesound CC0 录音，没有用 Scenario。
## 逐帧核对（strip-check.txt，两种视口相同）
| 技能 | 命中帧 | 顿住的帧（命中后） | 与命中帧相同 | 顿帧结束后 |
|---|---|---|---|---|
| 一剑开天 | 0.450 s | +1、+2、+3 | 是 | +4 起与不顿帧版本逐像素相同 |
| 剑破虚空裂隙 | 1.133 s | +1、+2 | 是 | +3 起与不顿帧版本逐像素相同 |
不顿帧版本（`stop-seq-before*`，`NOSTOP=1`）与第二批截图逐像素相同（命中帧、+2 帧、裂隙 1.13/1.15 s）。
四象音效（两种视口相同）：0.85 s 朱雀起，每 0.5 秒一声，按朱雀、白虎、玄武、青龙轮转，共 15 声；8.35 s 合鸣，落在 8.45 s 末跳前 0.1 秒。
## 截图方法的说明
`capture.cjs` 复制自第二批，加了两处：
- `NOSTOP=1`：把页面里的 `hitImpact.frozen` 换成恒 false，用同一构建拍出不顿帧的对照。
- 截图时模拟处于暂停状态，引擎每帧的 `update()` 会以 paused 状态重画，盖掉顿住的画面。真实游戏里顿帧期间是 playing，`draw()` 直接返回。所以上一步被顿住时，截图等待期间也不重画。没有顿住时行为和第二批完全一样。
- 时间线每帧多记了 `frozen`。
## 验证
- `node --test tests/tower-hit-feedback.test.mjs tests/tower-hit-art.test.mjs tests/xianxia-tower-host-tools.test.mjs`：239 通过。`npm test`：2465 通过，0 失败。
- `npm run cocos:sync` 提交后再跑一次无差异；`npm run cocos:build` 成功。
- `OUT=after node capture.cjs`、`OUT=after-844x390 VIEWPORT=844x390 node capture.cjs`：report.json PASS，无页面错误。之后 evo_sixiang（db1b65cc 修好剩余跳数后）、evo_tiandi 与 sj_line（加了截图等待期间不重画）单独重拍，结果合并进 report.json。
- 逐帧序列：`SKILLS='["evo_tiandi","sj_line"]' TIMES='[0.4333,…,0.55,1.1166,…,1.2333]' MAXT=1.4 OUT=stop-seq-after[-844x390]`，同参数加 `NOSTOP=1` 输出到 `stop-seq-before[-844x390]`。全部 PASS。
- `python3 -B timeline_check.py ../skill-vfx-hit-feel-batch2/after[-844x390] after[-844x390]`：两种视口 20/20 个 tag 命中列表完全一致；`stop-seq-before` 对 `stop-seq-after` 2/2 一致。
- `python3 -B pixel_check.py ../skill-vfx-hit-feel-batch2/after[-844x390] after[-844x390]`：除 evo_tiandi、sj_line 外，两种视口各 264 帧逐像素相同（四象只加声音，也在相同之列）。evo_tiandi、sj_line 的 29 帧里只有 `evo_tiandi-hit1-p2f`（0.483 s，正处于顿帧）不同。
## 文件
- 对比条：`compare/stop-evo_tiandi-<视口>.png`、`compare/stop-sj_line-<视口>.png`（命中帧 -1 到 +6，上行不顿帧，下行本批，红色标题“停”为顿住的帧）。
- after：`after/`、`after-844x390/`；逐帧序列：`stop-seq-{before,after}[-844x390]/`。
- 脚本：`capture.cjs`（见上）、`compare.py`（本批新写）、`pixel_check.py`（只改 TOUCHED），`timeline_check.py`、`analyze.py`、`sheet.py` 复制自第二批。
## 发现但没改
- 两仪剑阵的剑雨音效 `liangyi-rain-a/b` 只在前一半落剑时播放（实测 16 跳里只有前 8 跳有声）。原因是 `formationCues` 用 `z.pulseIndex < z.ticks` 判断，而 `z.ticks` 是剩余跳数，每跳减 1。四象的新条件已经改用 `z.ticks > 0`；两仪不在本批范围内，没有改。
