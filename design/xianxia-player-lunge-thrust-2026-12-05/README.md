# 2026-12-05 剑修突进穿刺（A2，剑破虚空）· 预览阶段
规划见 `docs/xianxia/sect-tower-v1/94-player-skill-motion-plan.md`（第二档第3项）。
- 2026-12 用户决定剑破虚空移除突进，本图集不再被游戏加载；原视频、抽帧、生成记录和运行时图集都保留，供以后其他技能复用。用户试玩后再次确认：`tower-character/lunge-thrust` 留在游戏资源里，不删。
- 参考图沿用 `reference-padded.png`。两段 Scenario 视频共20 CU，记录见 `request.json`；原视频与抽帧只留在本地（`raw-frames/`、`v2/raw-frames/`）。
- 两段视频的弓步都朝左刺（模型转身）。第一段的弓步本身干净，所以：第43–50帧（朝右收剑蓄势）原样使用，第58–104帧水平镜像后接上，变成朝右刺。游戏的左向本来就靠镜像，镜像帧不额外引入问题；持剑手在镜像后换边，游戏里看不出。第二段未使用，保留备用。
- 17帧，第59帧（镜像，剑完全伸直）为出刀帧；剑的护手和方向见 `thrust-track.json`、核对图 `production/track-overlay.jpg`。
- 去剑：收剑蓄势帧按常规去剑。弓步帧剑身贴着袖子，袖子上那段由游戏里画的剑盖住（最短的铁剑也有约142源像素，长于袖子上那段），只去掉袖子外、绿底上的部分，避免把袖子和拳头挖出洞。
- 对位：蓄势帧固定第一帧的脚位；弓步帧按“后脚跟到前脚尖”的中点逐帧对齐，抵消原视频里身体自己的前移，真正的位移由游戏里的突进提供。
- 预览 `production/preview.gif`（按现有剑破虚空时长0.35秒起手、0.35秒保持收招），`production/preview-slow.gif` 逐帧慢放。
- 复现：`python3 scripts/art/prepare_lunge_thrust.py`；验收后加 `--install`。

## 游戏接入（2026-12-05，用户验收通过）
- 资源 `cocos-pilot/assets/resources/tower-character/lunge-thrust.{png,json}`；剑破虚空地面施放时用，御剑时仍用御剑挥剑。
- 玩法（用户确认）：第一刺出刀那一刻起0.15秒内向前突进180（约1200/秒）；穿过所有怪（含Boss），不推怪；碰到墙、石柱、地图边缘停在碰撞点；落点在怪身体里时再往前走一点出来。突进途中不受伤害；被定身时原地出刀、不突进也不无敌。剑气仍从起点打满原射程，所以穿过的怪都被打到；精进后的后续穿刺沿第一刺的剑路发出。整招含收招锁摇杆，收招由0.08秒延长到0.23秒。全部由已存的动作时钟推出，存档不加字段。
- 测试 `tests/xianxia-skill-motion-lock.test.mjs` (n)–(q)；游戏内验证见 `scripts/verify-character-motion-polish.cjs`，截图 `*-lunge-mid-dash.jpg`。
