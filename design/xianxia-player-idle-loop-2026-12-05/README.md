# 2026-12-05 剑修待机循环 · 预览阶段
规划见 `docs/xianxia/sect-tower-v1/94-player-skill-motion-plan.md`（第二档第1项）。
- 参考图沿用三连斩的 `reference-padded.png`（asset_KJ3LZ3AXDZ4hKZLKaKSJB5ks）。Scenario P-Video 2 Pro，5秒480p，10 CU，记录见 `request.json`；原视频 `idle-v1.mp4` 与抽帧 `raw-frames/` 只留在本地。
- 前30帧是从走路姿势收脚站定，不用。取第39–123帧每3帧一张（29帧），按8帧/秒往返播放，一轮7秒。剑基本不动（中心漂移≤3px、角度46–49°），逐帧自动拟合剑身得到护手和方向，见 `production/idle-track.json`。
- 去剑、抠绿沿用三连斩的 `clean()`；整段一条地面线、一个水平偏移，脚不抖。缩放与三连斩相同（160/330），格子256×384，锚点与 ground-actions 相同。
- 输出 `production/idle-loop.{png,json}`（2048×1536），`production/contact.jpg`、`production/preview.gif`。
- 复现：`python3 scripts/art/prepare_idle_loop.py`；用户验收后加 `--install` 复制进 Cocos 资源。

## 游戏接入（2026-12-05，用户验收通过）
- 资源 `cocos-pilot/assets/resources/tower-character/idle-loop.{png,json}`，按需加载；站立时播放，代替程序呼吸。御剑仍用踩剑帧；图集没加载好时退回原单帧加程序呼吸。
- 验证：`scripts/verify-character-motion-polish.cjs`，截图 `docs/xianxia/reports/character-motion-polish/*-idle-loop.jpg`。
