# 2026-12-05 剑修普攻反手斩 · 预览阶段
规划见 `docs/xianxia/sect-tower-v1/94-player-skill-motion-plan.md`（第二档第2项）：普攻在现有挥剑和反手斩之间交替。
- 参考图沿用 `reference-padded.png`。Scenario P-Video 2 Pro，5秒480p，10 CU，记录见 `request.json`；原视频 `backhand-v1.mp4` 与抽帧只留在本地。
- 动作：举剑→剑收到肩后、剑尖朝后上方→向前下方甩出平斩→停在前下方。第58–66帧袖子短暂挡脸。
- 取第50–88帧共15帧，第76帧（剑身水平前指）为出刀帧。剑的护手和剑尖：关键帧手标后按细亮线拟合，中间帧插值后拟合，核对图 `production/track-overlay.jpg`，数据 `backhand-track.json`。
- 预览按建议的游戏时长：画面0.33秒、0.167秒出刀（判定时间不变）。`production/preview.gif` 为原速，`production/preview-slow.gif` 为逐帧慢放。
- 复现：`python3 scripts/art/prepare_backhand_slash.py`；用户验收后加 `--install`。

## 游戏接入（2026-12-05，用户验收通过，袖子挡脸可接受）
- 资源 `cocos-pilot/assets/resources/tower-character/backhand-slash.{png,json}`。实时出的普攻在原挥剑和反手斩之间轮流；读档恢复的那一刀用原挥剑。御剑仍用御剑挥剑。
- 普攻画面放宽到判定时长的5/3（无攻速时0.33秒）。出刀帧仍在判定那一刻（0.1秒），多出的时间给收招，伤害、判定和攻速都不变。
- 验证：`scripts/verify-character-motion-polish.cjs` 实测连续三刀为正、反、正，反手斩出刀帧落在伤害那一帧；截图 `*-basic-backhand-hit.jpg`。
