# 剑阵音效（2026-12-04）

用户要求：九天雷火剑阵是雷＋火；两仪剑阵是石磨盘旋转摩擦，夹着剑雨落下。

- 新素材：`freesound/`，全部是 Freesound 上 CC0（公共领域）的录音，用公开的高质量试听 mp3。逐条来源、作者、页面见 `freesound-manifest.json`；搜索脚本 `search_freesound.py`（只收 CC0）。原文件不改不删。
- 也复用了 `../xianxia-hit-sfx-2026-12-01/sonniss/` 的刀剑录音。
- 合成：`python3 build_formation_sfx.py`（产物到 `out/`），`--install` 复制到 `cocos-pilot/assets/resources/tower-skill-fx/`。
- 试听：`preview.html`（需经本地服务器打开），有新旧对比。

## 游戏内

逻辑：`js/xianxia/TowerHitFeedback.js` 的 `formationCues` / `grindingFormation`，播放在 `cocos-pilot/assets/scripts/TowerHitImpact.ts`。只读状态，不改战斗。
- 九天雷火：起阵出现时播 `leihuo-charge`（电光蓄势），释放瞬间播 `leihuo-strike`。后者按真实节拍做成：8 道雷剑每 0.15 秒一声炸雷，停一拍，1.35 秒合围炸雷＋火焰爆燃，随后地火噼啪声。雷剑命中不再叠落剑声，合围命中仍有重击声。
- 两仪：阵存在期间循环 `liangyi-grind`（石板重摩擦＋石门＋风车磨坊低频转动，0.75 Hz 起伏），淡入 0.3 秒、到期前 0.4 秒淡出；每次落剑提前 0.1 秒播 `liangyi-rain-a/b`（每第三剑是双剑）。命中怪物的落剑声保留。
- 暂停时剑阵声一起暂停，恢复后接着播；结算或死亡时停止。
- 四象剑阵（两仪进化）未改动。
