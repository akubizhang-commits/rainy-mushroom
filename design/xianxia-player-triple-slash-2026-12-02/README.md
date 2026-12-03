# 2026-12-02 剑修三连斩（A1）· 预览阶段

规划见 `docs/xianxia/sect-tower-v1/94-player-skill-motion-plan.md`。纯表现，不改变游戏中人物位置。尚未接入游戏。

- 参考图：`reference-padded.png`，由已认可的右向落地母图 side-pose-v2（asset_r6e37HqgDQgduGXF2fQziBfN）贴到 1920×1920 绿底上，给举剑留边。上传为 asset_KJ3LZ3AXDZ4hKZLKaKSJB5ks。
- 两段视频共 20 CU，记录见 `triple-slash-request.json`；原视频与抽帧本地保留，不入库。
- 预览：`preview/index.html`（v1、v2、拼接三个动图）；`triple-slash-contact.png`、`triple-slash-v2-contact.png` 为逐帧总览。
- 两版的共同问题：第二刀都转身面向镜头并向左横扫，和技能向右出剑的方向不一致。
- 2026-12-02 方案1拼接（不花额度）：`splice_v3.py` 生成 `preview/mix-v3.gif` 和 `splice-v3-contact.png`。v2 第12–40帧 + 游戏内挥剑（atlas 22–31，按12fps翻倍；剑是预览用的直线示意）+ v2 第85–86、91–108帧 + 待机。去掉了第87–90帧袖子糊帧和第一刀后的长停顿。
  - 问题：第一刀和中间那刀都是“举剑向前下劈”，区分度低；第三刀起手的85–86帧仍是正面朝镜头，接91帧时直接跳到下蹲收势，看不到下劈过程。
- 2026-12-03 重做第二刀（10 CU，seed 202612024）：`horizontal-slash.mp4`，逐帧总览 `horizontal-slash-contact.png`，抽帧在 `horizontal-slash/raw-frames/`。从左向右的平横斩方向对了，但身体比要求更朝正面；第67–72帧剑尖有一点青色光，接入时要去掉。
- `splice_v4.py` → `preview/mix-v4.gif`、`splice-v4-contact.png`：v2 第一刀 + 新横斩第50–78帧 + v2 第三刀。三刀已能区分；第一刀接第二刀时身体从侧面转到正面，会跳一下。
