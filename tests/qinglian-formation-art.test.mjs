// 2026-11-14 九天雷火剑阵 (skill id sj_qinglian, rebuilt from 青莲剑阵): the visual timeline sits on the judgment.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { runInNewContext } from 'node:vm'
import { skillForm, leihuoNodes } from '../js/xianxia/TowerSkillForms.js'
import { LEIHUO } from '../js/xianxia/TowerGrowth.js'
const source = stripTypeScriptTypes(
  readFileSync(new URL('../cocos-pilot/assets/scripts/QinglianFormationArt.ts', import.meta.url), 'utf8')
    .replace(/^import .*$/gm, ''),
  { mode: 'transform' },
).replace(/^export /gm, '')
class Color { constructor(r, g, b, a) { this.r = r; this.g = g; this.b = b; this.a = a } }
const { leihuoFrame, LEIHUO_ART, leihuoMotion } = runInNewContext(`(()=>{${source};return {leihuoFrame,LEIHUO_ART,leihuoMotion}})()`,
  { leihuoNodes, LEIHUO, Color })
const L = 43.7, at = t => leihuoFrame(t, L), form = skillForm('sj_qinglian', 1)
test('nodes and reach rings are drawn at the judgment geometry', () => {
  const f = at(.5), n = leihuoNodes()
  assert.equal(f.nodes.length, 8); f.nodes.forEach((p, k) => { assert.equal(p.x, n[k].x); assert.equal(p.y, n[k].y) })
  assert.equal(f.radius, form.radius); assert.equal(f.nodeRadius, form.nodeRadius)
})
test('each thunder sword lands on its own pulse, the finale lands on pulse 10, and all is gone at the end', () => {
  assert.equal(at(-.8).seal, 0); assert.ok(at(-.05).nodes.every(n => n.on > .99))
  for (let k = 0; k < 8; k++) {
    const beat = k * form.interval
    assert.ok(!at(beat - .001).nodes[k].struck); assert.ok(at(beat + .001).nodes[k].struck)
    assert.ok(at(beat + .001).bursts.some(b => !b.main && b.x === at(0).nodes[k].x && b.y === at(0).nodes[k].y), `impact ${k + 1}`)
    assert.ok(at(beat - .02).bolts.length > 0, `bolt leads strike ${k + 1}`)
  }
  const finale = (LEIHUO.finalePulse - 1) * form.interval
  assert.equal(LEIHUO_ART.finaleAt, finale)
  assert.equal(at(finale - .001).finale, 0); assert.equal(at(finale).finale, 1); assert.equal(at(finale).chain.length, 8)
  assert.ok(at(finale + .001).bursts.some(b => b.main && b.r <= form.radius))
  assert.ok(at(1.25).charge > 0, 'the centre gathers during the pause')
  assert.equal(at(form.duration).fade, 0)
})
// 2026-11-29: each ground fire burns while it deals damage (0.9 s after its strike, last tick) and then dies down.
test('swords fall straight down tip first and stay planted until the end; fires burn 0.9 s where nodes were struck', () => {
  for (const s of at(.1).swords) assert.equal(s.angle, -90)
  for (let k = 0; k < 8; k++) {
    const struck = k * form.interval
    assert.ok(at(struck + .9).nodes[k].fire > 0, `fire ${k} burns through its last tick`)
    assert.equal(at(struck + 1.06).nodes[k].fire, 0, `fire ${k} is out`)
    assert.equal(at(struck - .01).nodes[k].fire, 0)
  }
  const late = at(1.6)
  assert.equal(late.swords.length, 9)
  assert.ok(late.swords.filter(s => !s.main).every((s, k) => Math.abs(s.x - late.nodes[k].x) < 1e-9))
})
// 2026-11-29: the seal is animated (turn-in, flowing fire rim, crackling thunder, chase light, ground-fire particles).
test('motion: turns in during the windup and is locked to the nodes from the first strike', () => {
  const mo = t => leihuoMotion(t, at(t))
  assert.ok(mo(-.7).spin < -30); assert.equal(mo(0).spin, 0); assert.equal(mo(1).spin, 0)
  assert.notEqual(mo(.3).fireA, mo(.6).fireA, 'the fire rim keeps turning'); assert.ok(mo(.3).fireB < 0)
  const glows = [.2, .5, .8].map(t => mo(t).seals.map(s => s.glow.toFixed(3)).join())
  assert.equal(new Set(glows).size, 3, 'the chase light moves around the seals')
  assert.deepEqual(mo(.77), mo(.77), 'same time, same frame (pause-safe)')
})
test('motion: ground-fire particles only on burning nodes, rising from the node', () => {
  const mo = t => leihuoMotion(t, at(t)), n = leihuoNodes()
  assert.equal(mo(-.1).flames.length, 0)
  const early = mo(.05).flames; assert.equal(early.length, 8, 'only node 1 burns at 0.05 s')
  for (const fl of early) { assert.ok(Math.abs(fl.x - n[0].x) < 30); assert.ok(fl.y >= n[0].y - 9 && fl.y <= n[0].y + 57) }
  assert.equal(mo(1.2).flames.length, 8 * 6, 'nodes 3–8 still burn at 1.2 s'); assert.equal(mo(1.9).flames.length, 8 * 2, 'only nodes 7 and 8 at 1.9 s')
  assert.equal(mo(2.1).flames.length, 0)
  assert.ok(mo(.5).embers.every(e => e.alpha >= 0))
})
test('impact: each strike flashes and throws sparks at its node; the finale adds a shockwave out to the rim', () => {
  const mo = t => leihuoMotion(t, at(t)), n = leihuoNodes()
  const s3 = mo(3 * form.interval + .05)
  assert.ok(s3.flashes.some(f => Math.abs(f.x - n[3].x) < 1e-9 && Math.abs(f.y - n[3].y) < 1e-9 && f.alpha > 0))
  assert.ok(s3.sparks.length >= 12); assert.equal(s3.shock, null)
  const fin = mo(LEIHUO_ART.finaleAt + .3)
  assert.ok(fin.shock && fin.shock.r > 180 && fin.shock.r <= 210, 'shockwave reaches the 200 px rim')
  assert.equal(mo(LEIHUO_ART.finaleAt + .45).shock, null)
  assert.ok(at(-.05).swords[0].trail > 0 && at(.01).swords[0].trail === 0, 'the falling sword trails until it lands')
})
