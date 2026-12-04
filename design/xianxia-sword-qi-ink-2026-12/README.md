# 剑气流技能特效水墨统一（2026-12）

## 用户决定

原话：“现在剑气流的几个技能的效果（颜色和风格都不一致），需要调整的一致，我觉得双月斩和流云斩技能效果的颜色和风格最满意，有点像水墨风，我需要你优化其他几个剑气流的风格”。

确认后的范围（`.agents/tasks/sword-qi-ink-vfx/survey.md`）：
- 第一组：玄月斩 `sj_moon`、逐月斩 `sj_moon_triple`（逐月斩选 A：复用双月斩白刃加墨影）。
- 第二组：剑罡爆裂 `sj_gate`、分光连斩 `sj_shadow`。
- 四个技能的命中闪光色 `HIT_TINT` 统一到参考色。
- 不改：流云斩 `sj_arc`、双月斩 `sj_cross`（参考），剑破虚空 `sj_line`、一剑开天 `evo_tiandi`（本次不做）。
- 只改表现，伤害、判定、时序、冷却不变。不用 Scenario 额度，全部本地派生。

## 色板

| 名称 | RGB | 用途 |
|---|---|---|
| 纸白 | `239,245,250` | 主体亮线、刀口芯 |
| 白芯 | `244,245,253` | 实心小填充（剑芒、命中核、爆裂星芒） |
| 钢蓝晕 | `145,192,232` | 宽柔光、内晕、剑身暗面 |
| 钢蓝 | `119,158,192` | 外缘晕、过渡层、地面剑印、残影 |
| 淡墨 | `58,78,94` | 细碎墨丝、裂纹、剑格（原黄色护手） |
| 墨影 | `22,33,41` | 素材里烘焙的墨影底层、爆裂碎裂底 |

## 新运行图

全部由 `derive.py` 生成（`python3 design/xianxia-sword-qi-ink-2026-12/derive.py`，结果确定，可重复运行；数值见 `derive-report.json`）。调色算法同 `design/xianxia-skill-polish-2026-11-30/grade.py` 的 `grade()`：按饱和度加权把色相拉向 208°，饱和度乘系数，alpha 不动。

| 新图 | 来源 | 处理 | 平均饱和度（alpha>8） |
|---|---|---|---|
| `sword-qi-moon-sweep-v4.png` 1024² | `sword-qi-moon-sweep-v3.png` | grade(208, ×0.45)；垫淡墨影：alpha 膨胀 6px、模糊 4px、平移 (−10,−8)，墨影色，alpha×0.40 | 0.394 → 0.265 |
| `sword-qi-crescent-ink-diagonal-v1.png` 512² | 双月斩 `cross-layered-rear-v12.png`，拟合 `sword-qi-crescent-ice-diagonal-v2` | 旋转 −11°，sx 0.44，sy 0.32；IoU 0.618，刀锋前沿差 +6px | 0.412 → 0.377 |
| `sword-qi-crescent-ink-sweep-v1.png` 512² | 同上，拟合 `…-ice-sweep-v2` | 旋转 −2°，sx 0.44，sy 0.21；IoU 0.593，前沿差 +5px | 0.411 → 0.378 |
| `sword-qi-crescent-ink-down-v1.png` 512² | 同上，拟合 `…-ice-down-v2` | 旋转 −12°，sx 0.45，sy 0.45；IoU 0.602，前沿差 +4px | 0.411 → 0.377 |
| `sword-shadow-ink-v1.png` 544×320 | `sword-shadow-luminous-v1.png` | 主剑行、柔光行 grade(208, ×0.45)；残影行 grade(208, ×0.5) 后与钢蓝按 0.55 混合 | 0.213 → 三行 0.087 / 0.232 / 0.121 |

逐月斩三张保留旧图的 512² 画布和刀锋前沿位置，所以 `SwordQiArt.ts` `SPECS` 的锚点和 `span` 不变，画面与判定线段 `swordQiSegments` 仍对齐。拟合用仿射（旋转 −35°..35°，sx 0.25..0.75，sy 0.15..0.75，平移按质心对齐后 ±12px），先 1/4 分辨率粗搜再全分辨率精搜，平移与缩放联合搜索。sy 下限从计划的 0.25 放到 0.15，因为扫斩姿态目标高度只有 177px（需要 sy 0.21）。逐月斩三张的饱和度与双月斩底层本身一致（0.37，来自墨影里的冷色暗部），亮部为纸白。

每张新图的 `.meta` 由对应源图 `.meta` 复制，uuid 换成由文件名派生的固定 uuid5，`displayName` 换成新文件名。预览：`preview-group1.png`（玄月斩、逐月斩三姿态，左旧右新）、`preview-group2.png`（分光连斩图集）。

原图和历次版本全部保留，没有覆盖或删除任何已有 PNG。生成 0、上传 0、费用 0 CU。

## 代码改色

| 位置 | 旧色 | 新色 |
|---|---|---|
| `SwordQiArt.ts` 素材路径 | `sword-qi-moon-sweep-v3`、`sword-qi-crescent-ice-*-v2` | `sword-qi-moon-sweep-v4`、`sword-qi-crescent-ink-*-v1` |
| `SwordQiArt.ts` 玄月斩残影 | 原图色 `255,255,255` | 钢蓝（主锋仍为 `255,255,255`，每帧显式写 rgb） |
| `TowerSkillEffects.ts` `moonSweep` 内晕 | `150,212,240` | 钢蓝晕 |
| `moonSweep` 亮边两层 | `150,212,240` / `238,250,255` | 钢蓝 / 纸白 |
| `moonSweep` 收尾碎光 | `226,244,255` / `200,230,255` | 纸白 / 钢蓝晕 |
| `moonScar` | `150,212,240` / `238,250,255` | 钢蓝 / 纸白 |
| `SwordBurstArt.ts`（当前剑罡爆裂） 蓄力裂纹 | `98,221,255` + `255,255,255` | 钢蓝 + 纸白 |
| `SwordBurstArt.ts` 碎裂底 / 内层 | `23,61,80` / `186,242,255` | 墨影 / 钢蓝晕 |
| `SwordBurstArt.ts` 星芒、弧线、碎屑、命中线 | `255,255,250`、`225,250,255`、`225,246,255`、`240,252,255` | 白芯、纸白、纸白、纸白 |
| `SwordBurstArt.ts` 短剑：尾影 / 剑身 / 暗面 / 剑格 / 剑柄 | `232,246,255` / `255,255,255` / `217,230,237` / `255,255,255` / `245,250,255` | 钢蓝晕 / 白芯 / 钢蓝晕 / 淡墨 / 纸白 |
| `TowerSkillEffects.ts` `drawGateAftershocks`（旧成长版本的剑罡爆裂） | `112,221,240`、`233,255,250`、`178,224,244`、`134,233,255`、`242,255,250`、`255,231,176`、`171,231,237`、`235,252,246` | 钢蓝、纸白、钢蓝晕、钢蓝、白芯、淡墨、淡墨、纸白 |
| `TowerSkillEffects.ts` `item()` gate 回退 | `166,194,242` / `184,202,247` | 钢蓝晕 / 钢蓝 |
| `SwordShadowArt.ts` 图集 | `sword-shadow-luminous-v1` | `sword-shadow-ink-v1` |
| `SwordShadowArt.ts` `line()` | 淡紫 `207,201,255` / 冰白 `243,255,255` | `tone`：钢蓝（地面剑印、宽柔线）、淡墨（飘散细丝）、纸白（亮线） |
| `TowerSkillEffects.ts` `drawShadowHits` | `199,222,255`、`247,255,255`、`246,255,255`、碎片 `217,209,255` / `243,255,255` | 钢蓝晕、纸白、白芯、钢蓝晕 / 纸白 |
| `TowerSkillEffects.ts` `shadow()` 回退、`item()` shadow 区 | `207,201,255`、`164,187,240` | 钢蓝、钢蓝 |
| `js/xianxia/TowerHitFeedback.js` `HIT_TINT` | `sj_moon [160,204,240]`、`sj_moon_triple [136,186,238]`、`sj_shadow [195,186,250]`、`sj_gate [222,236,250]` | `[184,214,238]`、`[176,206,234]`、`[182,212,236]`、`[190,220,240]`（流云斩 `[196,226,242]` 与双月斩 `[168,200,230]` 之间） |

说明：计划里只列了 `drawGateAftershocks`，但当前成长版本（`growthVersion===1`）的剑罡爆裂由 `js/xianxia/TowerSwordBurst.js` 产生 `sword_burst*` 效果，画面在 `SwordBurstArt.ts`；`drawGateAftershocks` 只服务旧版本 `gate` 效果。两处都已改色，双月斩、分光连斩触发时外观相同。命中由 `sword_burst` 映射到 `sj_gate` 的命中色。

## 验证

- `npm test` 2432/2432 通过（基线 2430，新增玄月斩残影色、剑气流命中色区间 2 条）。
- `npm run cocos:sync` 后无差异；`npm run cocos:build`（web-mobile）成功。
- 实机截图（真实 web 构建，训练场，1280×720 与 844×390）：`docs/xianxia/reports/sword-qi-ink-vfx/`，见该目录 README。流云斩、双月斩、剑破虚空、一剑开天的修改后帧与修改前逐像素相同（排除顶部计时 HUD 与前两帧载入画面）。

## 第二批：剑破虚空、一剑开天（2026-12）
用户原话：“接着优化剑气流的其他技能”。方向沿用 `.agents/tasks/sword-qi-ink-vfx/survey.md` 第 4 节：剑破虚空剑体光晕改钢蓝，裂隙黑芯保留为墨痕、电蓝边改灰白/钢蓝并羽化；一剑开天巨剑本体不改，剑光序列与余光改纸白加钢蓝，余光底部加淡墨，程序扫光改钢蓝；两者命中色进参考区间。只改表现，伤害、判定、时序、冷却不变。0 CU，没有新静态图需求（裂隙本地调色后已不像闪电，未启用“水墨裂痕”出图备选）。
### 共用检查
| 原图 | 使用者 | 处理 |
|---|---|---|
| `tiandi-solid-sword-v2.png` | 一剑开天巨剑、万剑归宗 `ConvergenceArt.ts` | 不改图（已是灰白）；一剑开天只把精灵着色 `225,249,255` 改为纸白 |
| `convergence-ice-aura-v1.png` | 仅一剑开天（万剑归宗用 `convergence-ice-aura-sharp-v2`） | 仍按规则另存新版本 `tiandi-ink-aura-v1.png`，原图不动 |
| `sword-tiandi-v1.png`、`line-sunlight-sword-blue-v3.png`、`line-rift-reference-v1.png` | 仅本技能 | 另存新版本 |
### 新运行图
全部由 `derive_batch2.py` 生成（`python3 -B design/xianxia-sword-qi-ink-2026-12/derive_batch2.py`，复用 `derive.py` 的 `grade()`，结果确定；数值见 `derive-report-batch2.json`，预览 `preview-batch2.png` 左旧右新）。尺寸与原图相同，代码里的尺寸校验、切格与锚点不变。
| 新图 | 来源 | 处理 | 平均饱和度（alpha>8） |
|---|---|---|---|
| `line-sunlight-sword-ink-v1.png` 1376×320 | `line-sunlight-sword-blue-v3.png` | grade(208, ×0.40) | 0.690 → 0.276 |
| `line-rift-ink-v1.png` 816×344 | `line-rift-reference-v1.png` | 暗部（明度 30–90 渐变）改墨影 `22,33,41`、柔化 1.2px；其余 grade(208, ×0.30)、外晕 alpha×0.75、预乘高斯模糊 3px 羽化，垫在墨芯下 | 0.801 → 0.294 |
| `sword-tiandi-ink-v1.png` 4096×768（4×4） | `sword-tiandi-v1.png` | grade(208, ×0.35) | 0.412 → 0.144 |
| `tiandi-ink-aura-v1.png` 1024×384 | `convergence-ice-aura-v1.png` | grade(208, ×0.30, 明度×0.97)；底部淡墨：alpha 膨胀 4px、模糊 6px、下移 10px，墨影色，alpha×0.30 | 0.806 → 0.298 |
`.meta` 同第一批做法（复制源 `.meta`，uuid5 由文件名派生）。原图和历次版本全部保留。生成 0、上传 0、费用 0 CU。
### 代码改色
| 位置 | 旧 | 新 |
|---|---|---|
| `SwordLineArt.ts` 素材路径 | `line-sunlight-sword-blue-v3`、`line-rift-reference-v1` | `line-sunlight-sword-ink-v1`、`line-rift-ink-v1` |
| `SwordLineArt.ts` 命中碎芒 | `236,255,255` / `150,230,255` | 纸白 / 钢蓝晕 |
| `SwordTiandiArt.ts` 素材路径 | `sword-tiandi-v1`、`convergence-ice-aura-v1` | `sword-tiandi-ink-v1`、`tiandi-ink-aura-v1` |
| `SwordTiandiArt.ts` 巨剑着色 | `225,249,255` | 纸白 |
| `SwordTiandiArt.ts` 下劈扫光 | `64,174,255` | 钢蓝晕 `145,192,232` |
| `SwordTiandiArt.ts` 落地冲击 | `235,255,255` / `132,219,248` | 纸白 / 钢蓝晕 |
| `TowerSkillEffects.ts` `tiandi_windup` 蓄力线 / 剑印 | `188,230,245` / `211,236,241` | 钢蓝晕 / 纸白 |
| `HIT_TINT` | `sj_line [140,202,246]`、`evo_tiandi [170,220,252]` | `[178,210,236]`、`[188,218,240]` |
### 验证
见 `docs/xianxia/reports/sword-qi-ink-vfx-batch2/README.md`。
## 剑修水墨统一 第一批：御剑尾流（2026-12）
依据 `docs/xianxia/sect-tower-v1/95-skill-vfx-style-rules.md` 御剑流（黑白混色尾流）与周天剑阵（墨环配水蓝），范围为御剑术、御剑飞行、惊鸿剑、万剑归宗、周天剑阵。只改表现，0 CU。
### 共用检查
| 原图 | 使用者 | 处理 |
|---|---|---|
| `orbit-sword-v1.png` | 御剑术、周天剑阵、青莲剑旋 | 不改（剑身金属本色） |
| `tiandi-solid-sword-v2.png` | 万剑归宗、一剑开天 | 不改 |
| `convergence-ice-aura-sharp-v2.png`、`convergence-gold-sword-v2.png` | 仅万剑归宗 | 另存新版本 |
| `flight-stream-v3.png` | 仅 `FlightStreamArt`（2026-11-01 起未渲染） | 另存新版本 |
| `jianxin-aura-v1.png` | 已退役的周天剑域地环、剑心 | 不改 |
### 新运行图
由 `derive_yujian.py` 生成（`python3 -B design/xianxia-sword-qi-ink-2026-12/derive_yujian.py`，复用 `derive.py` 的 `grade()`，结果确定；数值见 `derive-report-yujian.json`，预览 `preview-yujian.png` 左旧右新）。尺寸与布局同原图。黑白混色尾流做法：按横向位置（左尾右尖）把 RGB 混向中墨 `58,78,94`，尾端 alpha 乘横向拉长的干笔噪声（飞白），再垫一层淡墨影。
| 新图 | 来源 | 处理 | 平均饱和度 / 黑白灰占比（alpha 加权，饱和度 ≤ 0.25） |
|---|---|---|---|
| `flight-stream-ink-v1.png` 4096×1152（8×4） | `flight-stream-v3.png` | grade(208, ×0.12)；每格 u<0.55 混墨（最多 0.75），u<0.45 飞白（最多 0.85）；淡墨影膨胀 4px、模糊 6px、alpha×0.35 | 0.485 → 0.188 / 22% → 92% |
| `convergence-ink-aura-v1.png` 1024×384 | `convergence-ice-aura-sharp-v2.png` | grade(208, ×0.15, 明度×0.95)；u<0.6 混墨（最多 0.7），飞白同上；淡墨影 alpha×0.30 | 0.832 → 0.223 / 6% → 93% |
| `convergence-steel-sword-v1.png` 1280×224 | `convergence-gold-sword-v2.png` | grade(208, ×0.25)，金黄变钢灰，纹样不变 | 0.223 → 0.054 / 81% → 100% |
`.meta` 同前两批做法。原图和历次版本全部保留。生成 0、上传 0、费用 0 CU。
### 代码改色
| 位置 | 旧 | 新 |
|---|---|---|
| `TowerProjectileArt.ts` 御剑术尾流三层 | `109,214,240` 宽辉光 / 亮边，`237,255,255` 芯 | 中墨 `58,78,94` 宽晕（衰减最慢，尾端固定断口）/ 钢蓝 `145,192,232` 淡边 / 纸白 `239,245,250` 芯（衰减最快）；宽度向尾端收尖 |
| `TowerProjectileArt.ts` 资源缺失时的几何剑 | `150,230,243` 等御剑青 | 钢灰剑身、纸白刃线、钢蓝剑格、中墨剑柄 |
| `FlightStreamArt.ts` 素材 | `flight-stream-v3` | `flight-stream-ink-v1`（类目前未被调用） |
| `JinghongSwordArt.ts` | `GLOW 109,224,248`、`CORE 237,255,255` | 剑身两侧浓墨/中墨晕；瞄准线钢蓝；冲刺残影为中墨笔触加纸白短芯；剑痕中墨、钢蓝、纸白三层 |
| `ConvergenceArt.ts` 素材 | `convergence-gold-sword-v2`、`convergence-ice-aura-sharp-v2` | `convergence-steel-sword-v1`、`convergence-ink-aura-v1` |
| `ConvergenceArt.ts` 主剑 / 其余剑 | 全部剑带冰蓝剑芒和 `170,238,255` 尾线 | 主剑（每 3 把第 1 把主层、出击剑、收束剑）带剑芒与中墨加纸白尾线；其余剑不带剑芒、透明度 60%、剑后一道中墨短痕 |
| `ConvergenceArt.ts` 阵纹双环 | `141,224,247` 细圈加等长刻度 | 48 段墨环（宽度、浓淡随固定噪声变化，有断口）加纸白断续边、收尖刻度 |
| `ConvergenceArt.ts` 出击线、收束线、命中圈 | `162,237,255`、金 `255,221,141`、`255,252,232`、`191,246,255`、`255,225,160`，终段白色放射线 | 中墨/浓墨晕加纸白；命中圈墨晕加纸白（收束）或钢蓝；终段墨点、白点交替 |
| `OrbitSwordArt.ts` 周天剑阵尾迹 | `109,224,248` 宽辉光 / 亮边，`237,255,255` 芯，`145,226,244` | 中墨宽晕 / 水蓝 `111,159,192` 边 / 纸白芯 |
| `TowerSkillEffects.ts` 周天剑阵内圈 | `145,220,228` 单像素圆 | 36 段墨环，粗细 2–5.5px、浓淡随固定噪声变化，断续处点缀水蓝 |
| `HIT_TINT` | `sj_yujian [160,214,236]`、`sj_jinghong [176,234,240]`、`evo_wanjian [156,210,246]`、`sj_wanjian [160,222,226]` | `[176,208,234]`、`[186,216,238]`、`[190,220,240]`、`[164,198,222]`（周天剑阵带一点水蓝，饱和度 0.26） |
### 验证
见 `docs/xianxia/reports/skill-vfx-batch1/README.md`。
