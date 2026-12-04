# 剑破虚空裂隙 第三批复审：可选方案（待用户选择）

起因：用户试玩反馈“剑破虚空的效果不是很满意，没有了空间被撕裂的效果，撕裂后黑暗的虚空表现的也不好”（`batch3-review.json` B3-1）。`line-rift-ink-v2` 是一条均匀墨笔，看不出撕开的过程、撕边和虚空的层次。三个方案都按规则 95 来做：水墨风格，暗底上靠纸白撕边保证可见，不用电蓝。v1、v2 和参考原图都保留，选定后另存新版本。

| 文件 | 内容 |
|---|---|
| `history-reference-v1-ink-v1-ink-v2.png` | 历史三版：参考原图（蓝白撕口）、batch 2 的 ink-v1、batch 3 的 ink-v2 |
| `option-a-texture.png` / `option-a-candidate.png` | 方案 A 的候选纹理（816×344，透明底），本地派生，0 CU |
| `option-a-mock.png` | 方案 A 在 1280×720 和 844×390 下的四个时刻：细缝、撕口推进、全开、合拢 |
| `option-bc-timeline.png` | 1280×720 原大的 6 帧时间线，用方案 A 纹理示意 B、C 的构图和节奏 |
| `mock_a.py`、`mock_c.py` | 生成上述示意图的脚本（结果确定，可重复运行） |

示意图是离线合成，没有在真机上拍。拉伸方式和 `SwordLineArt.drawRift` 一致：长度约 980px，最大开口 154px。

## 方案 A：纯本地处理（0 CU）
- **纹理**：从 `line-rift-reference-v1` 的撕口轮廓派生，保留锯齿撕边。闪电式的长尖刺压到 ±16px 以内，再加细碎的撕纸纤维毛边。
- **撕边**：纸白窄边，宽 2–9px，沿边宽窄变化，外缘带纤维毛刺。外面先洇一层淡墨，再加一层很淡的灰蓝晕，没有电蓝。
- **虚空分层**：靠边一圈中墨（翻起的纸背阴影），向内是浓墨，最深处更黑。中间叠低频墨云的浓淡，还有几颗极淡的纸白微点。
- **代码改动**：开口不再整条同时变高。裂隙分成 8–10 段（SpriteFrame 子矩形），从剑出发处向剑尖逐段撕开，前面保留纸白细缝。时序参数（0.5 s 开始张开、1.3 s 开始合拢、1.82 s 结束）、最大开口 154、伤害和判定都不变。
- **可见度**：1280×720 下全开时撕边清楚，虚空明显比背景暗。844×390 下撕边仍可见，但虚空里的墨云层次基本看不出，只剩“中墨边、黑芯”两层。
- **局限**：撕边是静态纹理，只做高度伸缩，没有逐帧的纸边翻卷。

## 方案 B：助手写 prompt，用户出静态图（0 CU）
- **做法**：用户出一张更有手绘感的撕口图。图上画出翻卷的纸边、撕裂纤维，以及虚空内的远近层次：远处淡墨云山和更深的墨。助手审核、去背，再缩到 816×344 后接入。动态部分沿用方案 A 的分段推进代码。
- **可见度**：撕边是手绘造型，1280×720 下比 A 更像撕纸。844×390 下和 A 差不多：撕边可见，深处细节会变弱。
- **代价**：要等用户出图。可能需要一两轮修改。

## 方案 C：Scenario 视频（需要用户批准额度）
- **做法**：用视频模型生成一段完整的“撕开、停留、合拢”。纸边翻卷和虚空里墨云的流动都由逐帧画面表现。本地去背、截取约 16–24 帧，做成序列图接入。
- **额度**：`model_pruna-p-video-2` 生成 5 秒片段，dry run 报价 **25 CU/次**（team "Akubizhang’s Organization"，project "Default Project"，只做了估价，没有扣费）。按以往的经验大概需要 1–2 次，即 25–50 CU。
- **可见度**：1280×720 下动态最强。844×390 下序列帧需要按原生分辨率检查清晰度。
- **代价**：视频去背和拉伸到不同长度比较麻烦，返工风险最大。序列图要占更多资源。

## 方案 B 的出图 prompt
见本批交付消息，和本文件同步：

```
2D game VFX texture, Chinese ink-wash (shuimo) painting style, a single long horizontal TEAR in space, like rice paper ripped open, wide aspect about 2.4:1, the tear fills ~90% of the width and ~45% of the height, pointed thin slit at both ends, widest a little left of centre.
Torn edges: paper-white (#ECEEE8) ragged rice-paper lips with visible torn fibres and small curled flaps peeling outward, uneven thickness, irregular small jagged tears (NOT lightning, NOT tall spikes, NOT electric), a faint grey ink bleed just outside the lips.
Inside the tear: a deep layered void — just inside the lips a band of mid grey-blue ink (#465662) like the shadowed back of the paper, then dense ink (#16212A), the deepest centre near-black (#080C11); soft drifting ink-cloud wisps and very faint distant ink mountains inside the void for depth, two or three tiny pale specks far inside.
Palette strictly black, white and grey ink with at most a very faint cool grey-blue tint; no cyan, no neon, no glow bloom, no purple, no colour.
Flat solid pure green (#00FF00) background everywhere outside the tear, no shadow on the background, no frame, no text, no characters, no sword, centred, orthographic front view, crisp edges, high resolution (at least 2048 px wide).
```
