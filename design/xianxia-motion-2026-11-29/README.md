# 2026-11-29 受击/死亡：熊、狼将、蛇、虎、隼（50 CU）

同 11-28 做法：一条 5 秒视频"受击→回正→再受击倒地"，拆成 hit（0.4 秒）和 death 两段。熊的母图（百炼时期的 reference-green.png）今天首次上传到 Scenario：asset_SDvLSSpFg7ZQxKYPWxmGku6X。

| 片段 | job | 视频 asset | seed | 结果 |
|---|---|---|---|---|
| bear-hit-death | job_3RrfaVxWpwEa5TnAme13jLhN | asset_wW1uUNYChcfSZcZw8QEZURAH | 202611291 | 抢救通过：8–34与86–109背景闪白/黄/红（无法抠像）且受击几乎不动；受击借70–76倒地起势来回播放，死亡70–84趴倒+110起静止。 |
| wolf-humanoid-hit-death | job_8SSbbJSG7rck1uDR5cshEMk6 | asset_ecP4jLBnjQ2a94yNEoSG2ENo | 202611292 | 抢救通过：16–30刀光和光环，跳过；受击用74–84仰头后撤来回播放，死亡84–116跪倒前扑。 |
| snake-hit-death | job_pMbvuJj4kQxR7GLEMUer7GKb | asset_fyar95VtVUiuvjKUWdMFTkEQ | 202611293 | 抢救通过：受击2–8头被甩向左侧来回播放（10–28红色拖痕和血点，跳过）；死亡74–96颈部瘫软盘身摊平。 |
| tiger-hit-death | job_YvvqCjzEvzz5duKj3xk2g1e3 | asset_mVzWR2Uu4KuY7wxb8Eyjvhcf | 202611294 | 通过：受击24–40低头躲闪、尾巴扬起；死亡70–94趴倒，82起尾尖贴右边，边缘渐隐；74–76头部略偏灰。 |
| falcon-hit-death | job_eFX15P4BhbGbbRVmv2jTHaLd | asset_PgzCCrrdo3T7m7MZWBJCzQfh | 202611295 | 抢救通过：17–23扭转带运动模糊和绿边，跳过；受击24–52翅膀上扬后仰，散落羽毛由despeckle去掉；死亡96–120收翅坠落。 |

- 导出：`export.py`（复制自 11-28）。五张图集都有空位，不用重排，原帧尺寸不变。
  - 熊 3840×2880→3840×3648（64 帧）；狼将 3840×3168→3840×3936（72）；蛇 3840×3360→3840×4000（93，新帧 320 格）；虎 2880×2880→3840×3168（55）；隼 3840×2688→3840×3456（87）。
- 运行时无代码改动：11-28 已接好"有 hit 就播受击、有 death 就播死亡"。
- 真实游戏：五个族系的普通怪在 1280×720 与 844×390 下逐帧确认受击、死亡和清理，截图在 `game-review/`；普攻、技能、发射物验收通过。
