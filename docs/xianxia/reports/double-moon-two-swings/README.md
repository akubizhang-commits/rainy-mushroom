# 双月斩原地两剑 · 游戏内验证（2026-12-05）
真实 Cocos web 构建（`npm run cocos:build`，在本工作区构建并由脚本自带的本地随机端口提供），演武场，1280×720 和 844×390 两个尺寸，左右朝向。脚本 `node scripts/verify-double-moon.cjs`，结果 `report.json`：**PASS**（`pass: true`），无页面错误、无控制台错误、无失败请求。
## 本次改动
- 双月斩原地快速连挥两剑：用三连斩第一刀（斜斩）和第二刀（横斩），第11、21帧出刀（0.18/0.35秒），整招26帧（0.43秒）。不冲刺、不位移、不推怪；整招含收招锁摇杆。
- 每剑各放一道剑气：第一剑放底层蓝黑斜刃，第二剑放前层白紫横刃，两道在施放点交叉。剑气在出刀那一帧就完整显示（原来有约3帧淡入，出刀帧看不见），画、颜色、大小、寿命不变。
- 每剑重新索敌前方180°、最多8个目标，各造成一半伤害，暴击各算各的；剑罡爆裂只由第一剑触发。总伤害、10秒冷却不变。
## 截图与断言
- `<尺寸>-release-sj_cross-<朝向>-cut<N>.jpg`：停在每剑的出刀帧。脚本逐张断言：
  - 人物是图集中该刀的出刀帧；
  - 这一帧正好新放出一道剑气，pulse 与刀序一致，第一剑只显示斜刃、第二剑只显示横刃；
  - 剑气在角色位置，右向角度0、左向180并 scaleY=-1 镜像；第二剑出刀时第一剑的剑气仍在，形成交叉。
  - 目视核对：第一剑剑往右上斜挥，对应竖斜的大弯月；第二剑横挥，对应横向弯月，方向一致，未调整角度。
- `<尺寸>-sj_cross-<ground/flight>-<朝向>-cut<N>-<windup/hit/recovery>.jpg`：暂停后按保存的动作时钟重画，两刀三个阶段、左右朝向；御剑时用原御剑挥剑，每刀出刀帧正确。
- 实际运行（60Hz 推进，摇杆一直按着）：
  - 原地：左右朝向各一次，26帧内玩家和怪位移都是0；第11、21帧各一次伤害，两次相等；动作结束后摇杆恢复。截图 `*-live-in-place-end-<朝向>.jpg`。
  - 暂停：两剑之间暂停200ms，时间、人物帧和剑气都不变。截图 `*-live-paused-between-swings*.jpg`。
  - 受击：第一剑后挨一下，动作不打断，第二剑照常放出。截图 `*-live-hit-end.jpg`。
  - 死亡：两剑之间血量归零，人物和剑气立即隐藏。截图 `*-live-death.jpg`。
  - 御剑：不移动，退回原御剑挥剑，无报错。截图 `*-live-riding-end.jpg`。
- 单元测试：`tests/xianxia-skill-motion-lock.test.mjs` (a)(b)(n)(o)、`tests/cross-burst-art.test.mjs`、`tests/xianxia-seal-cast-art.test.mjs`、`tests/xianxia-sword-qi-flight.test.mjs`、`tests/xianxia-tower-skill-forms.test.mjs`。
