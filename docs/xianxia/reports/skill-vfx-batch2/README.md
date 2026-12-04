# 剑修技能水墨统一 第二批：剑阵 实机截图
依据：`docs/xianxia/sect-tower-v1/95-skill-vfx-style-rules.md`（剑阵流、第 2 条比例），审计 `../skill-vfx-style-audit-2026-12-03/README.md`。
范围：九天雷火剑阵（`sj_qinglian`）、三才剑阵、四象剑阵。两仪剑阵是参考，不改。只改表现，伤害、判定、时序、冷却不变。0 CU。
真实 web 构建（`npm run cocos:build`），本地服务 `http://127.0.0.1:8792/`（工作树根目录），演武场、10 级、面朝右、6 个不动木桩。修改前构建基于 `be1c536a`（`.agents/tasks/sword-qi-ink-vfx-batch2/batch2-base.txt`）。
| 目录 / 文件 | 内容 |
|---|---|
| `before/`、`before-844x390/` | 修改前，9 个 tag 各 9 帧（0.10–2.60 s），`report.json` PASS、errors 为空 |
| `after/`、`after-844x390/` | 修改后，同上 |
| `compare/side-by-side-<tag>-<视口>.png` | 上排修改前、下排修改后；左两格为流云斩、双月斩 0.45 s 参考，右四格为该技能关键帧 |
| `compare/closeup-<视口>.png` | 画面中部放大：每个改动技能一行，左两格修改前、右两格修改后 |
| `pixel-check-*.json` | 不改的技能（流云斩、双月斩、玄月斩、逐月斩、两仪剑阵）前后逐像素对比 |
| `cyan-check-*.json` | 改动技能所有帧的亮青像素（色相 170–230°、饱和度 > 0.45、明度 > 0.55）与高饱和像素（饱和度 > 0.6、明度 > 0.45）合计，去掉 HUD |
命令：
```
OUT=before node docs/xianxia/reports/skill-vfx-batch2/capture.cjs                  # 修改前构建
OUT=before-844x390 VIEWPORT=844x390 node docs/xianxia/reports/skill-vfx-batch2/capture.cjs
OUT=after node docs/xianxia/reports/skill-vfx-batch2/capture.cjs                   # 修改后构建
OUT=after-844x390 VIEWPORT=844x390 node docs/xianxia/reports/skill-vfx-batch2/capture.cjs
python3 -B docs/xianxia/reports/skill-vfx-batch2/compare.py --before before --after after --out compare --suffix 1280x720
python3 -B docs/xianxia/reports/skill-vfx-batch2/compare.py --before before-844x390 --after after-844x390 --out compare --suffix 844x390
python3 -B docs/xianxia/reports/skill-vfx-batch2/pixel_check.py before after
python3 -B docs/xianxia/reports/skill-vfx-batch2/pixel_check.py before-844x390 after-844x390
python3 -B docs/xianxia/reports/skill-vfx-batch2/cyan_check.py before after
python3 -B docs/xianxia/reports/skill-vfx-batch2/cyan_check.py before-844x390 after-844x390
```
## 九天雷火在演武场看不到阵印（修改前就是这样，本批没改）
雷火阵印图、火环、雷纹和地火画在 `青莲阵体层`，它位于 `world` Graphics 之下。演武场用的是旧版矩形场地（`arenaVersion` 不是 1），`drawTowerArena` 会在 `world` 上先铺一层不透明的地面色，把阵印整层盖住；所以在演武场里只能看到落剑、雷击和冲击圈（`sj_qinglian` 这一行）。塔层的石砖地面（`arenaVersion=1`）走贴图地面，`world` 不铺色，阵印正常显示。
为了截到阵面，截图多了一个 `sj_qinglian_floor`：同样在演武场施放，只是把地面切成塔层石砖地面。是否让演武场也显示阵印由用户决定；这会改变演武场画面，本批没有动。
## 结论（两种视口相同）
- 九天雷火：
  - 阵印图换成 `leihuo-plate-ink-v1`：雷从蓝紫电光改为按亮度从中墨到纸白，只有雷芯是纸白，雷晕是淡墨云；火环改朱砂（饱和度 ≤ 0.66，暗处混中墨），原金黄部分改赭金。阵印下垫一层墨纹底：云状淡墨晕染加三道粗细、浓淡变化并有断口的墨环。流动火环、雷纹两层换成同样调色的 ink-v1，地火粒子贴图改灰度，由代码着朱砂、焰心偏纸白。
  - 代码色：雷 `thunder` 钢灰、原紫色辉光 `violet` 改中墨（落雷外晕、合围雷链外晕都成了墨晕），火朱砂、金赭金、火星深朱砂；雷印光、阵眼光、落点闪光、落剑染色都收到纸白、钢灰、赭金。落点冲击圈下面加墨晕圆盘和宽墨环，放射线墨色与钢灰/赭金交替，碎火花墨白交替；收束大闪光透明度降到 75%。
  - 演武场里（只有落剑层）主要差别是雷链、冲击圈的墨晕；石砖地面下整体变成墨底上的纸白雷、朱砂火（`side-by-side-sj_qinglian_floor-*.png`）。
- 三才：阵盘换成 `sancai-triad-ink-v1`，天（上）水蓝、地（右下）赭金、人（左下）石绿（用户 2026-12-03 确认）；外圈玉石质感的辉光（低 alpha 部分）压到约一半，主体略压暗，下面垫淡墨描边和三角形内的淡墨晕染。`SANCAI_COLORS` 同步改为水蓝 `124,164,192`、赭金 `206,168,98`、石绿 `118,168,136`（落剑、阵眼弧、交错剑气都跟着变）；流光与剑气的彩色外晕改成浓墨衬底，白色改纸白。
- 四象：四灵阵印和剑雨的剑身用降饱和副本（`sixiang-spirit-seals-ink-v1`、`sixiang-swords-ink-{warm,cool}-v1`），青龙、玄武饱和度 ×0.55，朱雀色相拉向朱砂、饱和度 ×0.8，白虎不变。代码色收到规则范围（朱雀 `198,86,66`、白虎纸白、玄武 `120,166,200`、青龙 `110,172,134`，金改赭金 `214,178,110`）；剑柱与落剑原来按本色（青、蓝）加 7px 发光阴影，现在一律改为浓墨衬影，不再泛青光。
- 亮青像素：四象从 66817 降到 9504（1280×720，9 帧合计），与其余 tag 的 9504 基线相同（基线是人物衣服和界面的固定蓝色）；高饱和像素 112674 → 17405。石砖地面的九天雷火亮青 10904 → 9488。三才 9862 → 9504。844×390 同样回到基线（4176 左右）。
- 剑阵黑白灰比例（贴图 alpha 加权，饱和度 ≤ 0.25 或明度 ≤ 0.4 都算黑白灰/墨）：雷火阵印 18% → 55%，三才阵盘 61% → 73%，四象阵印 38% → 53%（只按饱和度 ≤ 0.25 算）。雷火流动火环本身就是“火”这一辅色，单独看是朱砂。数值见 `design/xianxia-sword-qi-ink-2026-12/derive-report-formation.json`。
- 不改的技能：5 个 tag 共 40 帧/视口，前后只有顶部计时 HUD 框不同（1280×720：x 1039–1093、y 25–43；844×390：x 685–721、y 16–29；这是右上角的系统时钟，两次截图相隔约 20 分钟）。0.10 s 一格多数仍是载入画面，不计入。四象这一行同时施放两仪，两仪部分不受影响（两仪用 `LiangyiPainter`，本批没动）。
- 敌方预警：没有改怪物、Boss 或预警相关的代码与颜色（改动文件只有 Qinglian*/Sancai*/Sixiang* 和 `TowerSancaiMotion`）。
