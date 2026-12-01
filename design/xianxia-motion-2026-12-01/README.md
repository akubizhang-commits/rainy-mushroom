# 2026-12-01 受击与死亡动作（第四批）

本批为犀牛、牦牛、白虎、蛇后、鳄将制作受击（hit）与死亡（death）片段，每家族一条 5 秒 P-Video 2 Pro 视频（480p，10 CU），共 50 CU。流程同 2026-11-30，`export.py` 由 11-30 复制。

| 家族 | 任务 | 结果 | 取帧说明 |
|---|---|---|---|
| rhino | job_s1FFMAzPnupCjPmWgvFYH6Pc | 接入 | 碎石已去除；52-80 变绿跳过；死亡前扑撑地，角尖碰下边做淡出 |
| yak | job_4atBmhtio383qG3yG9weWW47 | 接入 | 受击 24-26 仰头；死亡跪倒前扑，蹄子碰下边做淡出 |
| white-tiger | job_9DDX6fat2Gv9woTXdtrYiKcu | 接入 | 受击幅度小（转头）；88 起身体超出下边，死亡停在跪地垂头 |
| snake-lady | job_HgnRq8UD5iXNJwDdkJsRvMEz | 接入 | 受击后仰甩尾；死亡侧倒在盘尾上 |
| crocodile-humanoid | job_inKth65RVwBpvS6UZWddQimy | 未接入 | 参考图主体太小（约 40%），放大近 2 倍后发糊；受击头部出画 |

图集：犀牛、牦牛、白虎按 4096 宽重排，原 480 格缩为 384；新帧 384 格（白虎 256 格）。蛇后已重排过，本次吐息片段由 320 格缩为 256 格。

验收：`game-review/` 为真实游戏中 Boss 版本在 1280 与 844 宽横屏下的受击、死亡截图。原视频与 raw-frames 保留在本地，不入库。
