import test from 'node:test'
import assert from 'node:assert/strict'
import { castActionTiming, skillCooldown } from '../js/xianxia/TowerSkillTiming.js'
import { MOVEMENT_LOCKED_SKILLS, MOON_DASH, movementLocked } from '../js/xianxia/TowerAttackActions.js'
import { TowerRun, validateTowerSnapshot } from '../js/xianxia/TowerRun.js'
import { createIronWeapon } from '../js/xianxia/TowerWeapons.js'
import { clipPillars, clearPillars } from '../js/xianxia/TowerObstacles.js'
import { skillHitShare } from '../js/xianxia/TowerSkillForms.js'
import { GROWTH_SKILLS } from '../js/xianxia/TowerGrowth.js'

// 2026-12-04 用户确认：流云斩每刀前进20并推怪（连推），Boss和目标物推不动；逐月斩0.58秒原地三连斩，不动不推；
// 逐月斩、流云斩、一剑开天整个动作锁摇杆。
// 2026-12-05 用户确认：双月斩原地连挥两剑（三连斩第一、二刀），0.18/0.34秒出刀，两剑各半伤害，不动不推，整招锁摇杆。
// 2026-12 用户确认：玄月斩蓄力0.2秒→突进90→斩击，突进30%/斩击70%；逐月斩蓄力0.5秒后三连斩；剑破虚空移除突进、原地蓄力0.5秒。三招整招锁摇杆。
const STEP = 1 / 60
const XMAX = 978 // TowerRun BOUNDS.xmax for the rectangular (arenaVersion 0) arena
// still=false keeps enemy stats untouched so snapshots validate.
function fixture(active, evolution = null, still = true, { arenaVersion = 0, passive = {} } = {}) {
  const weapon = createIronWeapon()
  const run = new TowerRun({ attemptId: 1, floor: 1, seed: 41, hp: 100, xp: 0, training: true, arenaVersion,
    loadout: { growthVersion: 1, skillsInitialized: true, active, passive, evolutions: evolution ? [evolution] : [],
      evolutionLevels: evolution ? { [evolution]: 2 } : {}, tutorialWaves: 0, weapon, weaponId: weapon.id,
      weaponQuality: weapon.quality, weaponRefine: 0, weaponFocusCount: 0 } })
  for (const id of [...Object.keys(active), ...(evolution ? [evolution] : [])]) run.state.cooldowns[id] = 100
  for (let i = 0; i < 600 && !run.state.enemies.length; i++) run.advance(STEP)
  for (const e of run.state.enemies) {
    if (still) Object.assign(e, { hp: 1e6, maxHp: 1e6, moveSpeed: 0 })
    e.ai.graceUntil = 9999; e.ai.readyAt = 1e8
  }
  const enemy = run.state.enemies[0]
  enemy.x = run.state.player.x + 220; enemy.y = run.state.player.y
  return { run, enemy }
}
function cast(run, id, evolution = null) {
  // 一剑开天是独立施放，只让进化招就绪；其余进化仍沿基础招施放。
  if (evolution !== 'evo_tiandi') run.state.cooldowns[id] = 0
  if (evolution) run.state.cooldowns[evolution] = 0
  run.advance(STEP)
  run.state.cooldowns[id] = 100
  if (evolution) run.state.cooldowns[evolution] = 100
  assert.ok(run.state.actions.current, `${evolution ?? id} started`)
  return run.state.actions.current
}
function clone(run, template, id, x, y) {
  const e = structuredClone(template)
  Object.assign(e, { id, x, y })
  run.state.enemies.push(e)
  return e
}
const until = (run, action) => { while (run.state.actions.current === action) run.advance(STEP) }
const near = (a, b, tolerance, label) => assert.ok(Math.abs(a - b) <= tolerance, `${label}: ${a} != ${b}`)

test('(a) 逐月斩 charges 0.5 s before the 0.58 s combo; 玄月斩/剑破虚空 charge; 流云斩 is 0.65 s; 一剑开天 keeps its timing', () => {
  const triple = castActionTiming('sj_moon_triple', 3, 0)
  assert.deepEqual(triple.releases, [41 / 60, 51 / 60, 60 / 60])
  assert.equal(triple.windup, 41 / 60)
  assert.equal(triple.duration, 65 / 60)
  assert.equal(triple.charge, .5)
  const moon = castActionTiming('sj_moon', 1, 0)
  assert.deepEqual(moon.releases, [18 / 60])
  assert.equal(moon.duration, 22 / 60)
  assert.equal(moon.charge, .2)
  assert.equal(moon.lock, .2, 'the dash runs on a locked direction')
  assert.equal(castActionTiming('sj_moon', 1, 1).charge, 6 / 60, 'charge scales with cast speed')
  const line = castActionTiming('sj_line', 1, 0)
  assert.deepEqual(line.releases, [51 / 60])
  assert.equal(line.duration, 56 / 60)
  assert.equal(line.charge, .5)
  const line3 = castActionTiming('sj_line', 3, 0)
  assert.deepEqual(line3.releases, [51 / 60, 61 / 60, 71 / 60])
  assert.equal(line3.duration, 75 / 60)
  const arc = castActionTiming('sj_arc', 3, 0)
  assert.deepEqual(arc.releases, [11 / 60, 24 / 60, 36 / 60])
  assert.equal(arc.duration, 39 / 60)
  const tiandi = castActionTiming('evo_tiandi', 1, 0)
  assert.deepEqual(tiandi.releases, [27 / 60])
  assert.equal(tiandi.duration, 33 / 60)
  assert.equal(tiandi.charge, 0)
  const cross = castActionTiming('sj_cross', 2, 0)
  assert.deepEqual(cross.releases, [11 / 60, 21 / 60])
  assert.equal(cross.duration, 26 / 60)
  assert.equal(cross.charge, 0)
  assert.deepEqual([...MOVEMENT_LOCKED_SKILLS], ['sj_moon_triple', 'sj_arc', 'evo_tiandi', 'sj_cross', 'sj_line', 'sj_moon'])
  assert.equal(movementLocked({ current: { skill: 'sj_moon', endsAt: 2 } }, 1), true)
  assert.equal(movementLocked({ current: { skill: 'sj_line', endsAt: 2 } }, 1), true)
  assert.equal(movementLocked({ current: { skill: 'sj_arc', endsAt: 2 } }, 1), true)
  assert.equal(movementLocked({ current: { skill: 'sj_arc', endsAt: 2 } }, 2), false)
  assert.equal(movementLocked({ current: null }, 1), false)
})

for (const [id, evolution] of [['sj_moon_triple', null], ['sj_arc', null], ['sj_line', 'evo_tiandi'], ['sj_cross', null], ['sj_moon', null]]) {
  test(`(b) ${evolution ?? id} locks the joystick for the whole action, then movement resumes`, () => {
    const { run, enemy } = fixture({ [id]: 10 }, evolution)
    enemy.x = run.state.player.x + 90
    const action = cast(run, id, evolution)
    assert.equal(action.skill, evolution ?? id)
    run.setInput(0, 1)
    const y = run.state.player.y
    for (run.advance(STEP); run.state.actions.current === action; run.advance(STEP)) {
      assert.equal(run.state.player.y, y, `no input movement at ${run.state.time}`)
      assert.notEqual(run.state.player.faceY, 1, 'joystick cannot turn the player')
    }
    run.advance(STEP); run.advance(STEP)
    assert.ok(run.state.player.y > y, 'movement resumes after endsAt')
  })
}

// 2026-12 用户确认：剑破虚空整招锁摇杆（含蓄力与收招），无突进，摇杆不能移动或转身。
test('(b) sj_line locks the joystick through its charge and recovery', () => {
  const { run, enemy } = fixture({ sj_line: 10 })
  enemy.x = run.state.player.x + 90
  const action = cast(run, 'sj_line')
  run.setInput(0, 1)
  const x0 = run.state.player.x, y0 = run.state.player.y
  for (run.advance(STEP); run.state.actions.current === action; run.advance(STEP)) {
    assert.notEqual(run.state.player.faceY, 1, 'joystick cannot turn the player')
    assert.deepEqual([run.state.player.x, run.state.player.y], [x0, y0], `in place at ${run.state.time}`)
  }
  const y = run.state.player.y
  run.advance(STEP); run.advance(STEP)
  assert.ok(run.state.player.y > y, 'movement resumes after endsAt')
})

test('(c) 流云斩 steps 14 per cut inside each cut window; 逐月斩 stays in place and pushes nothing', () => {
  const { run, enemy } = fixture({ sj_arc: 10 })
  enemy.x = run.state.player.x + 200
  const action = cast(run, 'sj_arc')
  const { releases } = castActionTiming('sj_arc', 3, 0)
  const p = run.state.player, x0 = p.x, y0 = p.y
  let previous = x0
  while (run.state.actions.current === action) {
    run.advance(STEP)
    const elapsed = run.state.time - action.startedAt, moved = p.x - previous
    previous = p.x
    const inside = releases.some((r, k) => elapsed > r - Math.min(.2, r - (k ? releases[k - 1] : 0)) + 1e-9
      && elapsed <= r + 1e-9)
    if (!inside) assert.equal(moved, 0, `no step outside the cut windows at ${elapsed}`)
    for (const [k, r] of releases.entries())
      if (Math.abs(elapsed - r) < 1e-9) near(p.x - x0, 14 * (k + 1), 1e-6, `cut ${k + 1}`)
  }
  near(p.x - x0, 42, .5, 'total step')
  assert.equal(p.y, y0)

  const moon = fixture({ sj_moon_triple: 10 })
  const mp = moon.run.state.player
  moon.enemy.x = mp.x + mp.radius + moon.enemy.radius
  const behind = clone(moon.run, moon.enemy, 'moon-behind', moon.enemy.x + moon.enemy.radius * 2, moon.enemy.y)
  const before = { px: mp.x, py: mp.y, ex: moon.enemy.x, bx: behind.x }
  const moonAction = cast(moon.run, 'sj_moon_triple')
  moon.run.setInput(1, 0)
  while (moon.run.state.actions.current === moonAction) {
    moon.run.advance(STEP)
    for (const [key, v] of Object.entries({ px: mp.x, py: mp.y, ex: moon.enemy.x, bx: behind.x }))
      near(v, before[key], 1e-6, `逐月斩 in place (${key}) at ${moon.run.state.time}`)
  }
  near(moon.run.state.time - moonAction.startedAt, 65 / 60, 1e-9, '逐月斩 ends after 0.5 s charge + 0.58 s')
})

test('(d) a monster in contact is pushed the same distance and drags the one behind it', () => {
  const { run, enemy } = fixture({ sj_arc: 10 })
  const p = run.state.player, contact = p.radius + enemy.radius
  enemy.x = p.x + contact
  const behind = clone(run, enemy, 'chain-behind', enemy.x + enemy.radius * 2, enemy.y)
  const x0 = p.x, e0 = enemy.x, b0 = behind.x
  const action = cast(run, 'sj_arc')
  until(run, action)
  near(p.x - x0, 42, .5, 'player step')
  near(enemy.x - e0, p.x - x0, 1e-6, 'front monster pushed with the player')
  near(behind.x - b0, p.x - x0, 1e-6, 'monster behind pushed along')
  near(Math.hypot(enemy.x - p.x, enemy.y - p.y), contact, 1e-6, 'stays at contact')
})

test('(e) a boss cannot be pushed and stops the player at contact', () => {
  const { run, enemy } = fixture({ sj_arc: 10 })
  enemy.role = 'boss'
  const p = run.state.player
  // Mirrors TowerRun standingRadius for the enlarged boar boss.
  const contact = p.radius + Math.max(enemy.radius, Math.min(110, enemy.radius * 3.2) * .8)
  enemy.x = p.x + contact + 10
  const boss = { x: enemy.x, y: enemy.y }, x0 = p.x
  const action = cast(run, 'sj_arc')
  until(run, action)
  assert.deepEqual({ x: enemy.x, y: enemy.y }, boss)
  near(p.x - x0, 10, 1e-3, 'player stops at the boss')
  assert.ok(Math.hypot(enemy.x - p.x, enemy.y - p.y) >= contact - 1e-9)
})

test('(f) boss-summoned objectives cannot be pushed', () => {
  for (const kind of ['core', 'crystal', 'pillar', 'egg', 'lock']) {
    const { run, enemy } = fixture({ sj_arc: 10 })
    const p = run.state.player, contact = p.radius + enemy.radius
    enemy.x = p.x + contact
    enemy.temporary = { kind, ownerId: 'boss' }
    const before = { px: p.x, ex: enemy.x }
    run._pushStep({ x: 1, y: 0 }, 14)
    assert.deepEqual({ px: p.x, ex: enemy.x }, before, kind)
  }
})

test('(g) a pushed monster stops at the arena edge and the player stops at contact', () => {
  const { run, enemy } = fixture({ sj_arc: 10 })
  const p = run.state.player, contact = p.radius + enemy.radius
  enemy.x = XMAX - enemy.radius - 10
  p.x = enemy.x - contact
  const x0 = p.x
  const action = cast(run, 'sj_arc')
  until(run, action)
  near(enemy.x, XMAX - enemy.radius, 1e-3, 'monster stops at the edge')
  assert.ok(enemy.x <= XMAX - enemy.radius + 1e-9 && p.x <= XMAX - p.radius)
  near(p.x - x0, 10, 1e-3, 'player step is cut short')
  near(enemy.x - p.x, contact, 1e-6, 'player stays at contact')
})

test('(h) mid-step snapshots validate and restore deterministically without new action keys', () => {
  const { run, enemy } = fixture({ sj_arc: 10 }, null, false)
  enemy.x = run.state.player.x + run.state.player.radius + enemy.radius
  const action = cast(run, 'sj_arc')
  run.setInput(0, 1)
  while (run.state.time - action.startedAt < .25) run.advance(STEP)
  const saved = run.snapshot()
  assert.equal(validateTowerSnapshot(saved), true)
  assert.deepEqual(Object.keys(saved.actions).sort(),
    ['basic', 'busyUntil', 'bypasses', 'current', 'heavyUntil', 'lastSkill', 'orbit', 'readyAt', 'version', 'waiting'])
  const restored = TowerRun.restore(saved)
  restored.setInput(0, 1)
  for (let i = 0; i < 70; i++) {
    run.advance(STEP); restored.advance(STEP)
    if (i % 10 === 0) assert.equal(validateTowerSnapshot(run.snapshot()), true)
  }
  assert.deepEqual(restored.snapshot(), run.snapshot())
})

test('(i) death mid-action cancels it', () => {
  const { run, enemy } = fixture({ sj_arc: 10 })
  enemy.x = run.state.player.x + 90
  const action = cast(run, 'sj_arc')
  while (run.state.time - action.startedAt < .3) run.advance(STEP)
  run.state.player.hp = 0
  run.advance(STEP)
  assert.equal(run.state.phase, 'lost')
  assert.equal(run.state.actions.current, null)
  assert.equal(movementLocked(run.state.actions, run.state.time), false)
})

test('(j) a monster hit does not cancel the action and the step continues', () => {
  const { run, enemy } = fixture({ sj_arc: 10 })
  enemy.x = run.state.player.x + 130
  const action = cast(run, 'sj_arc'), p = run.state.player
  while (run.state.time - action.startedAt < .19) run.advance(STEP) // between cut 1 (11/60) and cut 2's window (.2)
  const hp = p.hp, x = p.x
  run._enemyActions = function (incoming, old) {
    TowerRun.prototype._enemyActions.call(this, incoming, old)
    incoming.push({ id: 'test-hit', damage: 5, damageType: 'physical' })
  }
  run.advance(STEP)
  delete run._enemyActions
  assert.ok(p.hp < hp, 'the hit landed')
  assert.equal(run.state.actions.current, action)
  until(run, action)
  near(p.x - x, 28, .5, 'cuts 2 and 3 still step')
})
test('(k) a rooted 流云斩 only swings; cuts after the root ends step and push again', () => {
  const { run, enemy } = fixture({ sj_arc: 10 })
  const p = run.state.player, contact = p.radius + enemy.radius
  enemy.x = p.x + contact
  // Root covers the whole first cut window (release at 11/60 s) and ends before cut 2's window (.2 s).
  run.state.monsterControl.rootUntil = run.state.time + .21
  const x0 = p.x, y0 = p.y, e0 = enemy.x
  const action = cast(run, 'sj_arc')
  while (run.state.time < run.state.monsterControl.rootUntil) {
    run.advance(STEP)
    assert.deepEqual({ px: p.x, py: p.y, ex: enemy.x }, { px: x0, py: y0, ex: e0 }, `rooted at ${run.state.time}`)
  }
  assert.equal(run.state.actions.current, action, 'the swing continues while rooted')
  until(run, action)
  near(p.x - x0, 28, .5, 'cuts 2 and 3 step after the root')
  near(enemy.x - e0, p.x - x0, 1e-6, 'and push the monster')
})
test('(l) a pillar stops the pushed monster and the player stays at contact', () => {
  const { run, enemy } = fixture({ sj_arc: 10 }, null, true, { arenaVersion: 1 })
  const p = run.state.player, contact = p.radius + enemy.radius
  // North pillar (33,310): its west face is about x = -37 at y = 320.
  Object.assign(enemy, { x: -37 - enemy.radius - 15, y: 320 })
  Object.assign(p, { x: enemy.x - contact, y: 320 })
  for (const other of run.state.enemies) if (other !== enemy) other.x = p.x - 400
  const room = clipPillars(enemy, 1, 0, 60, enemy.radius)
  assert.ok(room > 5 && room < 30, `setup leaves a short gap before the pillar: ${room}`)
  const x0 = p.x, e0 = enemy.x
  const action = cast(run, 'sj_arc')
  until(run, action)
  near(enemy.x - e0, room, .05, 'monster stops at the pillar')
  assert.ok(clearPillars(enemy, enemy.radius - 1e-6), 'monster is not pushed into the pillar')
  near(p.x - x0, enemy.x - e0, 1e-6, 'player step is cut short at contact')
  assert.equal(p.y, 320)
})

test('(m) riding (御剑飞行) 流云斩 still steps 14 per cut and pushes', () => {
  const { run, enemy } = fixture({ sj_arc: 10 }, null, true, { passive: { sj_flight: 1 } })
  const p = run.state.player, contact = p.radius + enemy.radius
  enemy.x = p.x + contact
  const x0 = p.x, e0 = enemy.x
  const action = cast(run, 'sj_arc')
  until(run, action)
  near(p.x - x0, 42, .5, 'riding player step')
  near(enemy.x - e0, p.x - x0, 1e-6, 'monster pushed while riding')
})

test('(n) 双月斩 two in-place swings, each half damage on its own release', () => {
  const { run, enemy } = fixture({ sj_cross: 10 })
  const p = run.state.player
  enemy.x = p.x + 90
  const hits = []
  run._damageEnemy = function (hit, ...rest) {
    if (hit.source === 'sj_cross' && hit.target === enemy.id) hits.push({ damage: hit.damage, time: this.state.time })
    return TowerRun.prototype._damageEnemy.call(this, hit, ...rest)
  }
  const before = { px: p.x, py: p.y, ex: enemy.x, ey: enemy.y }
  const effects = run.state.effects.length
  const action = cast(run, 'sj_cross')
  run.setInput(1, 0)
  for (run.advance(STEP); run.state.actions.current === action; run.advance(STEP)) {
    near(p.x, before.px, 1e-9, 'player x'); near(p.y, before.py, 1e-9, 'player y')
    near(enemy.x, before.ex, 1e-9, 'enemy x'); near(enemy.y, before.ey, 1e-9, 'enemy y')
  }
  near(run.state.time - action.startedAt, 26 / 60, 1e-9, 'action ends after 26 frames')
  assert.equal(hits.length, 2)
  near(hits[0].time - action.startedAt, 11 / 60, 1e-9, 'swing 1 release')
  near(hits[1].time - action.startedAt, 21 / 60, 1e-9, 'swing 2 release')
  assert.equal(skillHitShare('sj_cross', 10, 1), .5)
  assert.equal(skillHitShare('sj_cross', 10, 2), .5)
  near(hits[0].damage, hits[1].damage, 1e-9, 'equal halves')
  const cross = run.state.effects.slice(effects).filter(e => e.kind === 'cross')
  assert.deepEqual(cross.map(e => e.pulseIndex), [1, 2])
  for (const e of cross) assert.deepEqual([e.x, e.y, e.dirX], [before.px, before.py, 1])
  assert.equal(GROWTH_SKILLS.find(skill => skill.id === 'sj_cross').cooldown, 10)

  // Untouched enemy stats so the snapshot validates between the two releases.
  const live = fixture({ sj_cross: 10 }, null, false)
  live.enemy.x = live.run.state.player.x + 90
  const liveAction = cast(live.run, 'sj_cross')
  while (live.run.state.time - liveAction.startedAt < 15 / 60 - 1e-9) live.run.advance(STEP)
  assert.equal(live.run.state.actions.current, liveAction)
  assert.equal(validateTowerSnapshot(live.run.snapshot()), true)
})

test('(o) 双月斩 sword burst triggers once per cast', () => {
  const { run, enemy } = fixture({ sj_cross: 10 }, null, true, { passive: { sj_gate: 1 } })
  enemy.x = run.state.player.x + 90
  const charges = []
  run._effect = function (kind, ...rest) {
    if (kind === 'sword_burst_charge') charges.push(this.state.time)
    return TowerRun.prototype._effect.call(this, kind, ...rest)
  }
  const action = cast(run, 'sj_cross')
  until(run, action)
  near(charges[0] - action.startedAt, 11 / 60, 1e-9, 'the first qi triggers the burst')
  const casts = (run.state.swordBurstCasts || []).filter(c => c.id.startsWith('sj_cross:'))
  assert.equal(casts.length, 1)
  assert.equal(charges.length, 1)
})
// 2026-12 用户确认：玄月斩蓄力0.2秒后向前突进约90（0.1秒走完），不推怪；墙、石柱、地图边缘停在碰撞点；
// 途中照常受击、受击不打断；定身时原地出刀不突进。伤害分两段、总伤害不变：突进碰到的怪30%，到位斩击70%，每段对同一只怪最多一次。
// 2026-12 用户试玩后选方案1：突进碰到路线上的第一只怪（含Boss与Boss召唤物）就停在它面前再出刀；路上没有怪时走满90。
const moonTiming = action => castActionTiming('sj_moon', action.hits, action.speed)
const dashAt = action => action.startedAt + moonTiming(action).charge
function spyMoon(run) {
  const hits = []
  run._damageEnemy = function (hit, ...rest) {
    if (hit.source === 'sj_moon') hits.push({ target: hit.target, damage: hit.damage, time: this.state.time,
      segment: hit.revealAt === undefined ? 'dash' : 'slash' })
    return TowerRun.prototype._damageEnemy.call(this, hit, ...rest)
  }
  return hits
}
// Lets the aim lock at the dash start, then moves the given bodies off the path.
function clearAfterLock(run, action, ...bodies) {
  while (run.state.time + 1e-9 < dashAt(action)) run.advance(STEP)
  for (const e of bodies) e.y += 300
}
test('(p) 玄月斩 charges in place, dashes the full 90 with nothing on its path, then slashes for 70% at 18/60', () => {
  const { run, enemy } = fixture({ sj_moon: 1 })
  const p = run.state.player
  for (const other of run.state.enemies) if (other !== enemy) other.x = p.x - 600
  run.state.pending = []; run.state.reserved = []
  const hits = spyMoon(run)
  const x0 = p.x, y0 = p.y
  const action = cast(run, 'sj_moon')
  near(dashAt(action) - action.startedAt, .2, 1e-9, 'charge')
  while (run.state.time + 1e-9 < dashAt(action)) {
    run.advance(STEP)
    assert.deepEqual([p.x, p.y], [x0, y0], `no travel during the charge at ${run.state.time}`)
    assert.equal(hits.length, 0, 'no damage during the charge')
  }
  const release = action.startedAt + moonTiming(action).releases[0]
  while (run.state.time + 1e-9 < release) run.advance(STEP)
  near(p.x - x0, MOON_DASH.length, 1e-6, 'one 90 dash')
  assert.equal(p.y, y0)
  until(run, action)
  delete run._damageEnemy
  assert.equal(hits.filter(h => h.segment === 'dash').length, 0)
  const slash = hits.filter(h => h.target === enemy.id && h.segment === 'slash')
  assert.equal(slash.length, 1)
  near(slash[0].time - action.startedAt, 18 / 60, 1e-9, 'slash release')
  assert.equal(MOON_DASH.share, .3)
  const sweep = run.state.effects.filter(e => e.kind === 'cross' && e.source === 'sj_moon')
  for (const e of sweep) near(e.x, x0 + MOON_DASH.length, 1e-6, 'the sweep starts at the arrival point')
})
for (const role of ['normal', 'boss']) test(`(p) a close single ${role} stops the dash at its edge and takes the full 30%+70%`, () => {
  const { run, enemy } = fixture({ sj_moon: 1 })
  const p = run.state.player
  for (const other of run.state.enemies) if (other !== enemy) other.x = p.x - 600
  run.state.pending = []; run.state.reserved = []
  // Clear of the boss boar's larger standing footprint, so nothing is separated during the charge.
  Object.assign(enemy, { x: p.x + (role === 'boss' ? 100 : 60), y: p.y, role })
  const hits = spyMoon(run)
  const x0 = p.x, before = [enemy.x, enemy.y]
  const action = cast(run, 'sj_moon'); until(run, action)
  delete run._damageEnemy
  assert.deepEqual([enemy.x, enemy.y], before, 'not pushed')
  assert.ok(p.x > x0 && p.x < enemy.x, 'stopped in front of it')
  // The boss boar's standing footprint is larger than its hurtbox; the player stops at that footprint.
  const gap = enemy.x - p.x
  assert.ok(gap >= p.radius + enemy.radius - 1e-6 && gap <= (role === 'boss' ? 110 : p.radius + enemy.radius + 1), `contact gap ${gap}`)
  const dash = hits.filter(h => h.target === enemy.id && h.segment === 'dash')
  const slash = hits.filter(h => h.target === enemy.id && h.segment === 'slash')
  assert.equal(dash.length, 1); assert.equal(slash.length, 1)
  near(dash[0].damage * .7, slash[0].damage * .3, 1e-9, '30/70 split')
  // Total equals a single full-damage cast: compare against an in-place (rooted) slash, which is 70%.
  const rooted = fixture({ sj_moon: 1 }), rootedHits = spyMoon(rooted.run)
  rooted.run.state.monsterControl.rootUntil = rooted.run.state.time + 2
  until(rooted.run, cast(rooted.run, 'sj_moon'))
  const full = rootedHits.find(h => h.target === rooted.enemy.id).damage / .7
  near(dash[0].damage + slash[0].damage, full, 1e-6, 'total damage restored to 100%')
})
test('(p) in a pack the dash stops at the first monster; later ones take only the slash; the boss blocks the same way', () => {
  const { run, enemy } = fixture({ sj_moon: 1 })
  const p = run.state.player
  for (const other of run.state.enemies) if (other !== enemy) other.x = p.x - 600
  run.state.pending = []; run.state.reserved = []
  Object.assign(enemy, { x: p.x + 50, y: p.y, radius: 10 })
  const second = clone(run, enemy, 'pack-second', p.x + 85, p.y + 6)
  const boss = clone(run, enemy, 'pack-boss', p.x + 120, p.y - 6)
  boss.role = 'boss'
  const hits = spyMoon(run)
  const x0 = p.x, before = [enemy, second, boss].map(e => [e.x, e.y])
  const action = cast(run, 'sj_moon'); until(run, action)
  delete run._damageEnemy
  assert.deepEqual([enemy, second, boss].map(e => [e.x, e.y]), before, 'nobody pushed')
  near(enemy.x - p.x, p.radius + enemy.radius, 1, 'stopped at the first one\'s edge')
  assert.ok(p.x - x0 < MOON_DASH.length)
  const of = (target, segment) => hits.filter(h => h.target === target && h.segment === segment)
  assert.equal(of(enemy.id, 'dash').length, 1, 'the first one takes the dash')
  assert.equal(of(second.id, 'dash').length, 0, 'damage only up to the stop point')
  assert.equal(of(boss.id, 'dash').length, 0)
  for (const e of [enemy, second, boss]) assert.equal(of(e.id, 'slash').length, 1, `${e.id} slashed`)
})
test('(q) the 玄月斩 dash stops at the map edge and at a pillar', () => {
  {
    const { run } = fixture({ sj_moon: 1 })
    const p = run.state.player
    for (const e of run.state.enemies) e.x = p.x - 600
    p.x = XMAX - 60; p.faceX = 1
    const target = run.state.enemies[0]; target.x = XMAX - 10; target.y = p.y
    const action = cast(run, 'sj_moon'); clearAfterLock(run, action, target); until(run, action)
    assert.ok(p.x <= XMAX + 1e-6 && p.x > XMAX - 40, `stopped at the edge: ${p.x}`)
  }
  {
    const { run, enemy } = fixture({ sj_moon: 1 }, null, true, { arenaVersion: 1 })
    const p = run.state.player
    Object.assign(p, { x: -37 - p.radius - 50, y: 320 })
    Object.assign(enemy, { x: p.x + 45, y: 320, radius: 10 })
    for (const other of run.state.enemies) if (other !== enemy) other.x = p.x - 400
    const room = clipPillars(p, 1, 0, 90, p.radius)
    assert.ok(room > 20 && room < 80, `setup leaves less than one dash before the pillar: ${room}`)
    const x0 = p.x, action = cast(run, 'sj_moon'); clearAfterLock(run, action, enemy); until(run, action)
    assert.ok(p.x - x0 <= room + 1e-6, 'never enters the pillar')
    assert.ok(p.x - x0 > room - 1, 'reaches the pillar')
    assert.ok(clearPillars(p, p.radius - 1e-6))
  }
})
test('(r) a monster hit during the 玄月斩 dash lands and does not end the action; the slash still fires', () => {
  const { run, enemy } = fixture({ sj_moon: 1 })
  const p = run.state.player
  run._playtestAssist = false
  const action = cast(run, 'sj_moon')
  const hits = spyMoon(run)
  while (run.state.time + 1e-9 < dashAt(action) + STEP) run.advance(STEP)
  const hp = p.hp, x = p.x
  run._enemyActions = function (incoming, old) {
    TowerRun.prototype._enemyActions.call(this, incoming, old)
    incoming.push({ id: 'dash-hit', damage: 20, damageType: 'physical' })
  }
  run.advance(STEP)
  delete run._enemyActions
  assert.ok(p.hp < hp, 'the hit landed mid-dash')
  assert.ok(p.x > x, 'still dashing')
  assert.equal(run.state.actions.current, action)
  until(run, action)
  assert.ok(hits.some(h => h.target === enemy.id && h.segment === 'slash'), 'slash fired')
})
test('(s) a rooted 玄月斩 slashes in place for 70%; mid-dash snapshots resume exactly; death mid-dash cancels', () => {
  {
    const { run, enemy } = fixture({ sj_moon: 1 })
    const p = run.state.player
    const onPath = clone(run, enemy, 'rooted-path', p.x + 45, p.y)
    onPath.radius = 10
    run.state.monsterControl.rootUntil = run.state.time + 2
    const hits = spyMoon(run)
    const x0 = p.x, y0 = p.y, action = cast(run, 'sj_moon'); until(run, action)
    assert.deepEqual([p.x, p.y], [x0, y0])
    assert.equal(hits.filter(h => h.segment === 'dash').length, 0, 'no dash damage while rooted')
    const slash = hits.filter(h => h.target === enemy.id)
    assert.equal(slash.length, 1)
    // Compare against an unrooted cast: same 70% slash.
    const free = fixture({ sj_moon: 1 }), freeHits = spyMoon(free.run)
    until(free.run, cast(free.run, 'sj_moon'))
    near(slash[0].damage, freeHits.find(h => h.target === free.enemy.id && h.segment === 'slash').damage, 1e-9, 'slash 70%')
  }
  {
    const { run, enemy } = fixture({ sj_moon: 10 }, null, false)
    const p = run.state.player
    // A cloned body would not belong to any wave; move the authored one onto the path instead.
    enemy.x = p.x + 45
    const action = cast(run, 'sj_moon')
    while (run.state.time + 1e-9 < dashAt(action) + .05) run.advance(STEP)
    assert.equal(run.state.actions.current, action)
    const c = run.state.casts.find(c => c.formId === 'sj_moon')
    assert.deepEqual(c.dashHitIds, [enemy.id])
    assert.equal(validateTowerSnapshot(run.snapshot()), true)
    const restored = TowerRun.restore(run.snapshot())
    for (let i = 0; i < 40; i++) { run.advance(STEP); restored.advance(STEP) }
    assert.deepEqual(restored.snapshot(), run.snapshot())
    const bad = run.snapshot()
    bad.casts.push({ ...structuredClone(c), dashHitIds: ['x', 'x'] })
    assert.equal(validateTowerSnapshot(bad), false, 'duplicate dash hit ids are rejected')
  }
  {
    const { run } = fixture({ sj_moon: 1 })
    const action = cast(run, 'sj_moon')
    while (run.state.time + 1e-9 < dashAt(action) + .05) run.advance(STEP)
    run.state.player.hp = 0
    const x = run.state.player.x
    run.advance(STEP)
    assert.equal(run.state.phase, 'lost')
    assert.equal(run.state.actions.current, null)
    assert.ok(Math.abs(run.state.player.x - x) < 1e-9 || run.state.player.x - x <= MOON_DASH.length / 6 + 1e-6)
  }
})
// 2026-12 用户确认：剑破虚空移除突进，原地蓄力0.5秒后出刀，蓄力期间照常受击。
test('(t) 剑破虚空 never dashes: in place through the whole action, first thrust at 51/60, hittable while charging', () => {
  const { run, enemy } = fixture({ sj_line: 1 })
  const p = run.state.player
  enemy.x = p.x + 300
  clone(run, enemy, 'line-near', p.x + 50, p.y)
  run._playtestAssist = false
  const hits = []
  run._damageEnemy = function (hit, ...rest) {
    if (hit.source === 'sj_line') hits.push(this.state.time)
    return TowerRun.prototype._damageEnemy.call(this, hit, ...rest)
  }
  const x0 = p.x, y0 = p.y, action = cast(run, 'sj_line')
  near(castActionTiming('sj_line', action.hits, action.speed).charge, .5, 1e-9, 'charge')
  while (run.state.time - action.startedAt < .2) run.advance(STEP)
  const hp = p.hp
  run._enemyActions = function (incoming, old) {
    TowerRun.prototype._enemyActions.call(this, incoming, old)
    incoming.push({ id: 'charge-hit', damage: 20, damageType: 'physical' })
  }
  run.advance(STEP)
  delete run._enemyActions
  assert.ok(p.hp < hp, 'a hit during the charge lands')
  assert.equal(run.state.actions.current, action, 'and does not interrupt it')
  for (; run.state.actions.current === action; run.advance(STEP))
    assert.deepEqual([p.x, p.y], [x0, y0], `in place at ${run.state.time}`)
  delete run._damageEnemy
  assert.ok(hits.length >= 2)
  near(hits[0] - action.startedAt, 51 / 60, 1e-9, 'first thrust')
})
test('(u) 逐月斩 charges 0.5 s, then cuts at 41/51/60 in place; cooldown unchanged', () => {
  const { run, enemy } = fixture({ sj_moon_triple: 1 })
  const p = run.state.player
  enemy.x = p.x + 200
  const x0 = p.x, y0 = p.y
  run.state.cooldowns.sj_moon_triple = 0
  run.advance(STEP)
  const action = run.state.actions.current
  assert.equal(action.skill, 'sj_moon_triple')
  near(run.state.cooldowns.sj_moon_triple - action.startedAt, skillCooldown(7, run.state.loadout), 1e-9, 'cooldown')
  assert.equal(GROWTH_SKILLS.find(s => s.id === 'sj_moon_triple').cooldown, 7)
  const born = new Map()
  for (; run.state.actions.current === action; run.advance(STEP)) {
    for (const q of run.state.projectiles) if (q.source === 'sj_moon_triple' && !born.has(q.id)) born.set(q.id, run.state.time - action.startedAt)
    assert.deepEqual([p.x, p.y], [x0, y0])
  }
  const times = [...born.values()]
  assert.equal(times.length, 3)
  for (const [i, t] of [41, 51, 60].entries()) near(times[i], t / 60, 1e-9, `cut ${i + 1}`)
})
