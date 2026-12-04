# 剑修技能水墨统一 第三批：点睛与收尾 实机截图

依据：`docs/xianxia/sect-tower-v1/95-skill-vfx-style-rules.md`（第 2、4、5 条），审计 `../skill-vfx-style-audit-2026-12-03/README.md`。

范围：一剑开天朱砂点睛与落点墨痕、剑罡爆裂和分光连斩的墨白飞溅、剑破虚空裂隙改墨痕笔触；补拍普攻和蚀骨剑意。只改表现，伤害、判定、时序、冷却不变。0 CU，剑破虚空裂隙由本地派生，不需要用户出图。

真实 web 构建（`npm run cocos:build`），本地服务 `http://127.0.0.1:8792/`（工作树根目录），演武场、10 级、面朝右、6 个不动木桩。修改前构建基于 `b2c74429`（`.agents/tasks/sword-qi-ink-vfx-batch2/batch3-base.txt`）。

| 目录 / 文件 | 内容 |
|---|---|
| `before/`、`before-844x390/` | 修改前，11 个 tag 各 12 帧（0.10–2.60 s），`report.json` PASS、errors 为空 |
| `after/`、`after-844x390/` | 修改后，同上 |
| `compare/side-by-side-<tag>-<视口>.png` | 上排修改前、下排修改后；左两格为流云斩、双月斩 0.45 s 参考，右四格为该技能关键帧 |
| `compare/closeup-<视口>.png` | 画面中上部放大：每个技能一行（一剑开天、剑破虚空、分光连斩、剑罡爆裂、普攻、蚀骨剑意），左两格修改前、右两格修改后 |
| `pixel-check-*.json` | 不改的技能（流云斩、双月斩、玄月斩、逐月斩、两仪剑阵，以及普攻、蚀骨剑意）前后逐像素对比 |
| `tone-check-*.json` | 改动技能的效果面积、近纯白、红色、黑白灰占比（定义见 `tone_check.py`） |

tag：`evo_tiandi`（剑破虚空＋一剑开天，两者都施放）、`sj_line`、`sj_shadow`、`sj_gate`（双月斩＋剑罡爆裂 2 级）、`basic`（不装主动功法，只有普攻）、`sj_mark`（普攻＋蚀骨剑意 1 级），以及不改的 `sj_arc`、`sj_cross`、`sj_moon`、`sj_moon_triple`、`sj_formation`。

命令：

```
OUT=before node docs/xianxia/reports/skill-vfx-batch3/capture.cjs                  # 修改前构建
OUT=before-844x390 VIEWPORT=844x390 node docs/xianxia/reports/skill-vfx-batch3/capture.cjs
OUT=after node docs/xianxia/reports/skill-vfx-batch3/capture.cjs                   # 修改后构建
OUT=after-844x390 VIEWPORT=844x390 node docs/xianxia/reports/skill-vfx-batch3/capture.cjs
python3 -B docs/xianxia/reports/skill-vfx-batch3/compare.py --before before --after after --out compare --suffix 1280x720
python3 -B docs/xianxia/reports/skill-vfx-batch3/compare.py --before before-844x390 --after after-844x390 --out compare --suffix 844x390
python3 -B docs/xianxia/reports/skill-vfx-batch3/pixel_check.py before after
python3 -B docs/xianxia/reports/skill-vfx-batch3/pixel_check.py before-844x390 after-844x390
python3 -B docs/xianxia/reports/skill-vfx-batch3/tone_check.py before after
python3 -B docs/xianxia/reports/skill-vfx-batch3/tone_check.py before-844x390 after-844x390
```

## 结论（两种视口相同）

- 一剑开天：
  - 朱砂点睛：剑光精灵上加一个子节点，画一道朱砂 `184,50,42` 细线（饱和度 0.77，规则写“左右”），沿劈痕偏在白芯一侧，起笔约 4px、收笔约 2.2px，中间留一处干笔断口。出现 0.03 s，0.6 s 淡完，所以剑光变淡后仍能看见。单帧红色像素最多占效果面积的 1.6%（1280×720）和 1.0%（844×390），远低于 10%。
  - 落点墨痕：一层新的 Graphics 垫在巨剑和扫光下面。宽的中墨晕染加窄的浓墨芯，靠近人物一端重、远端收细，有断口，两侧各有几道干笔细丝，命中时溅几颗墨点。墨痕略向外扩，0.75 s 内慢慢变淡，和剑光尾巴同时结束。
  - 剑破虚空没有加红（用户决定）。
- 剑破虚空裂隙：换成本地派生的 `line-rift-ink-v2.png`，尺寸 816×344 不变，不需要用户出图。闪电式的尖刺都去掉了，起伏只保留大轮廓。笔触左端起笔重，向右变细收尖，后 65% 有横向飞白，尖端外有三颗墨滴。墨芯是浓墨，夹少量中墨横纹，外面有一圈淡白羽化边和一层更淡的钢蓝外晕（规则第 5 条）。效果面积中黑白灰的占比从 78.5% 升到 86.1%（1280×720）。剑体、飞行和时序不变。
- 分光连斩：交叉点原来是大片纯白星芒，现在已经没有。
  - 刀痕柔光变窄，透明度降到 42%（收尾一刀 34%）。纸白芯两端收尖，比墨淡得快。刀痕下面垫浓墨和中墨两层。
  - 收尾一刀之后，交叉点有 0.5 s 的墨白飞溅：两层墨晕向外扩，7 颗墨点和 7 颗白点。
  - 命中闪光去掉纯白内核，强度 ×0.6；命中碎屑改成墨点和白点交替。
  - 近纯白像素从 3484 降到 1440（1280×720），从 1421 降到 597（844×390）。
- 剑罡爆裂：
  - 爆点原来的纯白星芒改成浓墨飞溅，中间留一个小的纸白芯。
  - 碎裂内层原来是钢蓝，改成中墨。
  - 24 片白碎屑改成墨点和白点各一半。命中闪光和碎屑的处理同分光连斩。
  - 12 把外射短剑是已验收的 v4 造型，没有改。截图里白色总量变化不大，因为同一画面里双月斩的白刃（不改的技能）占了大部分白色像素。爆点放大对比见 `compare/closeup-*.png` 第 4 行。
- 普攻（补拍）：没有剑气月牙，只有人物挥剑动作和共用的命中反馈（`HIT_TINT` 缺省 `214,232,244`，饱和度 0.12，纸白偏钢蓝），没有青色或霓虹色，符合剑气流规则，所以不改。
- 蚀骨剑意（补拍）：审计脚本按 2 级装，报 `Invalid growth sj_mark rank`，因为这个被动的上限是 1 级；本批按 1 级装。规则文本写明“无持续伤害、施法动作或特效动画”，实机里只有敌人名牌旁的状态小图标，那属于 UI，不在规则适用范围内，所以不改。旧版成长的“青萍剑痕”（`drawQingpingMarks`）在当前成长版本里不会触发，本批没有动。
- 不改的技能：7 个 tag 共 77 帧/视口（流云斩、双月斩、玄月斩、逐月斩、两仪剑阵、普攻、蚀骨剑意），前后只有顶部系统时钟框不同（1280×720：x 1069–1093、y 25–43；844×390：x 705–721、y 16–29）。剑罡爆裂那一行同时有双月斩，双月斩本身的绘制没有动。
- 敌方预警：怪物、Boss 和预警相关的代码与颜色都没有改。`TowerHitArt` 只对 `sj_shadow`、`sj_gate` 两个玩家技能换了画法，其余技能（包括九天雷火的自带闪光）走原来的代码路径，逐像素对比确认没有变化。

## 复审 B3-1：剑破虚空撕裂版（替换上面“剑破虚空裂隙”一条）
- 用户试玩否定 v2 墨笔（没有撕裂感，虚空不好）。方案对比见 `rift-options/README.md`，用户选 B（用户出静态图，0 CU）。
- 现在用 `line-rift-ink-v3.png`：翻卷的纸白撕边、撕纸纤维，虚空里有淡墨远山和墨云，最深处近黑。没有闪电尖刺，没有青色。黑白灰占比（截图效果面积）从 78.5% 升到 87.2%（1280×720），从 81.6% 升到 88.0%（844×390）。
- 裂隙分 24 段，从剑出发处向剑尖依次撕开；时序（0.5 s 起开、0.78 s 全开、1.3 s 合拢、1.82 s 结束）和最大开口 154 不变，伤害判定不变。
- 撕开过程的连续帧：`compare/tear-sequence-1280x720.png`、`compare/tear-sequence-844x390.png`（目录 `tear-seq-after*/`，只有修改后构建，时刻相对施法起点 0.95–2.30 s；`tear_sheet.py` 拼图）。修改前后对比仍是 `compare/side-by-side-sj_line-*.png` 与 `closeup-*.png` 第 2 行。
- 命令：`SKILLS='["sj_line"]' TIMES='[0.95,1.0,1.05,1.1,1.15,1.2,1.25,1.3,1.4,1.9,2.1,2.3]' OUT=tear-seq-after node docs/xianxia/reports/skill-vfx-batch3/capture.cjs`（844×390 加 `VIEWPORT=844x390`、`OUT=tear-seq-after-844x390`），然后 `python3 -B docs/xianxia/reports/skill-vfx-batch3/tear_sheet.py`。`after/`、`after-844x390/` 已全量重拍，pixel/tone 检查已重跑。
