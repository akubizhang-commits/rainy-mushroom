# 2026-12-05 剑修剑指召剑（A7）
规划见 `docs/xianxia/sect-tower-v1/94-player-skill-motion-plan.md`（第二档第4项），用户同意用当日剩余额度制作。
- 参考图沿用 `reference-padded.png`。Scenario P-Video 2 Pro，5秒480p，10 CU，记录见 `request.json`；原视频 `finger-v1.mp4` 与抽帧只留在本地。
- 动作：空手抬臂、剑指向右前方、保持、放下；持剑手全程不动。取第46–112帧每3帧一张：起手7帧、保持11帧、收手5帧。
- 剑：逐帧按剑身蓝色像素拟合（第52帧按蓝色阈值单独重拟），数据 `finger-track.json`，核对图 `track-check.jpg`。去剑时多切过剑尖一点；袍上残留的浅痕都在游戏画剑的位置下面。
- 输出 `production/sword-finger.{png,json}`（2048×1152）、`production/contact.jpg`、`production/preview.gif`。
- 游戏接入：御剑术、惊鸿剑、万剑归宗在地面施放时用剑指召剑，分段与掐剑诀相同（起手65%处指出、保持到出手之后、收手在动作结束前完成）；御剑飞行时或图集没加载好时仍用掐剑诀。验证 `scripts/verify-character-motion-polish.cjs`，截图 `docs/xianxia/reports/character-motion-polish/*-command-point.jpg`、`*-jinghong-gesture.jpg`。
- 复现：`python3 scripts/art/prepare_sword_finger.py --install`。
