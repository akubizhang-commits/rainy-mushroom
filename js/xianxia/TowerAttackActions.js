// The clock is simulation time. Ready attacks retain one opportunity, not a queue.
export function newAttackActions() {
  return { version: 2, readyAt: 0, busyUntil: 0, heavyUntil: 0, bypasses: 0, lastSkill: null, basic: null, orbit: null,
    waiting: {}, current: null }
}
// 2026-11-06：大招之间的公共间隔。放完一个大招，要隔 HEAVY_SKILL_GAP ÷ (1＋施法速度) 秒
// 才能放下一个大招；小技能可在间隔内穿插。按施法的基础功法判断（一剑开天随剑破虚空、四象随两仪）。
// 2026-12 用户确认：一剑开天、四象剑阵、万剑归宗不再替换基础功法，各自候选、各自冷却；进化招沿用重击间隔。
export const HEAVY_SKILLS = Object.freeze(['sj_line', 'evo_tiandi', 'sj_cross', 'sj_sancai', 'sj_formation', 'evo_sixiang', 'evo_wanjian'])
export const HEAVY_SKILL_GAP = 2
export function heavySkillGap(castSpeed = 0) {
  if (!Number.isFinite(castSpeed) || castSpeed < 0) throw new RangeError('Invalid cast speed')
  return HEAVY_SKILL_GAP / (1 + castSpeed)
}
export function canStartSkill(actions, time, basicReady) {
  return !actions || time + 1e-9 >= actions.busyUntil && !(basicReady && actions.bypasses >= 1)
}
export function startSkillAction(actions, time, duration, skill, basicReady, castSpeed = 0) {
  if (!actions) return
  actions.busyUntil = time + Math.max(1 / 60, duration)
  if (HEAVY_SKILLS.includes(skill)) actions.heavyUntil = time + heavySkillGap(castSpeed)
  actions.lastSkill = skill
  delete actions.waiting[skill]
  if (basicReady) actions.bypasses = 1
}
// 2026-12-03 用户确认：只有带脚步或僵直的动作锁摇杆（逐月斩原地三连斩、流云斩踏步三连斩、一剑开天掐剑诀；2026-12-04 调整），
// 整个动作含收招都不能移动；其余技能保持原样。2026-12-05 双月斩改为原地连挥两剑，同样锁摇杆。按招式 id 判断：进化后的一剑开天是 evo_tiandi。
// 2026-12 用户确认：剑破虚空移除突进、改为原地蓄力0.5秒，整招含收招仍锁摇杆；玄月斩蓄力→突进→斩击，逐月斩蓄力0.5秒后三连斩，整招锁摇杆。
export const MOVEMENT_LOCKED_SKILLS = Object.freeze(['sj_moon_triple', 'sj_arc', 'evo_tiandi', 'sj_cross', 'sj_line', 'sj_moon'])
// 2026-12 用户确认：玄月斩蓄力后向前突进约90（突进距离中），蓄力结束到出刀之间匀速走完；沿用原剑破虚空突进规则：
// 碰到墙、石柱、地图边缘停在碰撞点；途中照常受击，受击不打断。伤害分两段、总伤害不变：
// 突进途中碰到的怪受 share（30%），到位后的斩击受其余70%；每段对同一只怪最多一次。
// 2026-12 用户试玩后选方案1：碰到路线上的第一只怪（含Boss与Boss召唤物）就停在它面前，不推不穿；路上没有怪时走满90。
export const MOON_DASH = Object.freeze({ length: 90, share: .3 })
export function movementLocked(actions, time) {
  const c = actions?.current
  return !!c && MOVEMENT_LOCKED_SKILLS.includes(c.skill) && time + 1e-9 < c.endsAt
}
export const SKILL_ORDER = Object.freeze(['sj_yujian', 'sj_arc', 'sj_moon', 'sj_moon_triple', 'sj_cross', 'sj_wanjian', 'sj_qinglian',
  // 同时就绪时进化招排在基础招之前：否则基础招每次抢先、清完怪后进化招一直轮不到（演武场实测四象剑阵从不出招）。
  'evo_tiandi', 'sj_line', 'sj_shadow', 'sj_jinghong', 'sj_sancai', 'evo_sixiang', 'sj_formation', 'evo_wanjian'])
export function updateSkillCandidates(actions, ids, time) {
  for (const id of Object.keys(actions.waiting)) if (!ids.includes(id)) delete actions.waiting[id]
  for (const id of ids) if (actions.waiting[id] === undefined) actions.waiting[id] = time
}
// 大招射程内的怪物较少（不超过 FEW_ENEMIES 只）且其中没有精英、Boss 时，这个大招让位：
// 有小技能就绪就先放小技能，小技能都在冷却再放它。enemies 传该大招射程内的怪。
export const FEW_ENEMIES = 3
export function preferLightSkills(enemies) {
  const alive = enemies.filter(e => e.hp > 0)
  return alive.length <= FEW_ENEMIES && !alive.some(e => e.role === 'elite' || e.role === 'boss')
}
// yielding：本帧要让位给小技能的大招 id。
export function nextSkillCandidate(actions, time, basicReady, yielding = []) {
  if (!canStartSkill(actions, time, basicReady)) return null
  let ids = Object.keys(actions.waiting)
    .filter(id => !HEAVY_SKILLS.includes(id) || time + 1e-9 >= (actions.heavyUntil ?? 0))
  if (yielding.length && ids.some(id => !HEAVY_SKILLS.includes(id))) ids = ids.filter(id => !yielding.includes(id))
  return ids.sort((a, b) => actions.waiting[a] - actions.waiting[b]
    || SKILL_ORDER.indexOf(a) - SKILL_ORDER.indexOf(b))[0] ?? null
}
export function validAttackActions(a, time, validContext) {
  const finite = n => Number.isFinite(n) && n >= 0
  if (!a || Object.keys(a).sort().join(',') !== 'basic,busyUntil,bypasses,current,heavyUntil,lastSkill,orbit,readyAt,version,waiting'
    || a.version !== 2 || !finite(a.readyAt) || !finite(a.busyUntil)
    || !finite(a.heavyUntil) || a.heavyUntil > time + HEAVY_SKILL_GAP + 1e-9
    || a.readyAt > time + 1 + 1e-9 || a.busyUntil > time + 30
    || ![0, 1].includes(a.bypasses) || a.lastSkill !== null && typeof a.lastSkill !== 'string') return false
  if (!a.waiting || Array.isArray(a.waiting) || typeof a.waiting !== 'object'
    || Object.entries(a.waiting).some(([id, at]) => !SKILL_ORDER.includes(id) || !finite(at) || at > time)) return false
  if (a.current !== null && (!a.current || typeof a.current.skill !== 'string'
    || !finite(a.current.startedAt) || !finite(a.current.releaseAt) || !finite(a.current.endsAt)
    || a.current.startedAt > time || a.current.releaseAt <= a.current.startedAt
    || a.current.endsAt < a.current.releaseAt || a.current.endsAt !== a.busyUntil
    || a.basic !== null || Math.abs(Math.hypot(a.current.dirX, a.current.dirY) - 1) > 1e-8
    || !Number.isFinite(a.current.dirX) || !Number.isFinite(a.current.dirY))) return false
  if (a.orbit !== null && (!a.orbit || !finite(a.orbit.startedAt) || a.orbit.startedAt > time
    || !validContext(a.orbit.castContext))) return false
  const b = a.basic
  if (!b) return b === null
  return b.skill === 'basic_attack' && typeof b.targetId === 'string'
    && [b.startedAt, b.releaseAt, b.endsAt].every(finite) && b.startedAt <= time
    && b.releaseAt > b.startedAt && b.endsAt > b.releaseAt
    && Math.abs(Math.hypot(b.dirX, b.dirY) - 1) < 1e-8
    && b.endsAt === a.busyUntil && b.endsAt > time - 1e-9
    && [0, 1].includes(b.pulseIndex) && b.pulseIndex === (time + 1e-9 >= b.releaseAt ? 1 : 0)
    && validContext(b.castContext)
}
