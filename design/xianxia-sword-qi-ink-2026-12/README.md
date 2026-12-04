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
## 剑修水墨统一 第二批：剑阵（2026-12）
依据 `docs/xianxia/sect-tower-v1/95-skill-vfx-style-rules.md` 剑阵流，范围为九天雷火、三才、四象；两仪不改。只改表现，0 CU。
### 共用检查
| 原图 | 使用者 | 处理 |
|---|---|---|
| `leihuo-plate-v2`、`leihuo-fire-v2`、`leihuo-bolt-v2`、`leihuo-flame-v1` | 仅九天雷火 | 另存新版本 |
| `leihuo-glow-v1`（白色软光） | 仅九天雷火 | 不改，代码着色 |
| `orbit-sword-v1` | 御剑术、周天剑阵、九天雷火落剑 | 不改（代码染色改为纸白/钢灰） |
| `sancai-triad-v2` | 仅三才 | 另存新版本 |
| `liangyi-pure-white-v1`（三才落剑） | 两仪、三才 | 不改（三才代码染色） |
| `sixiang-spirit-seals-v1`、`sixiang-swords-{warm,cool}-v1` | 仅四象 | 另存新版本 |
### 新运行图
由 `derive_formation.py` 生成（`python3 -B design/xianxia-sword-qi-ink-2026-12/derive_formation.py`，结果确定；数值见 `derive-report-formation.json`，预览 `preview-formation.png` 左旧右新，贴在战斗地面色上）。尺寸与布局同原图。
| 新图 | 来源 | 处理 | 平均饱和度 |
|---|---|---|---|
| `leihuo-plate-ink-v1.png` 1024² | `leihuo-plate-v2` | 雷（色相 190–300°）按 smooth(明度, .5, 1)^1.4 从中墨 `58,78,94` 到纸白；火（335–32°）改朱砂 4°、饱和度 ≤ 0.66、明度 ×0.9，暗处混中墨；金（33–70°）改赭金 38°、饱和度 ≤ 0.5；下垫墨纹底（火环内淡墨云 0.30–0.62，阵印环、外环、阵眼环三道断续墨环，最高 alpha 0.82） | 0.441 → 0.311 |
| `leihuo-fire-ink-v1.png`、`leihuo-bolt-ink-v1.png` 512² | `leihuo-fire-v2`、`leihuo-bolt-v2` | 同上调色，不垫墨底 | 0.492 → 0.485、0.375 → 0.051 |
| `leihuo-flame-ink-v1.png` 64×128 | `leihuo-flame-v1` | 改灰度，颜色由代码给 | 0.708 → 0 |
| `sancai-triad-ink-v1.png` 1024² | `sancai-triad-v2` | 天（165–260°）水蓝 205°、饱和度 0.18–0.42；地（320–40°）赭金 38°、0.22–0.42；人（60–164°）石绿 145°、0.18–0.40；低 alpha 辉光 ×0.5–1；垫淡墨描边（膨胀 4px、模糊 5px、×0.5）和三角内淡墨晕染 | 0.261 → 0.311 |
| `sixiang-spirit-seals-ink-v1.png` 1024² | `sixiang-spirit-seals-v1` | 青龙→石绿 145°、玄武→花青 205°，饱和度 ×0.55（≤ 0.42）；朱雀色相向朱砂拉一半、饱和度 ×0.8（≤ 0.7）；白虎不变 | 0.467 → 0.287 |
| `sixiang-swords-ink-{warm,cool}-v1.png` 1088×128 | `sixiang-swords-{warm,cool}-v1` | 同上 | 0.369 → 0.302、0.575 → 0.315 |
`.meta` 同前几批做法（uuid 由新文件名派生）。原图和历次版本全部保留。生成 0、上传 0、费用 0 CU。
### 代码改色
| 位置 | 旧 | 新 |
|---|---|---|
| `QinglianVortexArt.ts` 素材 | `leihuo-plate-v2`、`leihuo-fire-v2`、`leihuo-bolt-v2`、`leihuo-flame-v1` | 对应 ink-v1 |
| `QinglianFormationArt.ts` `LEIHUO_PALETTE` | thunder `176,204,238`、violet `168,174,226`、core `244,247,252`、fire `236,138,84`、gold `240,206,140`、ember `190,84,52` | thunder 钢灰 `200,212,222`、violet 改中墨 `58,78,94`、core 纸白、fire 朱砂 `192,66,50`、gold 赭金 `206,168,98`、ember `140,44,36` |
| `QinglianFormationArt.ts` 地火粒子 / 落点闪光 / 收束闪光 | 白黄→橙 / `236,242,250`+`168,188,232` / `248,238,214` | 朱砂、焰心浅 / 纸白+钢灰 `150,168,184` / `242,232,208`，透明度 ×0.75 |
| `QinglianVortexArt.ts` 层着色 | 火环 `245,214,180`/`240,180,140`、雷纹 `214,226,248`（×0.85）、雷印光 `180,198,236`（×0.7）、阵眼 `206,204,240`、地火底光 `236,146,92`、落剑 `214,226,246`/`246,228,190` | `255,236,228`/`236,206,196`、`236,240,244`（×0.55）、`214,222,230`（×0.45）、赭金 `222,198,150`、朱砂 `196,72,54`、`226,232,238`/`238,226,200` |
| `QinglianVortexArt.ts` 冲击圈、火花 | 浅色填充、白圈、10 道同色放射线；白色火花 | 墨晕圆盘、宽墨环加纸白圈；放射线墨色与钢灰/赭金交替；火花墨白交替 |
| `QinglianVortexArt.ts` 程序阵印（贴图缺失时） | 底 `20,16,40`、雷印 `40,30,90` | 浓墨 `22,33,41` |
| `TowerSancaiMotion.js` `SANCAI_COLORS` | water `132,190,212`、fire `226,140,112`、wood `150,200,138` | 天水蓝 `124,164,192`、地赭金 `206,168,98`、人石绿 `118,168,136`（键名不变） |
| `SancaiFormationArt.ts` | `sancai-triad-v2`；流光/剑气彩色外晕；`240,255,250` 等白 | `sancai-triad-ink-v1`；外晕改浓墨衬底；纸白；备用剑和三角改钢蓝/水蓝 |
| `SixiangFormationArt.ts` 素材 | `sixiang-spirit-seals-v1`、`sixiang-swords-{warm,cool}-v1` | 对应 ink 副本 |
| `SixiangPainter.ts` | `COLORS` `255,91,39`/`235,243,255`/`64,166,255`/`62,229,155`，`WHITE 233,255,254`，`GOLD 255,213,125`，剑身发光阴影用本色（青、蓝） | `198,86,66`/纸白/`120,166,200`/`110,172,134`，纸白，赭金 `214,178,110`，剑身阴影一律浓墨 `22,33,41`×0.6 |
`HIT_TINT` 中 `sj_qinglian [214,226,248]`、`sj_sancai [204,234,212]`、`evo_sixiang [232,216,176]` 饱和度 0.14–0.24，已在剑阵可带本阵辅色的范围内，不改。
### 验证
见 `docs/xianxia/reports/skill-vfx-batch2/README.md`。
## 剑修水墨统一 第三批：点睛与收尾（2026-12）
依据 `docs/xianxia/sect-tower-v1/95-skill-vfx-style-rules.md` 第 2、4、5 条。范围：一剑开天、剑破虚空裂隙、剑罡爆裂、分光连斩；补拍普攻和蚀骨剑意。只改表现，0 CU。
### 新运行图
由 `derive_batch3.py` 生成（`python3 -B design/xianxia-sword-qi-ink-2026-12/derive_batch3.py`，结果确定，可重复运行）。数值见 `derive-report-batch3.json`。预览图 `preview-batch3.png` 上面两行是 v1，下面两行是 v2，都贴在战斗地面色上，每张图另附一行压扁到 1/3 高的版本，接近游戏里的比例。
| 新图 | 来源 | 处理 |
|---|---|---|
| `line-rift-ink-v2.png` 816×344 | `line-rift-ink-v1`（只有剑破虚空在用） | 取 v1 墨芯每列的上下边界。中线用 161px 窗口平滑，半厚封顶 46px 后用 121px 窗口平滑。笔锋包络：前 5% 圆起，(1−t)^0.32 收尖。边缘有 ±3px 低频毛边，t ≥ 0.35 起有横向飞白断丝，尖端外 3 颗墨滴。墨芯浓墨 `22,33,41`，夹少量中墨横纹。外层淡白羽化 `214,226,236`（膨胀 7px、模糊 3px、×0.95），钢蓝外晕 `145,192,232`（模糊 14px、×0.38）。黑白灰占比 0.94 |
`.meta` 由新文件名派生 uuid，做法同前几批。原图和历次版本全部保留。生成 0、上传 0、费用 0 CU。
### 代码改色
| 位置 | 旧 | 新 |
|---|---|---|
| `SwordLineArt.ts` 裂隙贴图 | `line-rift-ink-v1` | `line-rift-ink-v2` |
| `SwordTiandiArt.ts` 剑光精灵 | 无红色 | 子节点 `一剑开天·朱砂劈痕`：朱砂 `184,50,42` 细线，偏白芯一侧，宽约 4→2.2px，一处断口，0.6 s 淡完 |
| `SwordTiandiArt.ts` 落点 | 只有白线和钢蓝线（0.22 s） | 另加底层 `一剑开天·落点墨痕`：中墨晕染、浓墨芯、干笔细丝，命中时有墨点，0.75 s 内外扩淡出；白线和钢蓝线不变 |
| `SwordShadowArt.ts` 刀痕 | 柔光 100%，高 88+24 | 柔光 42%（收尾 34%），高 72+12；下面垫浓墨和中墨；纸白芯两端收尖，比墨淡得快 |
| `SwordShadowArt.ts` 交叉点 | 无 | 收尾一刀后 0.5 s 墨白飞溅：两层墨晕，7 颗墨点，7 颗白点 |
| `SwordBurstArt.ts` 剑罡爆裂 | 纯白星芒 `244,245,253`；碎裂内层钢蓝 `145,192,232`；24 片白碎屑 | 浓墨飞溅加小纸白芯；碎裂内层中墨 `58,78,94`；墨点和白碎屑各半；12 把短剑不变 |
| `TowerHitArt.ts`（只限 `sj_shadow`、`sj_gate`） | 加色闪光为本色加纯白内核；碎屑全白 | 闪光只留本色一层，×0.6；碎屑墨点和白点交替；其余技能不变 |
### 复审 B3-1：剑破虚空改撕裂版（用户选方案 B）
用户试玩反馈 v2“没有了空间被撕裂的效果，撕裂后黑暗的虚空表现的也不好”。方案见 `docs/xianxia/reports/skill-vfx-batch3/rift-options/README.md`，用户选 B，按其中 prompt 自行出图，0 CU。
由 `derive_rift_tear.py` 生成（结果确定，可重复运行），数值见 `derive-report-rift-tear.json`。
| 新图 | 来源 | 处理 |
|---|---|---|
| `source/line-rift-ink-v3-source.png` 1942×809 | 用户出图（纯绿底） | 原图，只读 |
| `line-rift-ink-v3.png` 816×344（正式使用） | 上面的原图 | 绿度 `G−max(R,B)` 24–150 线性去背，边缘去绿溢色；裁到主体外框，两端尖头留 6px；预乘 alpha 后缩放，主体 800×200 居中；撕边亮部按明度加权向纸白 `236,238,232` 拉近（原均值约 `208,200,195`）。黑白灰占比 0.999，绿色残留 0.02% |
| `line-rift-tear-a-v1.png` 816×344（占位，保留） | `line-rift-reference-v1` | 方案 A 本地派生：闪电尖刺压到 ±16px，纸白撕边 2–9px 带纤维，虚空三层墨色加墨云 |
代码：`SwordLineArt.ts` 裂隙改为 24 段切片（SpriteFrame 子矩形，`originalSize` 与切片相同），由剑出发处向剑尖依次撕开：第 i 段推迟 `0.14·i/23` s 开始，各段都在原来的 0.78 s 全开，合拢、淡出、最大开口 154 不变。`line-rift-ink-v1`、`v2`、`line-rift-reference-v1` 保留。
### 验证
见 `docs/xianxia/reports/skill-vfx-batch3/README.md`。
