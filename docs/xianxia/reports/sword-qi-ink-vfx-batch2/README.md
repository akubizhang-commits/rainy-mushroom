# 剑气流水墨统一第二批：剑破虚空、一剑开天 实机截图
真实 web 构建（`npm run cocos:build`），本地服务 `http://127.0.0.1:8792/`（工作树根目录），训练场、10 级、面朝右、6 个不动木桩。脚本复制自 `../sword-qi-ink-vfx/`，只改了默认端口和对比时刻。
| 目录 / 文件 | 内容 |
|---|---|
| `before/`、`before-844x390/` | 修改前（基于 `5f5ecc59`），9 个 tag 各 18 帧，`report.json` PASS、errors 为空 |
| `after/`、`after-844x390/` | 修改后，同上 |
| `compare/side-by-side-{sj_line,evo_tiandi}-{1280x720,844x390}.png` | 上排修改前、下排修改后；左两格为流云斩 0.60s、双月斩 0.40s 参考；右四格剑破虚空 .40 .60 1.00 1.40 s，一剑开天 .15 .40 .50 .60 s |
| `compare/closeup-1280x720.png` | 局部放大：第 1–2 行剑破虚空 .40/1.00/1.40 s 前/后，第 3–4 行一剑开天 .15/.40/.50/.60 s 前/后 |
| `pixel-check-*.json` | 其余 7 个 tag 前后逐像素对比结果 |
命令：
```
OUT=before node docs/xianxia/reports/sword-qi-ink-vfx-batch2/capture.cjs            # 修改前构建
OUT=before-844x390 VIEWPORT=844x390 node docs/xianxia/reports/sword-qi-ink-vfx-batch2/capture.cjs
OUT=after node docs/xianxia/reports/sword-qi-ink-vfx-batch2/capture.cjs             # 修改后构建
OUT=after-844x390 VIEWPORT=844x390 node docs/xianxia/reports/sword-qi-ink-vfx-batch2/capture.cjs
python3 -B docs/xianxia/reports/sword-qi-ink-vfx-batch2/compare.py --before before --after after --out compare --suffix 1280x720
python3 -B docs/xianxia/reports/sword-qi-ink-vfx-batch2/compare.py --before before-844x390 --after after-844x390 --out compare --suffix 844x390
python3 -B docs/xianxia/reports/sword-qi-ink-vfx-batch2/pixel_check.py before after
python3 -B docs/xianxia/reports/sword-qi-ink-vfx-batch2/pixel_check.py before-844x390 after-844x390
```
结论（两种视口相同）：
- 剑破虚空：飞剑是纸白剑身加淡钢蓝光晕，不再是电青；裂隙是墨色裂口，边缘为灰白、钢蓝的羽化晕，电蓝锯齿光边已去掉，读起来是墨痕而不是闪电。命中碎芒为纸白、钢蓝。飞行、开合时序与修改前一致。
- 一剑开天：举剑、下劈的巨剑为纸白；冰蓝余光变为纸白加钢蓝，底部有淡墨；剑光序列从青色变为纸白、钢蓝；下劈扫光、落地冲击、蓄力线为钢蓝和纸白。
- 844×390 下两技能都未被裁切到失去主体（施放方向朝上方木桩，与修改前相同）。
- 其余 7 个 tag（流云斩、双月斩、玄月斩、逐月斩、剑罡爆裂、分光连斩、分光连斩触发剑罡爆裂）共 112 帧/视口，修改前后差异只在顶部计时 HUD 框（1280×720：x 1069–1093、y 25–43；844×390：x 705–721、y 16–29），特效画面逐像素相同。

## 2026-12 试玩修正：一剑开天不再替换剑破虚空

- 用户试玩反馈“技能只加一剑开天和剑破虚空，发现剑破虚空不会释放”。原因不是本批或前一批的回归：旧规则“进阶替换剑破虚空”（TowerRun `formFor` 把 sj_line 映射成 evo_tiandi），8767 主仓（5f5ecc59）表现相同。
- 用户决定“移除这条规则，不是替换”。现在一剑开天作为独立候选施放，冷却记在 `cooldowns.evo_tiandi`（12 秒），剑破虚空保留自己的冷却；两者伤害公式、判定、出招时序不变，一剑开天沿用重击间隔（HEAVY_SKILLS 加 evo_tiandi）。
- 技能说明改为“各自独立施放、各自冷却”。其他进化（万剑归宗/御剑术、周天剑阵进阶、四象/两仪）仍是替换规则，未改动。
- 真实构建验证（8768，只学剑破虚空10级+一剑开天1阶，演武场实时运行15秒）：line×3、tiandi_windup×2、tiandi×2，无页面错误；截图见 `live-both-equipped/`，水墨画面与 compare/ 的 after 一致。

## 2026-12 试玩修正：万剑归宗、四象剑阵也不再替换

- 用户决定“万剑归宗、周天剑阵的进阶、四象剑阵这三个进化技能，也改成不替换。”
- 四象剑阵：与两仪剑阵各自候选、各自冷却（`cooldowns.evo_sixiang`，15 秒），伤害、判定、时序不变；沿用重击间隔。
- 万剑归宗：归宗期间御剑术不再停火，归宗也不再推迟御剑术冷却；剑雨伤害公式不变（其中原本用于补偿停火的部分仍保留）。
- 周天剑域（周天剑阵的进阶，evo_wuwo）在 2026-11-09 已退役，不可学习、不显示，旧映射未动。
- 同时就绪时进化招排在基础招之前（SKILL_ORDER），否则演武场里两仪剑阵每次抢先清怪，四象剑阵一直轮不到。
- 真实构建（8768，演武场，每对只学这两个技能）：剑破虚空1/一剑开天2、两仪1/四象1、御剑术15/万剑归宗2，无页面错误；截图 `live-both-equipped/evo_sixiang.png`、`evo_wanjian.png`。
- 存档：SCHEMA 97→98，见 `design/xianxia-save-readonly-2026-12/README.md`。
