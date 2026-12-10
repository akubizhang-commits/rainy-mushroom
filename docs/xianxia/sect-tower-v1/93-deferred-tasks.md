# 暂缓任务记录

用户于2026-12-02确认：以下任务先记下，后面再处理。处理前先看对应日期目录的 README 和 request JSON。

| 任务 | 现状 | 预计花费 | 资料 |
| --- | --- | --- | --- |
| 重做白虎受击/死亡 | 2026-12-09 并入下文 M3 | 10 CU | `design/xianxia-motion-2026-12-01/` |
| 重做受击偏弱的怪物（熊将、鹰将等） | 受击是正放再倒放的小幅后仰，打击感弱 | 每个 10 CU | `design/xianxia-motion-2026-11-30/` |
| 鳄将死亡造型（可选） | v2 已接入；倒地后更像四足鳄鱼，围裙基本消失，只剩腰带。用户不满意再重做 | 10 CU | `design/xianxia-motion-2026-12-02/` |
| 重新打微信小游戏包 | 上次是11-28打的，还没有受击/死亡动作 | 免费 | `WECHAT_REMOTE_BASE_URL=http://192.168.31.22:8091/ npm run cocos:build:wechat` |
| 修 `verify-weapon-actions-ui` | 在“仅普攻”这一步失败，受击/死亡改动之前就存在 | 免费 | `scripts/verify-weapon-actions-ui.cjs` |
| 微信真机测试与 ASTC 决定 | 等用户登录微信开发者工具 | 免费 | — |

## 2026-12-09 动作补缺的视频项（暂缓）
用户于2026-12-09选择“B”：今天不做以下四条视频，先接入免费项（M1、M2、P1、P6、M6）。
暂缓原因：Scenario 要求绑定付款方式。P2 报价 10 CU 正常，正式提交返回 402 `payment_method_required`（“Add a payment method in the Scenario web app to use your free Creative Units. It must not already be used by another Free team.”，trace mcpt_kEbTEjX3fPbbhY9pZ8zEN77Q），未建 job、0 CU。以后在 Scenario 网页给团队添加付款方式后再补。
完整请求（可直接提交）：`design/xianxia-motion-2026-12-09/deferred-video-requests.json`；盘点见 `docs/xianxia/reports/motion-audit-2026-12-09/`。
共同参数：P-Video 2 Pro（`model_pruna-p-video-2-pro`），团队 team_Ur9UBLcjfvXmu2iaNKV7cFVh，项目 proj_k6xCHLGuh1JrUQ7Vzo8vsZYV，5秒、480p、mode cost、promptUpsampler off，只传 image（首帧），不传 lastFrameImage。每条约 10 CU。流程：逐条提交前贴 prompt/参考图/参数，生成后贴帧总览和游戏速度预览，用户验收后才导出接入；返工先问。

| ID | 内容 | 参考图 | seed | 预计 |
| --- | --- | --- | --- | --- |
| P2 | 掐剑诀重做（现母图，浅蓝内衣） | `asset_KJ3LZ3AXDZ4hKZLKaKSJB5ks` | 202612091 | 10 CU |
| P3 | 一剑开天：原地双手举剑过顶→下劈，不跳 | `asset_KJ3LZ3AXDZ4hKZLKaKSJB5ks` | 202612092 | 10 CU |
| P5 | 角色受击+死亡：受击→回正→再受击倒地，拆两段 | `asset_KJ3LZ3AXDZ4hKZLKaKSJB5ks` | 202612093 | 10 CU |
| M3 | 白虎Boss受击/死亡重做：明显后仰，完整倒地且不出画 | `asset_sdvagHTpWgSxuFactVjRZgvD` | 202612094 | 10 CU |

### P2 prompt
```
Animate the exact character in the image, preserving the silver-white high ponytail, blue eyes, androgynous youthful face, pale blue inner robe, white outer robe, silver sash, jade pendant with blue tassel, white trousers, white boots and the straight silver sword held in the same hand. Fixed orthographic camera, no camera movement, no zoom, constant character scale. The character stays in right-facing three-quarter side view for the whole clip: face and chest point to the right side of the frame, never toward the camera, never toward the left, the back is never shown. Solid uniform #00FF00 background, no floor, no shadow, no text, no particles, no glow, no magic effects, no motion trails, no motion blur. A calm spell-casting hand seal, standing in place: first the feet settle side by side into a steady upright stance. The sword hand brings the sword in to rest beside the waist with the blade pointing forward to the right and slightly upward. Then the free hand rises in front of the chest and forms a sword-finger seal: index and middle finger straight together pointing straight up, the other fingers folded, the fingertips just below the chin, the face never covered. Hold this seal pose very still for about two seconds, only the hair and robe hem moving gently. Then the free hand lowers back to the side and the character returns to the relaxed ready stance. The sword stays fully inside the frame, keeps its full length and never bends. No walking, no stepping, no jumping, no turning, no crouching. Sleeves stay close to the arms.
```
### P3 prompt
```
Animate the exact character in the image, preserving the silver-white high ponytail, blue eyes, androgynous youthful face, pale blue inner robe, white outer robe, silver sash, jade pendant with blue tassel, white trousers, white boots and the straight silver sword held in the same hand. Fixed orthographic camera, no camera movement, no zoom, constant character scale. The character stays in right-facing three-quarter side view for the whole clip: face and chest point to the right side of the frame, never toward the camera, never toward the left, the back is never shown. Solid uniform #00FF00 background, no floor, no shadow, no text, no particles, no glow, no magic effects, no motion trails, no motion blur. One heavy two-handed overhead cleave, standing in place: the feet plant wide and firm. Both hands grip the hilt together and slowly raise the sword straight up above the head, the blade pointing to the sky, the body stretching tall; hold that raised pose for a moment. Then cleave straight down in one powerful vertical chop in front of the body to the right, the knees bending into a low stance, ending with the blade level and pointing forward right at knee height. Hold the end pose briefly, then straighten up into the relaxed ready stance with the sword in one hand. The sword stays fully inside the frame, keeps its full length and never bends. No jumping, no stepping forward, no spinning, no turning around. Hair and robe follow with slight delay.
```
### P5 prompt
```
Animate the exact character in the image, preserving the silver-white high ponytail, blue eyes, androgynous youthful face, pale blue inner robe, white outer robe, silver sash, jade pendant with blue tassel, white trousers, white boots and the straight silver sword held in the same hand. Fixed orthographic camera, no camera movement, no zoom, constant character scale. The character stays in right-facing three-quarter side view for the whole clip: face and chest point to the right side of the frame, never toward the camera, never toward the left, the back is never shown. Solid uniform #00FF00 background, no floor, no shadow, no text, no particles, no glow, no magic effects, no motion trails, no motion blur. Standing in place in a relaxed ready stance, the character is struck by an invisible blow from the right: the head and upper body jerk back and the shoulders hunch for an instant, one foot slides half a step back, then the character recovers and returns to the exact original stance and holds it still for a moment. Then the character is struck again and is defeated: the knees buckle, the character drops to one knee, then slumps and falls backward to the left side onto the ground, lying still on the back with the sword resting beside the body until the end. The whole body, both feet and the sword always stay inside the frame with wide margins. No blood, no wounds, no rolling, no thrashing, no getting up again, no turning toward the camera.
```
### M3 prompt
```
The exact upright white tiger warrior in the reference stands in place, then is struck by an invisible blow: the whole upper body and head jerk sharply back, the shoulders recoil and one foot slides half a step back, then it recovers and returns to the exact original pose and holds it for a moment. Then it is struck again and dies: the knees buckle, it drops to its knees, then slowly topples sideways onto the ground and lies flat on its side, completely still until the end. Keep the same view direction, white tiger head, white and black striped fur, silver hair, armor, belt and kilt. Exactly two arms and two legs. The kilt keeps its colour. The character is small in the frame and the whole body, including the lying pose, stays inside the frame with wide margins at all times, never touching the bottom or side edges. No walking, turning around, rolling over, thrashing, falling toward the camera, blood, wounds, weapon. It stays at the same spot and does not move across the frame. Fixed camera, fixed size, pure uniform bright green #00FF00 background. Do not change any colours or tint. No motion blur, motion trails, afterimages, speed lines, smears, glow, energy, coloured light, liquid, spray, projectile, particles, dust, rocks, cracks, shockwave, rings, shadow or text.
```
