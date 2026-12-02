# 暂缓任务记录

用户于2026-12-02确认：以下任务先记下，后面再处理。处理前先看对应日期目录的 README 和 request JSON。

| 任务 | 现状 | 预计花费 | 资料 |
| --- | --- | --- | --- |
| 重做白虎受击/死亡 | 受击只是转头；88帧起身体出画底边，死亡停在跪姿，没有倒地 | 10 CU | `design/xianxia-motion-2026-12-01/` |
| 重做受击偏弱的怪物（熊将、鹰将等） | 受击是正放再倒放的小幅后仰，打击感弱 | 每个 10 CU | `design/xianxia-motion-2026-11-30/` |
| 鳄将死亡造型（可选） | v2 已接入；倒地后更像四足鳄鱼，围裙基本消失，只剩腰带。用户不满意再重做 | 10 CU | `design/xianxia-motion-2026-12-02/` |
| 重新打微信小游戏包 | 上次是11-28打的，还没有受击/死亡动作 | 免费 | `WECHAT_REMOTE_BASE_URL=http://192.168.31.22:8091/ npm run cocos:build:wechat` |
| 修 `verify-weapon-actions-ui` | 在“仅普攻”这一步失败，受击/死亡改动之前就存在 | 免费 | `scripts/verify-weapon-actions-ui.cjs` |
| 微信真机测试与 ASTC 决定 | 等用户登录微信开发者工具 | 免费 | — |
