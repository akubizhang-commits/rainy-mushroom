# 青莲剑阵改为"阵纹 + 真剑"（2026-11-14，方案 2，0 额度）

用户反馈：莲花样式不像剑阵。用户选了方案 2：地面只留淡淡的莲花阵纹，上面放真剑。

## 改动（只改表现，判定、伤害、时长都不变）
- `QinglianVortexArt.ts` 重写，类名和对外接口不变，所以 `TowerView.ts` 不用改（这个文件有另一个会话未提交的改动）。改前文件：`QinglianVortexArt.ts.before`。
  - 不再加载旧的漩涡和水池贴图，资源文件保留在 `tower-skill-fx/`。
  - 地面阵纹用 Graphics 画线稿：外圈两道椭圆、阵眼椭圆、8 片大莲瓣和 8 片小莲瓣的轮廓，淡青描边，底下有很淡的填充。
  - 16 把真剑使用御剑术和周天剑阵的同一张 `orbit-sword-v1`：外圈 8 把压在大莲瓣上（距阵眼 0.68R，长度为御剑术的 1.6 倍），内圈 8 把压在小莲瓣上（0.4R，1.15 倍），剑尖朝外。剑按地面透视压扁位置和长度，剑身宽度不变。
  - 整个莲花阵顺时针整体旋转（0.9 弧度/秒），内外圈同向，不反转。
  - 出现：0.45 秒内剑从阵眼飞到莲瓣上，同时淡入。每轮判定（第 0、1、2 秒）阵纹和剑亮一下。结束：最后 0.4 秒淡出，剑稍微向外散开。
- `QinglianFormationArt.ts` 新增纯几何函数 `qinglianSwordLotus` 和参数表 `QINGLIAN_LOTUS`，旧函数保留。
- `tests/qinglian-formation-art.test.mjs` 新增 2 条：剑数、位置、朝外、顺时针、都在阵纹圈内；入场、每轮闪光、淡出散开。改前文件：`qinglian-formation-art.test.mjs`（本目录）。

## 验证
- `qinglian-formation-art`、`xianxia-tower-host-tools`、`xianxia-tower-skill-presentation`、`tower-skill-effects` 共 251 条，全部通过。
- 构建 web-mobile 成功。`shots.cjs` 在演武场放一个青莲剑阵，截取 0.2、1、1.5、2.6、3.8 秒，两种宽度都截了，存档不变，无页面报错。截图在 `game-review/`，汇总图 `montage.png`。
- 注意：无头浏览器的演武场没有加载地面贴图，会用一层不透明的兜底底色盖住青莲层。截图时脚本把青莲层临时挪到底色上面（`debug-layer-raised.png` 是排查时的截图）。真实游戏里地面贴图加载后不会遮挡，旧版漩涡也是同一层。

## 可调参数（`QINGLIAN_LOTUS`）
旋转速度 `spin`、剑长 `outer.length`/`inner.length`、剑位半径、莲瓣宽度 `bigPetalHalf`/`smallPetalHalf`、入场时长 `entry`、闪光时长 `flash`。
