# 锁妖塔技能精修（2026-11-30）

只改表现，不改伤害与判定。0 CU，本地制作。

## 基线审计（audit/）
- 除九天雷火外，命中只有伤害数字，没有其他反馈。
- 轻档（无停顿、无震屏）：御剑术、周天剑阵、两仪、四象、无我剑域。中档只有停顿、没有震屏。
- 偏弱：御剑术剑痕细；周天、无我的剑环淡；流云、玄月、逐月的弧光消失过快。
- 双月斩深紫与整体色调不协调。
- 已较好：两仪、三才、四象阵盘；一剑开天、万剑归宗、剑破虚空。

## 第一阶段：统一命中反馈（phase1/）
- `js/xianxia/TowerHitFeedback.js`
  - `HIT_TIERS`：轻 hold .025/kick 0；中 .05/.2；重 .085/.4（原为 0/0、.04/0、.07/.32）。
  - 新增 `HIT_TINT`/`hitTint`：按技能取柔和色；`skillHitFeedback` 增加返回 `tier`、`tint`。
- `cocos-pilot/assets/scripts/TowerHitImpact.ts`：震屏幅度 6/3.5 → 9/5.5 px。
- `cocos-pilot/assets/scripts/TowerHitArt.ts`（旧版见 `TowerHitArt.before.ts`）
  - 刀痕按技能着色并加粗（光晕 10、主体 4、芯 2.2）。
  - 中、重档火花更多更快。
  - 新增 `flash()`：目标身上的加色辉光（`leihuo-glow-v1`，对象池）。轻 .08s/46/.55，中 .11/70/.72，重 .16/110/.9。九天雷火（自带节点闪光）与减弱动效时跳过。
- `TowerView.ts`：每帧调用 `hitArt.flash`，销毁时 `hitArt.destroy()`。

## 验证
- 定向测试 125/125，全量 `npm test` 2408/2408。
- `audit.cjs` 16 个技能各 8 帧，`phase1/report.json` status PASS，无报错。
- 对比 `audit/sheet-*.png` 与 `phase1/sheet-*.png`：命中帧目标上出现辉光，颜色未偏艳。
- 逐帧视频 `skill-reel-phase1.mp4`。
- 截图无法判断音效、震屏手感和真机帧率。

## 第二阶段：逐技能精修（phase2/）
- 调色（`grade.py`，原图保留）：
  - 双月斩爆发 `cross-layered-rear/front-v11` → `v12`：紫 240° 改为冷钢蓝 208°，饱和度 ×0.55（后层 62→34）。`CrossBurstArt` 回退光线色同步改蓝。命中色 `HIT_TINT.sj_cross` 改为 [168,200,230]。
  - 逐月斩/流云斩飞行弧 `sword-qi-crescent-ice-*-v1` → `v2`：饱和度 73→36，向玄月斩（30）靠拢。
- 御剑术尾迹：三层宽度 9/4/1.2 → 14/6/1.8，亮度略升，向尾端收细。
- 周天剑阵尾迹：时长 .18→.26 秒，宽度 2.5/1→3.8/1.4，亮度 90/40→140/80，补一层淡青宽辉光。
- 无我剑域：尾迹加宽加亮；命中剑痕加长加粗（`tests/tower-skill-effects.test.mjs` 的端点数值相应更新）。
- 玄月斩：淡出曲线指数 .65→.45，寿命不变。
- 两仪、三才、四象、惊鸿剑、剑罡爆裂、一剑开天、万剑归宗、剑破虚空：本轮只受第一阶段统一命中反馈影响，贴图未改。
- 验证：全量 `npm test` 2408/2408；`phase2/report.json` PASS；对比图 `phase2/compare.png`（左第一阶段，右第二阶段）。

## 惊鸿剑重剑（用户反馈：太大、不够精细）
- 剑体换成已验收的守山剑手持图 `eq_sword_shoushan.png`：在细致的候选里剑身最宽（宽长比 .061，断流剑 .075）。`prepare-jinghong.py` 只做裁切，导出 `jinghong-sword-v2.png`（689×118）。v1（断流剑）保留，没有付费生成。
- 显示长度从 176px 缩到 144px，青色描边从 14/6 缩到 10/4，显形闪光从半径 12+120t、透明度 170 改为 8+80t、透明度 110。
- 剑痕、时序、方位、伤害都不变。候选图在 `jinghong-candidates.png` 和 `jinghong-size-preview.png`，前后对比在 `jinghong/compare.png`。
- 验证：全量测试 2408/2408，`jinghong/report.json` PASS。

## 玄月斩（用户反馈：太单薄）
诊断（`moon-before/`）：月弧一帧内整圈出现、之后静止；弧身只是细描边；伤害与命中闪光比月弧早一帧；收尾只是原地淡出；命中只是中档。

改动（只改表现，伤害仍在出手帧结算，判定椭圆不变）：
- 挥砍：`MOON_SWEEP=.09` 秒内月弧逆时针转进 32° 到位，三层残影收拢（`SwordQiArt`）。
- 命中时机：`TowerRun` 给每个被扫中目标的命中记录写 `revealAt`（按目标在月弧上的角度，`moonSweepFraction`），命中闪光、定格、震屏、音效、伤害数字都从 `revealAt` 开始（`TowerHitFeedback`、`TowerHitImpact`、`TowerDamageNumbers`、`TowerHitArt`）。
- 前景层 `drawMoonAccents`：沿月弧扫过的亮刀口与拖尾、弧内一闪的淡月光、收尾 10 片碎光，以及目标身上的弯月剑痕（0.3 秒）。
- 收尾：淡出时月弧外扩至多 6%。
- 命中档位：中击 → 重击（重击音效）。
- 测试：新增 `tests/moon-sweep.test.mjs`；`tests/sword-qi-art.test.mjs` 注入 `MOON_SWEEP` 并允许收尾外扩。全量 2410/2410。
- 对比：`moon-before-after.mp4`（左旧右新，0.5 倍速），逐帧 `moon/strip.png`。

## 工具
- `audit.cjs`：`OUT=<dir> SKILLS='[...]' REEL=1 node audit.cjs`
- `sheet.py <dir>`、`hits.py <dir>`
