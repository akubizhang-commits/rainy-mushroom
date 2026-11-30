# 九天雷火剑阵（2026-11-14，替换青莲／七星，0 额度）

用户选定九天雷火剑阵，地面阵印由用户按 `art-brief/` 的 prompt 出图。等图期间先把玩法和时间轴做好，用程序绘制的占位阵印。用户阵印图已接入（见“阵印图”一节）。之前的尝试（莲花漩涡、剑莲、七星星盘、北斗七星）都保留在 `../xianxia-qixing-2026-11-14/`。

## 玩法（技能 ID 仍为 sj_qinglian，显示名"九天雷火剑阵"）
- 冷却 8 秒、法力 8、起阵 0.8 秒、伤害曲线都不变；持续 2.1 秒；不限目标，不减速。阵留在施放处，不随朝向旋转。
- 阵印半径 200。外圈 8 个节点在半径 150 上（按用户阵印图上 8 个雷印的实测位置，原为 132），从正上方起顺时针排列；中心是主阵眼。参数见 `TowerGrowth.js` 的 `LEIHUO`。
- 判定 10 次，间隔 0.15 秒：
  - 第 1–8 次：雷剑依次劈落节点，每个节点半径 75 内的目标受整招预算 60%，同一目标只算最近的节点。
  - 第 9 次：蓄势停顿，不结算伤害。
  - 第 10 次（1.35 秒）：中心主剑落下、雷火合围，阵内所有目标受 40%。
  - 单个目标最多 100% 预算，和原来相同。节点在半径 95–178 的环带内没有空隙；中心和最外缘只吃合围那一下。
- 以下是助手按之前的方案默认决定的，用户可改：
  - 地火只有表现，不额外造成伤害。
  - 没有做"克制阴邪"加成，游戏里没有怪物阴邪标签。
  - 伤害分配沿用 60/40。
- 存档 schema 96（本轮未提交改动里已升过一次，注释改为九天雷火）。

## 表现（占位版）
- 起阵：阵印放大浮现，外圈火环带 36 道火舌缓慢旋转，8 个雷印闪亮，中心阵眼。
- 八雷：每次落剑前先有一道折线闪电劈下，雷剑垂直落地插住不拔；落点出现冲击圈（就是 75 像素的判定范围），节点上留下跳动的地火。
- 蓄势：中心聚光。
- 合围：金色主剑落在中心，8 个节点之间连成一圈闪电，整个阵印闪亮，然后淡出。
- 地面层画阵印和地火；闪电、剑和冲击圈画在怪物上方。用户的阵印图到位后替换占位阵印，节点位置不变。

## 改动文件
- 根目录 js（已同步）：`TowerGrowth.js`（`LEIHUO`、规则、名称）、`TowerSkillForms.js`（`leihuoNodes`、`leihuoPulseShare`）、`TowerRun.js`、`TowerSkillPresentation.js`、`TowerCampaign.js`、`TowerWeapons.js`。改前文件在 `../xianxia-qixing-2026-11-14/before/`（相对上次提交）。
- Cocos：`QinglianFormationArt.ts`（`leihuoFrame` 时间轴）、`QinglianVortexArt.ts`（绘制）、`TowerView.ts`（传入落剑层，一处）。
- 测试：`xianxia-tower-skill-forms.test.mjs`（雷火 3 条）、`qinglian-formation-art.test.mjs`（重写 3 条）。

## 验证
- 全量 `npm test` 2402/2402 通过。
- 构建成功。`shots.cjs` 在演武场真实施放：
  - 10 次判定在第 0、0.15、…、1.35 秒，每次都在一帧以内。
  - 站在节点上的怪受到 225（60%）+ 150（40%）；角色身边那只怪只吃合围加角色普攻。
  - 两种宽度都检查了，结束后清理干净，存档不变，没有页面报错。
  - 汇总图 `game-review/montage.png`。

## 阵印图（用户出图，0 额度）
- 原图 `source/plate-user-original.png`（来自 `~/Downloads/雷火交织的魔法法阵.png`，约 1254²，黑底）。
- `prepare.py`：黑底按最大通道转透明并反预乘，按 8 个雷印的重心重新居中，方形裁切后缩到 1024，输出 `leihuo-plate-v1.png` 和 `plate.json`。
- 实测：8 个雷印角度与 0°/45°…偏差不到 1.2°，节点环 359.2 px（1024 图内），火环外缘 468.9 px。游戏里按节点环 150 缩放，阵印直径约 428，火环外缘约 196，和判定半径 200 一致。
- 运行图复制到 `cocos-pilot/assets/resources/tower-skill-fx/leihuo-plate-v1.png`，构建已生成 meta。加载失败时退回程序阵印。
- 接图后：定向测试 91/91 通过；构建成功；`shots.cjs` 两种宽度通过，10 次判定时间不变，节点上的怪 375（225+150），中心附近的怪只吃合围，阵外 0。截图在 `game-review/`，占位版截图在 `placeholder-review/`。
## 地火伤害（2026-11-29 用户确认）
- 每个节点被雷剑劈中后燃起地火 0.9 秒，在劈中后 0.3、0.6、0.9 秒各灼烧一次，每次整招预算 5%，同样只计离目标最近的节点。
- 判定从 10 次增加到 14 次，最后一次在 1.95 秒，持续时间仍为 2.1 秒；第 9 拍没有雷剑，但可能有地火。
- 单个目标最多 60% + 15% + 40% = 115%，比原来多 15%。参数在 `LEIHUO.fireShare / fireTicks / fireEvery / pulses`。
- 地火画面改为烧 0.9 秒后在 0.15 秒内熄灭，和伤害一致。存档升到 schema 97（见 `../xianxia-save-readonly-2026-11-29/`）。
- 验证：全量 `npm test` 2401/2402，唯一失败是时间轴测试仍按"地火烧到结束"断言，已改为 0.9 秒后熄灭，单独重跑 3/3 通过；构建成功；`shots.cjs` 两种宽度 PASS，14 次判定在 k·0.15 秒，节点上的怪 432（375×1.15），中心附近只吃合围，阵外 0。截图 `game-review/`；接图前一版移到 `game-review-v1-plate/`。
## Scenario 动态素材（准备好，未生成）
- `scenario/thunder-request.json`：复用 M13 用户雷柱图（去绿铺黑底 `scenario/thunder-first-frame-black.png`）做图生视频，雷柱闪烁劈落。
- `scenario/fire-request.json`：文生视频，黑底小团地火循环。
- 两条都用 P-Video 2 Pro，480p、cost 模式、5 秒，dry_run 每条 10 CU（768p speed 为 35 CU）。
- 2026-11-29 北京时间 11:00 前后其他会话已用掉当天 50 CU，本次未提交生成。
## 合围表现（2026-11-29 用户同意）
- 去掉合围时整盘的黄色罩色，改为沿阵印火环（图内 468.9 px）亮一圈：宽橙带、金线、白芯三层，随淡出略微外扩。截图 `game-review/`（上一版在 `game-review-v2-fire/`）。
## 固定阵位、地火粒子、阵法动起来（2026-11-29 用户反馈）
- 固定阵位：起阵 0.8 秒内阵印不再跟着角色走，落阵位置就是开始起阵的位置（`TowerRun.js` 起手循环里九天雷火不更新 c.x/c.y，落阵用 c.x/c.y）；其他技能的起手不变。新增测试：起阵期间角色走开，阵仍落在起点。
- 地火：去掉三角形，改成火舌粒子。每个燃烧节点 8 片火舌循环升起、膨胀、淡出（白黄→橙→红），底下一团橙色底光，全部叠加混合。火舌贴图是程序生成的柔边粒子贴图。
- 动起来（`leihuoMotion`，只依赖时间，暂停和重播画面一致）：
  - 起阵时阵印从 -60° 旋入，第一剑落下时正好对齐节点，之后不转。
  - 从用户阵印图里抠出外圈火环，两层反向缓慢旋转叠加，火环在流动。
  - 抠出蓝紫雷纹，每 50 毫秒随机明灭，雷纹噼啪闪动。
  - 一道光沿 8 个雷印绕圈追逐，阵眼呼吸发光，火环上飘火星。
- 叠加混合：Cocos 3.8 的 UIRenderer 只公开源混合因子，代码里同时设置两个私有因子并立即重建材质，否则不生效（第一版就是没生效，火舌发灰）。
- 新素材（0 额度，本地处理，`prepare-motion.py`）：`leihuo-fire-v1`、`leihuo-bolt-v1`（512²）、`leihuo-glow-v1`（128²）、`leihuo-flame-v1`（64×128）。图层对照 `motion-layers.png`。
- 验证：全量 `npm test` 通过；构建成功；`shots.cjs` 两种宽度 PASS；`motion-clip.cjs` 录 1280 宽每 1/30 秒一帧，起阵时角色向右走 120，阵仍落在起点，PASS。视频 `motion-clip/leihuo-motion.mp4`，帧拼图 `motion-clip/contact.png`，火舌放大 `motion-clip/zoom-fire.png`。上一版截图在 `game-review-v3-rimflash/`。
- 未做：真机帧率。每次施放约 70 个精灵，叠加混合会打断合批。
## 色调统一（2026-11-29 用户：颜色/色调保持和游戏风格一致）
- 对照：演武场真实施放两仪、三才、四象和九天雷火，同一位置截图，统计亮区饱和度：两仪 6、三才 21、四象 41、九天雷火 52（霓虹橙红+电紫，最艳）。对照图 `tone-review-v1/tone-sheet.png`。
- `grade.py`：阵印图饱和度 ×0.6，紫色向淡蓝（215°）偏，橙红略向金偏，高光压一点，透明度 ×0.9，出 `leihuo-plate-v2.png`（v1 保留）。`VERSION=v2 prepare-motion.py` 从 v2 重新抠火环和雷纹层（`leihuo-fire-v2`、`leihuo-bolt-v2`）。
- 程序色同步收淡：雷电改淡冷蓝，火焰改朱金，落点闪光、雷印光、阵眼光、地火底光和落剑着色都降饱和、略降亮度。
- 结果：亮区饱和 52→32，在三才和四象之间。对照图 `tone-review/tone-sheet.png`，脚本 `tone-shots.cjs`、`tone-sheet.py`。
- 验证：全量 `npm test` 通过；构建成功；`shots.cjs`、`motion-clip.cjs` PASS；上一版在 `motion-clip-v2-impact/`、`game-review-v5-impact/`。
## 精修与打击感（2026-11-29 用户：现在的可以接受，精修并加强打击感）
- 修正：原来的打击感把"最后一次判定"当末击，雷火改版后最后一次是地火，合围反而只是轻击。现在每次命中带 role（thunder / finale / fire，`leihuoPulseRole`），按 role 定档：
  - 雷剑：中档，落剑音效 drop，受击定格 0.05 秒，轻微镜头震动。
  - 合围：重击，重击音效 heavy，定格 0.1 秒，镜头冲击（kick 0.5）。
  - 地火：轻微受击，不出声、不震。
  - 受击形变改为向下压（rain），力度 雷剑 1.05、合围 1.6、地火 0.3。只改表现，伤害和判定不变。
- 落点：每道雷剑落地时白蓝闪光（叠加，罩住怪物），12 道火花沿地面飞散。
- 合围：中心大白金闪光，冲击波从中心扩到阵印边缘，28 道火花。
- 落剑：下落时剑柄上方拖一道光尾，落地消失；雷电改为紫色外晕、蓝色主体、白芯三层。
- 验证：全量 `npm test` 通过；构建成功；`shots.cjs`、`motion-clip.cjs` PASS。视频 `motion-clip/leihuo-motion.mp4`，帧拼图 `motion-clip/contact.png`；上一版在 `motion-clip-v1/`、`game-review-v4-motion/`。
- 未做：真机帧率和音量听感。
## 技能图标（2026-11-29 用户出图，已接入）
- prompt 见 `icon-brief/prompt.md`，参考图 `icon-brief/existing-icons.png`。
- 原图 `icon-brief/source/icon-user-original.png`（来自 `~/Downloads/火焰雷霆剑之魔法徽印.png`），旧青莲图标保留为 `source/previous-qinglian-icon.png`。
- `icon-brief/prepare.py`：纸色校正到宣纸底，整幅缩到 84% 并羽化边缘（原图几乎铺满画布，同系列留白更多），前景饱和度乘 0.62（同三才降饱和做法），平均饱和度 20.1→11.9，两仪 12.9、惊鸿 11.9、三才 10.6。对比图 `icon-brief/review.png`。
- 运行图替换 `cocos-pilot/assets/resources/tower-skill-icons/sj_qinglian.png`，图标测试 11/11 通过。
## 待做
- 地火、雷电：Scenario 动态素材可选，现有粒子版先用。
- 雷电、地火用 Scenario 动态素材（用户已同意）：额度恢复后按 `scenario/` 请求生成，替换程序闪电和地火三角。
- 群体强度没有跑流派曲线。
