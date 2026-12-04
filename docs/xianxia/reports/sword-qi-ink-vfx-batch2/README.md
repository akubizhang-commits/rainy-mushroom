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
