# 2026-12-02 剑修三连斩（A1）· 预览阶段

规划见 `docs/xianxia/sect-tower-v1/94-player-skill-motion-plan.md`。2026-12-03 已接入逐月斩和流云斩，见文末“游戏接入”。

- 参考图：`reference-padded.png`，由已认可的右向落地母图 side-pose-v2（asset_r6e37HqgDQgduGXF2fQziBfN）贴到 1920×1920 绿底上，给举剑留边。上传为 asset_KJ3LZ3AXDZ4hKZLKaKSJB5ks。
- 两段视频共 20 CU，记录见 `triple-slash-request.json`；原视频与抽帧本地保留，不入库。
- 预览：`preview/index.html`（v1、v2、拼接三个动图）；`triple-slash-contact.png`、`triple-slash-v2-contact.png` 为逐帧总览。
- 两版的共同问题：第二刀都转身面向镜头并向左横扫，和技能向右出剑的方向不一致。
- 2026-12-02 方案1拼接（不花额度）：`splice_v3.py` 生成 `preview/mix-v3.gif` 和 `splice-v3-contact.png`。v2 第12–40帧 + 游戏内挥剑（atlas 22–31，按12fps翻倍；剑是预览用的直线示意）+ v2 第85–86、91–108帧 + 待机。去掉了第87–90帧袖子糊帧和第一刀后的长停顿。
  - 问题：第一刀和中间那刀都是“举剑向前下劈”，区分度低；第三刀起手的85–86帧仍是正面朝镜头，接91帧时直接跳到下蹲收势，看不到下劈过程。
- 2026-12-03 重做第二刀（10 CU，seed 202612024）：`horizontal-slash.mp4`，逐帧总览 `horizontal-slash-contact.png`，抽帧在 `horizontal-slash/raw-frames/`。从左向右的平横斩方向对了，但身体比要求更朝正面；第67–72帧剑尖有一点青色光，接入时要去掉。
- `splice_v4.py` → `preview/mix-v4.gif`、`splice-v4-contact.png`：v2 第一刀 + 新横斩第50–78帧 + v2 第三刀。三刀已能区分；第一刀接第二刀时身体从侧面转到正面，会跳一下。

## 游戏接入（2026-12-03）
未花新额度，只用已有的 v2 和横斩抽帧。原视频、抽帧和历次预览都留在主工作区本目录（`*.mp4`、`*/raw-frames/` 不入库）。
- 选帧：第一刀 v2 第12–40帧取偶数帧（15帧，出刀帧30）；第二刀横斩第50–60偶数帧、63、64–78偶数帧（15帧，出刀帧64；61、62剑被身体挡住，取63补转身）；第三刀 v2 第85、86、91、93、95、97、99、102、105、108帧（10帧，出刀帧91；87–90袖子糊帧仍去掉）。共40帧，约每两帧取一帧，相当于2倍速。不带回待机，动作结束后游戏自己回到站立/走路。
- 逐帧护手、握点、剑尖和清除框记录在 `triple-slash-track.json`（480px 原图坐标；`cuts` 记三刀的帧范围和出刀帧）。点位先按细亮线自动找，再逐帧在 `production/track-overlay.jpg` 上核对，第12、14、16、63帧和第50帧手工改过。
- 去剑：沿用 `scripts/prepare-swordsman-motion.py` 的 `repair()`（去剑、补衣袍、抠绿、去绿边），去除宽度16px。剑穿过身体轮廓的地方按周围轮廓补回（闭运算 + 填洞），轮廓外透明。
- 去青光：横斩第66–72帧剑尖青光、v2 第26–34帧剑气残影，在核对过的清除框内整块清掉（框内没有手和衣服）；脚本检查剑尖附近和清除框内不再有青色像素。
- 缩放与对位：身体高330px缩到160（`160/330`），480px 原图缩成约233px，是缩小，在108单位显示尺寸下仍清晰。每格256×384，脚底锚点与 ground-actions 相同 [133.3333, 285.3333]。每刀用一条地面线，避免脚底上下跳；每帧按双脚中点对齐锚点，抵消原视频里身体自己的前移（第二刀前脚踏出约54px），所以游戏里每刀只走真实的12，不会叠加成两步。脚本断言所有帧不被格子裁切。
- 输出：`production/triple-slash.{png,json}`（2048×1920，`clips.tripleSlash.cuts` 记三刀 start/hit/end），同内容复制到 `cocos-pilot/assets/resources/tower-character/`；`production/contact.jpg`（游戏剑按护手和方向画上）、`production/track-overlay.jpg`、`production/preview.gif`（按逐月斩游戏内时间播放）。
- 复现：`python3 scripts/art/prepare_triple_slash.py --source /Users/zhangnu/WeChatProjects/rainy-mushroom/design/xianxia-player-triple-slash-2026-12-02`（原帧只在主工作区；`--source` 只读）。重复运行输出逐字节相同。
- 游戏表现：逐月斩1.3秒三刀；流云斩把同样三刀压进0.56秒；御剑飞行或图集没加载好时退回原挥剑，按三刀各放一遍。
- 已知问题，留给用户体验后决定：第一刀接第二刀时身体从侧面转到正面会跳一下（按要求未改）；第三刀出刀在1.25秒，离动作结束只有0.05秒，蹲姿收势的几帧会很快闪过再回站姿。第12帧剑穿过裤腿处补得略生硬，游戏里被画上的剑挡住。
## 第二批调整（2026-12-04）
没有花新额度，只重新选了第三刀的帧，原视频和抽帧仍只在主工作区。
- 第三刀改为 v2 第83、86、88、89、90帧起手，第91帧出刀，收势帧不变（93–108），共13帧；图集改为43帧，2048×2304。原来只有85、86两帧起手、直接跳到91，看起来像向前刺；现在剑从头顶经竖直、前上方劈到前方。
- 新帧的护手、握点、剑尖记录在 `triple-slash-track.json`：
  - 第83、90帧的剑身用加宽的 `removeSegments` 去掉；
  - 第89、90帧的劈砍残影在核对过的清除框里清掉，框内没有头、手和衣服。
  - 核对图见 `production/track-overlay.jpg`。
- 预览：`production/preview.gif` 按逐月斩0.58秒播放，`production/preview-liuyun.gif` 按流云斩0.65秒播放。
- 游戏表现：逐月斩0.58秒原地三刀；流云斩0.65秒三刀，每刀前进14。御剑或图集没加载好时，仍退回原挥剑，按三刀各放一遍。
## 双月斩复用（2026-12-05）
双月斩原地连挥两剑，直接复用本图集第一刀（斜斩）和第二刀（横斩），按0.18/0.34秒出刀、整招0.42秒播放；御剑或图集没加载好时退回原挥剑，按两刀各放一遍。没有新素材，0 CU。验证见 `docs/xianxia/reports/double-moon-two-swings/`。
