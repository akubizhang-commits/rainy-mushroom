import { shadowHitFeedback } from './TowerShadow.js'
import { castActionTiming } from './TowerSkillTiming.js'
import { SANCAI_COLORS } from './TowerSancaiMotion.js'

// Visual-only tiers. No timers, RNG, world-coordinate writes or combat control.
export const HIT_PROFILES = Object.freeze({
  // 2026-12-05 打击感精修第一批：普攻补轻档命中反馈（小闪光、小后仰、轻声，无震屏）。
  basic_attack: { shape: 'slash', strength: .7, duration: .12 },
  evo_wanjian: { shape: 'stab', strength: .85, duration: .16 },
  sj_mark: { shape: 'stab', strength: 1.15, duration: .15 },
  sj_gate: { shape: 'cleave', strength: 1.55, duration: .21 },
  sj_yujian: { shape: 'stab', strength: .95, duration: .15 },
  sj_arc: { shape: 'slash', strength: 1, duration: .15 },
  // 2026-11-09 打击感：玄月斩宽幅横扫略重，逐月斩三道均分略轻。
  sj_moon: { shape: 'slash', strength: 1.12, duration: .16 },
  sj_moon_triple: { shape: 'slash', strength: .9, duration: .14 },
  sj_cross: { shape: 'cross', strength: 1.2, duration: .16 },
  sj_wanjian: { shape: 'graze', strength: .55, duration: .11 },
  // 2026-11-29 九天雷火：雷剑从天而降按 rain（向下压），力度按 role 分（见 LEIHUO_ROLE）。
  sj_qinglian: { shape: 'rain', strength: .35, duration: .14 },
  evo_wuwo: { shape: 'graze', strength: .72, duration: .12 },
  sj_sancai: { shape: 'rain', strength: .85, duration: .16 },
  sj_formation: { shape: 'rain', strength: .65, duration: .14 },
  evo_sixiang: { shape: 'rain', strength: .8, duration: .16 },
  sj_line: { shape: 'stab', strength: 1.05, duration: .15 },
  // 2026-12-05 打击感精修第二批：剑破虚空裂隙完全张开那一刻，线上每个目标补一次表现回响（闪光、后仰、约 4px 震屏、裂隙嗡鸣）。
  // 回响由 SwordLineArt.riftEchoes 合成，presentationOnly，不进 s.effects，不出伤害数字。
  sj_line_rift: { shape: 'slash', strength: 1.25, duration: .18 },
  evo_tiandi: { shape: 'cleave', strength: 1.4, duration: .18 },
  sj_shadow: { shape: 'shadow', strength: 1, duration: .18 },
  sj_jinghong: { shape: 'stab', strength: 1.1, duration: .15 },
})
// 末击加重倍率（原两仪/四象/万剑归宗×1.35、剑影×1.4；2026-11-09 补惊鸿剑末刺、三才末剑、青莲第三轮；
// 2026-12-05 补剑破虚空第三刀×1.25）。
const TERMINAL_WEIGHT = Object.freeze({ sj_formation: 1.35, evo_sixiang: 1.35, evo_wanjian: 1.35, sj_shadow: 1.4,
  sj_jinghong: 1.35, sj_sancai: 1.35, sj_line: 1.25 })
// 2026-11-29 九天雷火打击感：雷剑每下都是中档带轻震，合围是重击（定格+重音+镜头冲击），地火只做轻微受击、不出声。
// 只按命中里的 role 决定，不再用“最后一次判定”当末击（最后一次是地火）。
const LEIHUO_ROLE = Object.freeze({
  // 2026-12-04：雷剑的雷声由整阵音效 leihuo-strike 负责，命中不再叠落剑声。
  thunder: Object.freeze({ tier: 'medium', sound: null, hold: .05, kick: .16, strength: 1.05 }),
  finale: Object.freeze({ tier: 'heavy', sound: 'heavy', hold: .1, kick: .5, strength: 1.6 }),
  fire: Object.freeze({ tier: 'light', sound: null, hold: 0, kick: 0, strength: .3 }),
})

// 2026-11-09 打击感分档（game-feel）：轻=常驻/多段，中=普通出招，重=大招与末击。
// 只决定表现：音效、镜头震动、受击怪物的动画定格。不改伤害、碰撞或AI。
const BASE_TIER = Object.freeze({
  basic_attack: 'light',
  sj_yujian: 'light', sj_wanjian: 'light', sj_qinglian: 'light', evo_wuwo: 'light', sj_formation: 'light', evo_sixiang: 'light',
  sj_arc: 'medium', sj_moon_triple: 'medium', sj_shadow: 'medium', sj_sancai: 'medium',
  sj_jinghong: 'medium', evo_wanjian: 'medium', sj_mark: 'medium',
  // 2026-12-05 打击感精修第二批：剑破虚空改为前两刀中档、第三刀（末击）重档，只出一刀时仍是重档（见 tierOf）。
  sj_line: 'medium',
  sj_moon: 'heavy', sj_cross: 'heavy', evo_tiandi: 'heavy', sj_gate: 'heavy', sj_line_rift: 'heavy',
})
const SOUND_OF = Object.freeze({
  basic_attack: 'slash',
  sj_arc: 'slash', sj_shadow: 'slash', sj_moon: 'crescent', sj_moon_triple: 'crescent', sj_cross: 'crescent',
  sj_yujian: 'stab', sj_line: 'stab', sj_jinghong: 'stab', evo_wanjian: 'stab', evo_tiandi: 'heavy',
  sj_wanjian: 'graze', sj_qinglian: 'graze', evo_wuwo: 'graze',
  sj_sancai: 'drop', sj_formation: 'drop', evo_sixiang: 'drop',
  // 2026-12-05 裂隙嗡鸣 hit-rift（design/xianxia-rift-sfx-2026-12-05/）。
  sj_line_rift: 'rift',
})
// 2026-12-05 打击感精修第一批：普攻命中声压低，不盖过技能。
const HIT_VOLUME = Object.freeze({ basic_attack: .55 })
// 已有专属音效或镜头冲击的来源不再重复。
const OWN_SOUND = new Set(['sj_mark', 'sj_gate'])
const OWN_KICK = new Set(['evo_tiandi', 'evo_wanjian', 'sj_gate'])
// 重档默认换成重击声；这些来源保留自己的命中声。
const KEEP_SOUND = new Set(['sj_cross', 'sj_line_rift'])
// 2026-12-05 打击感精修第三批：重击顿帧（用户原话“照建议，剑破虚空落在裂缝”）。只停画面（宿主跳过绘制），
// 伤害、判定、时间照常推进，之后画面一次追上；减少动态时关闭。一剑开天 4 帧落在唯一一击，剑破虚空 3 帧落在裂隙张开的回响。
// 秒数按 60 帧：命中帧本身算第 1 帧，之后再停 3 / 2 帧。
export const HIT_STOP = Object.freeze({ evo_tiandi: .066, sj_line_rift: .05 })
// 2026-11-30 全技能打击感：轻击也有极短定格，中档加轻震，重击定格和震动加大（只改表现）。
export const HIT_TIERS = Object.freeze({
  light: Object.freeze({ hold: .025, kick: 0, gap: .08 }),
  medium: Object.freeze({ hold: .05, kick: .2, gap: .07 }),
  heavy: Object.freeze({ hold: .085, kick: .4, gap: .1 }),
})
// 2026-11-30 命中闪光/火花的颜色跟随技能主色，按 2026-11-29 色调统一收淡（与两仪、三才、四象一致）。
// 2026-12 剑气流水墨统一：玄月斩、逐月斩、分光连斩、剑罡爆裂收进流云斩 [196,226,242] 与双月斩 [168,200,230] 之间。
export const HIT_TINT = Object.freeze({
  basic_attack: [214, 232, 244], sj_yujian: [176, 208, 234], sj_arc: [196, 226, 242], sj_moon: [184, 214, 238],
  sj_moon_triple: [176, 206, 234], sj_cross: [168, 200, 230], sj_wanjian: [164, 198, 222], sj_qinglian: [214, 226, 248],
  sj_line: [178, 210, 236], sj_shadow: [182, 212, 236], sj_jinghong: [186, 216, 238], sj_sancai: [204, 234, 212],
  sj_formation: [236, 236, 232], sj_mark: [140, 226, 200], sj_gate: [190, 220, 240], evo_wanjian: [190, 220, 240],
  evo_tiandi: [188, 218, 240], evo_wuwo: [160, 220, 230], evo_sixiang: [232, 216, 176],
  sj_line_rift: [178, 210, 236],
})
export const hitTint = skill => HIT_TINT[skill] ?? [214, 232, 244]
// 2026-12-05 打击感精修第一批：剑阵末击不再统一用暖金，改用各阵自己的颜色（palette 给碎屑白芒轮换着色）。
// 四象 palette 抄自 SixiangPainter COLORS（朱雀、白虎、青龙、玄武）；三才取 SANCAI_COLORS 天水蓝、地赭金、人石绿。
const FINALE_COLORS = Object.freeze({
  sj_formation: Object.freeze({ tint: [236, 236, 232], palette: [[236, 236, 232], [22, 33, 41]] }),
  evo_sixiang: Object.freeze({ tint: [239, 245, 250], palette: [[198, 86, 66], [239, 245, 250], [120, 166, 200], [110, 172, 134]] }),
  sj_sancai: Object.freeze({ tint: HIT_TINT.sj_sancai, palette: [SANCAI_COLORS.water, SANCAI_COLORS.fire, SANCAI_COLORS.wood] }),
})
// 档位：末击按 TERMINAL_WEIGHT 升重档；剑破虚空只出一刀时直接是重档。
function tierOf(skill, meta, terminal) {
  if (skill === 'sj_line' && meta.pulseCount === 1) return 'heavy'
  return terminal && TERMINAL_WEIGHT[skill] ? 'heavy' : BASE_TIER[skill] ?? 'light'
}
/** Presentation-only response for one settled positive hit, or null. */
export function hitImpact(hit) {
  if (!hit || hit.kind !== 'hit' || hit.hostile || hit.targetId == null || !(hit.damage > 0)) return null
  const skill = skillOf(hit), meta = hit.impact ?? hit.shadowImpact
  if (!HIT_PROFILES[skill] || !meta || !Number.isInteger(meta.pulseIndex) || !Number.isInteger(meta.pulseCount)) return null
  const role = skill === 'sj_qinglian' ? LEIHUO_ROLE[meta.role] : null
  if (role) return { skill, tier: role.tier, terminal: meta.role === 'finale', sound: role.sound, hold: role.hold,
    gap: HIT_TIERS[role.tier].gap, kick: role.kick * (hit.critical ? 1.3 : 1), volume: 1, stop: 0 }
  const terminal = meta.pulseCount > 1 && meta.pulseIndex === meta.pulseCount
  const tier = tierOf(skill, meta, terminal)
  const t = HIT_TIERS[tier]
  const sound = OWN_SOUND.has(skill) ? null : tier === 'heavy' && !KEEP_SOUND.has(skill) ? 'heavy' : SOUND_OF[skill] ?? null
  return { skill, tier, terminal, sound, hold: t.hold, gap: t.gap,
    kick: OWN_KICK.has(skill) ? 0 : t.kick * (hit.critical ? 1.3 : 1), volume: HIT_VOLUME[skill] ?? 1, stop: HIT_STOP[skill] ?? 0 }
}
const skillOf = hit => hit.impact?.skill ?? (hit.source === 'shadow' ? 'sj_shadow' : hit.source)
// revealAt: presentation delay (玄月斩 sweep); damage itself settled at startedAt.
const started = hit => hit?.revealAt ?? hit?.startedAt ?? hit?.expiresAt - .25
export function skillHitFeedback(hit, time, onset = started(hit)) {
  if (!hit || hit.kind !== 'hit' || hit.hostile || hit.targetId == null ||
    !Number.isFinite(hit.damage) || hit.damage <= 0 || ![time,hit.x,hit.y,onset].every(Number.isFinite)) return null
  const skill = skillOf(hit), profile = HIT_PROFILES[skill]
  if (!profile) return null
  const age = time - onset
  if (age < 0 || age >= profile.duration) return null
  const meta = hit.impact ?? hit.shadowImpact
  if (!meta) return null // Unattributed legacy hits retain the original fallback.
  const length = Math.hypot(meta.dirX,meta.dirY)
  if (!Number.isFinite(length) || length < 1e-8 ||
    !Number.isInteger(meta.pulseIndex) || !Number.isInteger(meta.pulseCount) ||
    meta.pulseIndex < 1 || meta.pulseIndex > meta.pulseCount) return null
  const role = skill === 'sj_qinglian' ? LEIHUO_ROLE[meta.role] : null
  const terminal = role ? meta.role === 'finale' : meta.pulseCount > 1 && meta.pulseIndex === meta.pulseCount
  let strength = (role ? role.strength : profile.strength) * (hit.critical ? 1.15 : 1)
  if (!role && terminal && TERMINAL_WEIGHT[skill]) strength *= TERMINAL_WEIGHT[skill]
  // 2026-11-09 打击感：流云斩三斩逐斩加重（与25%/33%/42%伤害分配一致）。
  if (skill === 'sj_arc') strength *= [.85, 1, 1.15][meta.pulseIndex - 1] ?? 1
  strength = Math.min(1.6,strength)
  let dx = meta.dirX/length, dy = meta.dirY/length
  if (profile.shape === 'rain' || (profile.shape === 'cleave' && skill!=='sj_gate')) { dx=0; dy=-1 }
  const t=age/profile.duration,fade=(1-t)**1.6
  // Fast compression followed by a small damped return. Never stacks transforms.
  const recoil = (t<.17 ? .7+.3*t/.17 : ((1-t)/.83)**2) * strength
  const rebound = t>.55 ? Math.sin((t-.55)/.45*Math.PI)*.13*strength : 0
  const tier=role ? role.tier : tierOf(skill,meta,terminal)
  // 2026-12-05 打击感精修第一批：中/重档后仰 ×1.5（轻档不变）；位移上限中档 6px、其余 9px，保持档位差。
  const amp=tier==='light'?4:6,cap=tier==='medium'?6:9
  let x=dx*amp*(recoil-rebound),y=dy*amp*(recoil-rebound)
  const reach=Math.hypot(x,y)
  if(reach>cap){x*=cap/reach;y*=cap/reach}
  let scaleX=1+(.035*Math.abs(dy)-.065*Math.abs(dx))*recoil
  let scaleY=1+(.035*Math.abs(dx)-.065*Math.abs(dy))*recoil
  // Keep the approved shadow recoil as the baseline, including its final slash.
  if(skill==='sj_shadow'){
    const pose=shadowHitFeedback({...hit,source:'shadow',startedAt:onset,shadowImpact:meta},time)
    if(pose){x=pose.x;y=pose.y;scaleX=pose.scaleX;scaleY=pose.scaleY}
  }
  const lift=skill==='sj_shadow'?37:Math.max(20,Math.min(88,(hit.targetRadius||18)*1.25))
  // 2026-12-05 打击感精修第一批：受击怪物压暗 1 帧（重档 2 帧），宿主在减少动态时关掉。
  const flash=tier==='heavy' ? (age<.035?.45:0) : tier==='medium' ? (age<.018?.35:0) : (age<.018?.2:0)
  const finale=terminal && profile.shape==='rain' ? FINALE_COLORS[skill] : null
  // 2026-12-05 打击感精修第二批：周天剑阵（及同一环绕剑画法的无我）命中补一笔短墨痕。
  const inkMark=skill==='sj_wanjian'||skill==='evo_wuwo'
  return {hit,skill,shape:profile.shape,age,fade,strength,terminal,dx,dy,x,y,scaleX,scaleY,lift,tier,flash,
    tint:finale ? finale.tint : hitTint(skill),...(finale ? {palette:finale.palette} : {}),...(inkMark ? {inkMark:true} : {})}
}

/** One local response per target. Hits arriving within 80ms share an onset;
 * the strongest wins, so a volley cannot restart the body's recoil each frame.
 * The input receipts and their ordering remain untouched. */
export function collectHitFeedback(effects,time) {
  if(!Number.isFinite(time))return []
  const ordered=(effects||[]).filter(h=>h && skillHitFeedback(h,started(h)) && started(h)<=time)
    .slice().sort((a,b)=>started(a)-started(b)||String(a.id).localeCompare(String(b.id)))
  const groups=new Map()
  for(const hit of ordered){
    const at=started(hit),key=hit.targetId,old=groups.get(key)
    const pose=skillHitFeedback(hit,at)
    if(!old || at-old.onset>=.08){groups.set(key,{hit,onset:at,weight:pose.strength})}
    else if(pose.strength>old.weight){old.hit=hit;old.weight=pose.strength}
  }
  return Array.from(groups.values()).map(g=>skillHitFeedback(g.hit,time,g.onset)).filter(Boolean)
    .sort((a,b)=>b.strength-a.strength||String(a.hit.targetId).localeCompare(String(b.hit.targetId))).slice(0,24)
}
// 2026-12-04 挥剑/破空音效：只读当前出招，按真实出刀时刻提前 lead 秒播放，让风声峰值落在出刀帧。
// 快斩三个变体轮换，同一招连斩不重复；双月斩两刀各一声；大招与飞剑只在第一刀出声。纯表现，不改战斗状态。
export const SWING_LEAD = Object.freeze({ 'swing-a': .07, 'swing-b': .05, 'swing-c': .05, 'swing-wide': .1,
  'swing-heavy': .11, 'swing-launch': .11 })
const QUICK = ['swing-a', 'swing-b', 'swing-c']
const SWING_OF = Object.freeze({
  basic_attack: 'quick', sj_arc: 'quick', sj_moon_triple: 'quick', sj_moon: 'swing-wide', sj_cross: 'swing-wide',
  sj_line: 'swing-heavy', evo_tiandi: 'swing-heavy', sj_yujian: 'swing-launch', sj_jinghong: 'swing-launch',
  evo_wanjian: 'swing-launch',
})
/** Swing cues for one player action (actions.current or actions.basic): [{key, sound, at}]. */
export function swingCues(action) {
  const kind = SWING_OF[action?.skill]
  if (!kind || !Number.isFinite(action.startedAt)) return []
  let releases = [action.releaseAt]
  if (action.skill !== 'basic_attack') {
    try { releases = castActionTiming(action.skill, action.hits ?? 1, action.speed ?? 0).releases.map(r => action.startedAt + r) }
    catch { releases = [action.releaseAt] }
  }
  if (kind === 'swing-heavy' || kind === 'swing-launch') releases = releases.slice(0, 1)
  return releases.filter(Number.isFinite).map((at, i) => {
    const sound = kind === 'quick' ? QUICK[i % QUICK.length] : kind
    return { key: `${action.skill}:${action.startedAt}:${i}`, sound, at: Math.max(action.startedAt, at - SWING_LEAD[sound]) }
  })
}
// 2026-12-04 剑阵整阵音效（只读状态，不改战斗）：
// 九天雷火：起阵时电光蓄势（leihuo-charge），释放瞬间播完整的 8 雷 + 合围炸雷 + 地火（leihuo-strike，按 0.15 秒节拍制作）。
// 两仪：阵存在期间循环石磨摩擦（liangyi-grind），每次落剑前 0.1 秒播剑雨落下（两种轮换）。
// 2026-12-05 打击感精修第三批（用户原话“四象音效做”）：四象每次落剑前 0.1 秒播亮起阵眼的元素声
// （(pulse-1)%4 与 SixiangPainter 一致：朱雀、白虎、玄武、青龙），末跳四眼合鸣播 sixiang-finale；无石磨循环。
export const FORMATION_RAIN_LEAD = .1
export const SIXIANG_EYE_SOUNDS = Object.freeze(['sixiang-zhuque', 'sixiang-baihu', 'sixiang-xuanwu', 'sixiang-qinglong'])
/** One-shot formation cues: [{key, sound, at, channel}]. channel 'leihuo' cuts its own previous clip. */
export function formationCues(s) {
  const cues = []
  for (const e of s?.effects || [])
    if (e?.kind === 'qinglian' && e.phase === 'windup' && Number.isFinite(e.startedAt))
      cues.push({ key: `charge:${e.id}`, sound: 'leihuo-charge', at: e.startedAt, channel: 'leihuo' })
  for (const z of s?.zones || []) {
    if (z?.hostile || !Number.isFinite(z.startedAt)) continue
    if (z.kind === 'qinglian') cues.push({ key: `strike:${z.id}`, sound: 'leihuo-strike', at: z.startedAt, channel: 'leihuo' })
    // z.ticks 是剩余跳数（TowerRun 每跳 ticks--）。2026-12-05 复审修正两仪：原 pulseIndex < ticks 只响前 8 落。
    // 每个阵只出下一跳的一条提示（key 按跳号），卡帧或两阵重叠也不会叠成一串。
    if (z.kind === 'formation' && z.formId === 'sj_formation' && z.ticks > 0 && Number.isFinite(z.nextAt)) {
      const next = z.pulseIndex + 1
      cues.push({ key: `rain:${z.id}:${next}`, sound: next % 3 ? 'liangyi-rain-a' : 'liangyi-rain-b',
        at: Math.max(z.startedAt, z.nextAt - FORMATION_RAIN_LEAD), channel: null })
    }
    // 四象同样读剩余跳数，剩 1 跳即末跳合鸣。
    if (z.kind === 'formation' && z.formId === 'evo_sixiang' && z.ticks > 0 && Number.isFinite(z.nextAt)) {
      const next = z.pulseIndex + 1
      cues.push({ key: `sixiang:${z.id}:${next}`, sound: z.ticks === 1 ? 'sixiang-finale' : SIXIANG_EYE_SOUNDS[(next - 1) % 4],
        at: Math.max(z.startedAt, z.nextAt - FORMATION_RAIN_LEAD), channel: null })
    }
  }
  return cues
}
/** The 两仪 zone whose millstone loop should be audible now, or null. */
export function grindingFormation(s) {
  let best = null
  for (const z of s?.zones || [])
    if (z?.kind === 'formation' && z.formId === 'sj_formation' && !z.hostile && z.expiresAt > s.time
      && (!best || z.startedAt > best.startedAt)) best = z
  return best
}
