# 剑修技能水墨统一 第一批：御剑尾流 实机截图
依据：`docs/xianxia/sect-tower-v1/95-skill-vfx-style-rules.md`（御剑流、剑阵流周天剑阵），审计 `../skill-vfx-style-audit-2026-12-03/README.md`。
范围：御剑术、御剑飞行、惊鸿剑、万剑归宗、周天剑阵。只改表现，伤害、判定、时序、冷却不变。0 CU。
真实 web 构建（`npm run cocos:build`），本地服务 `http://127.0.0.1:8792/`（工作树根目录），演武场、10 级、面朝右、6 个不动木桩。修改前构建基于 `fba80f32`（`.agents/tasks/sword-qi-ink-vfx-batch2/batch1-base.txt`）。
| 目录 / 文件 | 内容 |
|---|---|
| `before/`、`before-844x390/` | 修改前，10 个 tag 各 9 帧（0.10–2.60 s），`report.json` PASS、errors 为空 |
| `after/`、`after-844x390/` | 修改后，同上 |
| `compare/side-by-side-<tag>-<视口>.png` | 上排修改前、下排修改后；左两格为流云斩、双月斩 0.45 s 参考，右四格为该技能关键帧 |
| `compare/closeup-<视口>.png` | 画面中部放大：每个改动技能一行，左两格修改前、右两格修改后 |
| `pixel-check-*.json` | 不改的技能（流云斩、双月斩、玄月斩、逐月斩、两仪剑阵）前后逐像素对比 |
| `cyan-check-*.json` | 改动技能所有帧的亮青像素合计（色相 170–230°、饱和度 > 0.45、明度 > 0.55，去掉 HUD） |
命令：
```
OUT=before node docs/xianxia/reports/skill-vfx-batch1/capture.cjs                  # 修改前构建
OUT=before-844x390 VIEWPORT=844x390 node docs/xianxia/reports/skill-vfx-batch1/capture.cjs
OUT=after node docs/xianxia/reports/skill-vfx-batch1/capture.cjs                   # 修改后构建
OUT=after-844x390 VIEWPORT=844x390 node docs/xianxia/reports/skill-vfx-batch1/capture.cjs
python3 -B docs/xianxia/reports/skill-vfx-batch1/compare.py --before before --after after --out compare --suffix 1280x720
python3 -B docs/xianxia/reports/skill-vfx-batch1/compare.py --before before-844x390 --after after-844x390 --out compare --suffix 844x390
python3 -B docs/xianxia/reports/skill-vfx-batch1/pixel_check.py before after
python3 -B docs/xianxia/reports/skill-vfx-batch1/pixel_check.py before-844x390 after-844x390
python3 -B docs/xianxia/reports/skill-vfx-batch1/cyan_check.py before after
python3 -B docs/xianxia/reports/skill-vfx-batch1/cyan_check.py before-844x390 after-844x390
```
## 结论（两种视口相同）
- 御剑术：飞剑尾流从青色细弧改为黑白混色：纸白芯在剑后、比墨先淡出，外侧是中墨宽晕，尾端变成淡墨并按固定断口断续（飞白），中间只有一层很淡的钢蓝边；尾流向尾端收尖。剑身仍是 `orbit-sword-v1` 的金属本色。
- 惊鸿剑：剑身两侧的青色辉光改成淡墨晕；显形瞄准线为淡钢蓝；冲刺速度残影改为墨色笔触（剑后最宽、向后收尖）加一段纸白短芯；剑痕为中墨外晕、钢蓝细边、纸白芯。
- 万剑归宗：冰蓝剑芒改为墨白剑芒，只在主剑上显示（每 3 把中的第 1 把主层，18 把时为 6 把；出击剑和收束剑都算主剑），其余剑不带剑芒，透明度降到 60%，剑后只留一道淡墨短痕。阵纹双环从细青圈改为粗细、浓淡变化并有断口的墨环，配纸白断续边和收尖刻度。出击线为墨晕加纸白；收束一剑从金色改为钢灰 `convergence-steel-sword-v1`，终段光线为宽墨晕上叠纸白，命中圈为墨晕加纸白圈，放射星芒改为墨点、白点交替。
- 周天剑阵：飞剑尾迹从御剑青改为中墨宽晕、水蓝边、纸白芯；脚下细青圈改为粗细、浓淡变化的墨环，断续处点缀水蓝。
- 亮青像素：修改后五个技能都降到同一基线（1280×720 每个 tag 9504–9523，844×390 每个 4176–4184），这个基线是人物衣服和界面的固定蓝色，与技能无关。修改前万剑归宗 43903、周天剑阵 12384、惊鸿剑 11748。
- 不改的技能：5 个 tag 共 40 帧/视口，前后只有顶部计时 HUD 框不同（1280×720：x 1069–1093、y 25–43；844×390：x 705–721、y 16–29）。0.10 s 一格多数仍是载入画面，不计入。
- 敌方预警：怪物投射物（`TowerProjectileArt.monsterProjectile`）和怪物、Boss 预警的代码与颜色都没有改。
## 御剑飞行
- 截图改为人物持续向左移动（`sj_yujian_flight`，每步写入移动输入），确实进入踏剑状态。画面里只有脚下的流泉剑（`FlightSwordArt`，金属本色），没有尾流，修改前后一样。
- 原因：2026-11-01 用户要求“先移除明显尾流”（`design/xianxia-flight-stance-2026-11-01/README.md`），从那时起 `TowerView` 不再调用 `FlightStreamArt`。本批没有重新启用它，因为那会改变用户已经确认的效果。
- 已按规则本地做好墨白版 `flight-stream-ink-v1.png`，`FlightStreamArt` 改为加载它；如果以后要恢复尾流，用的就是黑白混色版本，不会再出现青色。是否恢复由用户决定。
