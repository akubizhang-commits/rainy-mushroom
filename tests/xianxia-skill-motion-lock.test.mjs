import test from 'node:test'
import assert from 'node:assert/strict'
import { castActionTiming } from '../js/xianxia/TowerSkillTiming.js'
import { MOVEMENT_LOCKED_SKILLS, movementLocked } from '../js/xianxia/TowerAttackActions.js'
import { TowerRun, validateTowerSnapshot } from '../js/xianxia/TowerRun.js'
import { createIronWeapon } from '../js/xianxia/TowerWeapons.js'
import { clipPillars, clearPillars } from '../js/xianxia/TowerObstacles.js'
import { skillHitShare } from '../js/xianxia/TowerSkillForms.js'
import { GROWTH_SKILLS } from '../js/xianxia/TowerGrowth.js'

// 2026-12-04 用户确认：流云斩每刀前进20并推怪（连推），Boss和目标物推不动；逐月斩0.58秒原地三连斩，不动不推；
// 逐月斩、流云斩、一剑开天整个动作锁摇杆。
// 2026-12-05 用户确认：双月斩原地连挥两剑（三连斩第一、二刀），0.18/0.34秒出刀，两剑各半伤害，不动不推，整招锁摇杆。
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

test('(a) 逐月斩 is the fast 0.58 s combo; 流云斩 is 0.65 s; 一剑开天 keeps its timing', () => {
  const triple = castActionTiming('sj_moon_triple', 3, 0)
  assert.deepEqual(triple.releases, [11 / 60, 21 / 60, 30 / 60])
  assert.equal(triple.windup, 11 / 60)
  assert.equal(triple.duration, 35 / 60)
  const arc = castActionTiming('sj_arc', 3, 0)
  assert.deepEqual(arc.releases, [11 / 60, 24 / 60, 36 / 60])
  assert.equal(arc.duration, 39 / 60)
  const tiandi = castActionTiming('evo_tiandi', 1, 0)
  assert.deepEqual(tiandi.releases, [27 / 60])
  assert.equal(tiandi.duration, 33 / 60)
  const cross = castActionTiming('sj_cross', 2, 0)
  assert.deepEqual(cross.releases, [11 / 60, 21 / 60])
  assert.equal(cross.duration, 26 / 60)
  assert.deepEqual([...MOVEMENT_LOCKED_SKILLS], ['sj_moon_triple', 'sj_arc', 'evo_tiandi', 'sj_cross'])
  assert.equal(movementLocked({ current: { skill: 'sj_line', endsAt: 2 } }, 1), false)
  assert.equal(movementLocked({ current: { skill: 'sj_arc', endsAt: 2 } }, 1), true)
  assert.equal(movementLocked({ current: { skill: 'sj_arc', endsAt: 2 } }, 2), false)
  assert.equal(movementLocked({ current: null }, 1), false)
})

for (const [id, evolution] of [['sj_moon_triple', null], ['sj_arc', null], ['sj_line', 'evo_tiandi'], ['sj_cross', null]]) {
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

for (const id of ['sj_line']) {
  test(`(b) ${id} still moves during its action`, () => {
    const { run, enemy } = fixture({ [id]: 10 })
    enemy.x = run.state.player.x + 90
    run.setInput(0, 1)
    const action = cast(run, id)
    const y = run.state.player.y
    run.advance(STEP); run.advance(STEP)
    assert.equal(run.state.actions.current, action)
    assert.ok(run.state.player.y > y, `${id} keeps today's movement`)
  })
}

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
  near(moon.run.state.time - moonAction.startedAt, 35 / 60, 1e-9, '逐月斩 ends after 0.58 s')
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
