# 打击感精修第二批：剑破虚空、万剑归宗、周天剑阵（2026-12-05）
审计建议 6、7、8。只改表现：伤害、命中判定、时序、冷却、段数都没动。代码提交 e95a83f7。
## 改了什么
| 技能 | 修改前 | 修改后 |
|---|---|---|
| 剑破虚空 档位 | 三刀都是重档（重击声、约 4px 震屏） | 前两刀中档（hit-stab、约 2px），第三刀重档（hit-heavy，力度 ×1.25）；只出一刀时仍是重档 |
| 剑破虚空 裂隙张开 | 裂隙张开时没有任何打击反馈 | 裂隙完全张开（出招线第 0.78 秒）时，本次命中过的每个目标补一次回响：闪光、沿直线法线向外后仰、重档震屏（实测 3.73px）、怪物定格，并播新音效 hit-rift（高频颤动的"嗡～"）。回响不进战斗状态，不出伤害数字 |
| 万剑归宗 起手放射 | 主剑以外的剑 60% 透明，回声层也画剑身 | 6–8 把主剑保留剑芒和墨白尾流；其余主层剑 40% 透明，回声层不画剑身，只留一笔淡墨短痕（透明度 30%，长 14–32px） |
| 周天剑阵 | 剑与御剑术同大；墨环宽 8、透明度 60 | 剑 ×1.3；墨环宽 12（无我 14）、透明度 85（无我 100），中段粗两端细；命中先落一笔短墨痕 |
## 裂隙音效
`hit-rift.wav` 取自 Sonniss 砍刀余音录音 `Machete_Hit_Ring_Fienup_001.wav`（免版税，可商用）：去掉敲击声，只留金属余鸣，加 22 Hz 颤音和衰减补偿。来源、处理参数、候选比较见 `design/xianxia-rift-sfx-2026-12-05/README.md`。游戏内音量 0.5。
## 数字（analyze.py；1280x720 与 844x390 相同）
| 技能 | 镜头最大 前→后 px | 受击最大 前→后 px |
|---|---|---|
| 剑破虚空 sj_line | 4.32 → 3.90（第三刀）；裂隙帧 1.133 s 为 3.73 | 5.65 → 7.06 |
| 万剑归宗 evo_wanjian | 2.77 → 2.77 | 6.26 → 6.26 |
| 周天剑阵 sj_wanjian | 0 → 0 | 2.65 → 2.65 |
| 周天剑域 evo_wuwo | 0 → 0 | 2.72 → 2.72 |
剑破虚空每帧镜头偏移：第 1 刀 0.82、第 2 刀 2.16、第 3 刀 3.90，裂隙张开 1.133 s 3.73、1.15 s 3.38、1.20 s 2.05。

剑破虚空音效顺序（两种视口一样）：swing-heavy → hit-stab → hit-stab → hit-heavy →（普攻 swing-a、hit-slash）→ hit-rift（1.133 s，裂隙张开那一帧）。
## 验证
- `npm test`：2462 通过，0 失败。
- `npm run cocos:sync` 提交后再跑一次无差异；`npm run cocos:build` 成功。
- `OUT=after node capture.cjs`、`OUT=after-844x390 VIEWPORT=844x390 node capture.cjs`，以及剑破虚空序列 `SKILLS='["sj_line"]' TIMES='[0.35,0.52,0.68,1.0,1.1,1.13,1.15,1.2,1.3]' OUT=rift-seq-after[-844x390]`：report.json 全部 PASS，无页面错误。
- `python3 -B timeline_check.py ../skill-vfx-hit-feel-batch1/after[-844x390] after[-844x390]`：两种视口 20/20 个 tag 命中列表完全一致（剑破虚空仍是 0.35/0.5167/0.6833 s 三刀），战斗没变。
- `python3 -B pixel_check.py ../skill-vfx-hit-feel-batch1/after[-844x390] after[-844x390]`：去掉本批改动的 4 个 tag 后，两种视口各 234 帧全部逐像素相同（只忽略右上角计时框：1280x720 (1030,18)-(1104,50)，844x390 (674,8)-(732,34)）。
## 文件
- before：第一批的 `../skill-vfx-hit-feel-batch1/after`、`after-844x390`（没有重拍）。
- after：`after/`、`after-844x390/`；剑破虚空裂隙序列 `rift-seq-after/`、`rift-seq-after-844x390/`（第一批没有这些时刻，只有后）。
- 对比：`compare/rift-<视口>.png`（上两行前后同一时刻，第三行裂隙张开序列并标出镜头偏移和音效）、`compare/wanjian-<视口>.png`、`compare/orbit-<视口>.png`。
- 汇总：`summary-after-1280x720.md`、`summary-after-844x390.md`。
- 脚本：`capture.cjs`、`analyze.py`、`sheet.py`、`timeline_check.py` 复制自第一批；`compare.py`、`pixel_check.py` 为本批改写。
