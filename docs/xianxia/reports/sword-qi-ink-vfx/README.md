# 剑气流水墨统一：实机截图

真实 web 构建（`npm run cocos:build`），本地服务 `http://127.0.0.1:8791/`，训练场、10 级、面朝右、6 个不动木桩。剑罡爆裂用双月斩（`sj_gate`）和分光连斩（`sj_shadow_gate`）各触发一次。

| 目录 | 内容 |
|---|---|
| `before/` | 修改前，1280×720（`report.json`、`report-shadow.json` 均 PASS） |
| `before-844x390/` | 修改前，844×390（`report.json` PASS） |
| `after/` | 修改后，1280×720（`report.json` PASS，9 个 tag 各 18 帧，errors 为空） |
| `after-844x390/` | 修改后，844×390（`report.json` PASS，同上） |
| `compare/side-by-side-<tag>-<视口>.png` | 每技能一张：上排修改前、下排修改后；左两格为流云斩 0.60s、双月斩 0.40s 参考，右四格为 .10 .20 .30 .50 s |

命令：
```
OUT=after node docs/xianxia/reports/sword-qi-ink-vfx/capture.cjs
OUT=after-844x390 VIEWPORT=844x390 node docs/xianxia/reports/sword-qi-ink-vfx/capture.cjs
python3 docs/xianxia/reports/sword-qi-ink-vfx/compare.py --before before --after after --out compare --suffix 1280x720
python3 docs/xianxia/reports/sword-qi-ink-vfx/compare.py --before before-844x390 --after after-844x390 --out compare --suffix 844x390
```

结论（两种视口相同）：
- 玄月斩：月弧外缘从亮蓝变为钢蓝，内侧有淡墨影；前景亮边、碎光、剑痕为纸白与钢蓝。形状、时序不变。
- 逐月斩：三发月牙为双月斩同款白刃加错位墨影，三姿态各不相同，飞行位置与修改前一致；左向镜像不变。844×390 下未被裁切。
- 剑罡爆裂：蓄力裂纹、碎裂底、短剑与命中线为钢蓝、墨影、纸白，剑格为淡墨，没有青色和黄色；双月斩、分光连斩触发外观相同。
- 分光连斩：剑影、残影、地面剑印、命中闪光为纸白、钢蓝、淡墨，没有淡紫。
- 命中闪光：四个技能落在流云斩、双月斩之间的同色系。
- 参考与未纳入技能：流云斩、双月斩、剑破虚空、一剑开天的修改后帧与修改前逐像素相同（排除顶部计时 HUD 和前两帧载入画面）。
