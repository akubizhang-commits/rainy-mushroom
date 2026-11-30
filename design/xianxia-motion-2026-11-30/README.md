# 2026-11-30 受击与死亡动作（第三批）

本批为虎将、熊将、隼将、蝠将、蛛姬补齐受击（hit）与死亡（death）片段。每个家族一条 5 秒 P-Video 2 Pro 视频（480p，10 CU），共 50 CU。

流程同 2026-11-29：一条视频拆成 hit 与 death 两段；带特效、模糊、碰边的帧跳过，受击多为往返播放。`export.py` 由 11-29 复制，新增 `fadeBottom`（下边缘淡出）。

| 家族 | 任务 | 取帧说明 |
|---|---|---|
| tiger-humanoid | job_NRsimexYe96xuwTs3Q4DRZGi | 10-12 模糊跳过；受击 14-20 甩头后仰；死亡 60-74 跪倒，76-78 半起身跳过，80-96 仰倒 |
| bear-humanoid | job_yxnN4WoBsDXTktB5wonFz8qH | 受击 10-24 扭身仰头；死亡 76-90 跪坐前扑，91 模糊跳过 |
| falcon-humanoid | job_Kc9SRJQyRkryUoVkyN8qDgfP | 受击 12-14 往返（掉落羽毛已去除）；死亡先接 12-24 收翅，再接 84-112 跪倒前扑 |
| bat-humanoid | job_2uNVrmZJjwJ1xH5yvvJKmdgW | 受击 12、20 仰头（14-18 翼碰边跳过）；死亡 72-100，碰边帧做边缘淡出 |
| spider-lady | job_jbL42xMtuGtUWDL5oBqRmWFs | 受击 12-14 往返（黑色碎点已去除）；死亡 76-110 上身前扑伏地 |

图集：熊将、隼将、蝠将、蛛姬原图集已满，按 4096 宽重排，原 480 格缩为 384；新帧 384 格（蛛姬 320 格）。虎将仍为 3840 宽。

验收：`game-review/` 为真实游戏中精英版本在 1280 与 844 宽横屏下的受击、死亡截图，均依次播放 hit、death 帧后清理。原视频与 raw-frames 保留在本地，不入库。
