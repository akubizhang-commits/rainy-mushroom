import test from 'node:test'
import assert from 'node:assert/strict'
import {skillHitFeedback,collectHitFeedback,HIT_PROFILES,HIT_TINT} from '../js/xianxia/TowerHitFeedback.js'
import {TowerRun} from '../js/xianxia/TowerRun.js'
const hit=(skill='sj_yujian',extra={})=>({id:'a',kind:'hit',source:skill,targetId:'enemy',targetRadius:18,x:100,y:20,damage:5,startedAt:1,expiresAt:1.25,impact:{skill,dirX:1,dirY:0,pulseIndex:1,pulseCount:1,castId:'cast'},...extra})
for(const skill of Object.keys(HIT_PROFILES))test(`${skill}: bounded feedback, positive settlement only, deterministic expiry`,()=>{
 const h=hit(skill),before=structuredClone(h)
 for(let i=0;i<20;i++){
  const p=skillHitFeedback(h,1+i*.009);if(!p)continue
  for(const n of [p.x,p.y,p.scaleX,p.scaleY,p.fade,p.lift])assert.ok(Number.isFinite(n))
  assert.ok(Math.hypot(p.x,p.y)<=9);assert.ok(p.scaleX>.82&&p.scaleX<1.18&&p.scaleY>.82&&p.scaleY<1.18)
  assert.deepEqual(skillHitFeedback(h,1+i*.009),p)
 }
 assert.deepEqual(h,before);assert.equal(skillHitFeedback(h,1.3),null)
 for(const extra of [{damage:0},{damage:-1},{damage:Infinity},{hostile:true},{x:NaN},{targetId:null},{impact:{...h.impact,dirX:NaN}}])assert.equal(skillHitFeedback({...h,...extra},1.01),null)
 assert.equal(skillHitFeedback(h,.9),null)
})
test('same-target rapid hits merge without restarting the impact clock; heavy hit wins',()=>{
 const a=hit('sj_wanjian'),b=hit('evo_tiandi',{id:'b',startedAt:1.02,impact:{skill:'evo_tiandi',dirX:0,dirY:-1,pulseIndex:1,pulseCount:1}})
 const result=collectHitFeedback([a,b,b],1.04)
 assert.equal(result.length,1);assert.equal(result[0].skill,'evo_tiandi');assert.ok(Math.abs(result[0].age-.04)<1e-6)
 assert.equal(collectHitFeedback([a,b],1.24).length,0)
})
test('same target repeats are capped, different targets remain independent and scene has a hard cap',()=>{
 const hits=Array.from({length:100},(_,i)=>hit('sj_cross',{id:String(i),targetId:String(i)}))
 assert.equal(collectHitFeedback(hits,1.01).length,24)
 assert.deepEqual(collectHitFeedback(hits,1.01),collectHitFeedback(hits,1.01))
 assert.equal(collectHitFeedback([hit(),hit('sj_arc',{id:'b',targetId:'second'})],1.01).length,2)
})
test('formation finale is stronger but ordinary pulses are not global camera events',()=>{
 const ordinary=hit('evo_sixiang',{impact:{skill:'evo_sixiang',dirX:0,dirY:-1,pulseIndex:2,pulseCount:9}})
 const final={...ordinary,impact:{...ordinary.impact,pulseIndex:9}}
 assert.ok(skillHitFeedback(final,1.02).strength>skillHitFeedback(ordinary,1.02).strength)
 assert.equal(skillHitFeedback(ordinary,1.02).shape,'rain')
})
test('real settlement copies directional metadata without changing damage, coordinates or RNG',()=>{
 const make=()=>new TowerRun({attemptId:41,floor:1,seed:312,xp:0,hp:100,loadout:{growthVersion:1,active:{sj_arc:1},passive:{},evolutions:[],evolutionLevels:{},tutorialWaves:0,weaponId:'eq_sword_suwen',weaponQuality:1,weaponRefine:0}})
 const a=make(),b=make()
 for(const r of [a,b]){const e=r._enemy({...r.state.pending[0],id:'enemy',x:100,y:20});e.hp=e.maxHp=1000;r.state.enemies=[e]}
 const impact=hit().impact
 a._damageEnemy({target:'enemy',damage:5,direct:true,source:'sj_yujian',impact})
 b._damageEnemy({target:'enemy',damage:5,direct:true,source:'sj_yujian'})
 assert.deepEqual(a.state.enemies,b.state.enemies)
 const receipt=a.state.effects.at(-1);assert.equal(receipt.targetId,'enemy');assert.deepEqual(receipt.impact,impact);assert.notEqual(receipt.impact,impact)
 assert.equal(a.state.effects.at(-1).damage,b.state.effects.at(-1).damage)
})
test('hit input validation tolerates missing receipts and does not accept unrelated sources',()=>{
 assert.equal(skillHitFeedback(null,1),null);assert.equal(skillHitFeedback(undefined,1),null)
 assert.equal(collectHitFeedback([null,{},hit('enemy')],1).length,0)
})
// 2026-11-29 九天雷火打击感: roles come from the hit (thunder / finale / fire), not from the last pulse index.
test('leihuo hit roles: thunder is medium with a light kick, the finale is heavy, ground fire is silent and light', async () => {
  const { hitImpact: impactOf, skillHitFeedback: poseOf } = await import('../js/xianxia/TowerHitFeedback.js')
  const hit = role => ({ kind: 'hit', id: role, targetId: 'e', damage: 10, x: 0, y: 0, startedAt: 0, source: 'sj_qinglian',
    impact: { skill: 'sj_qinglian', dirX: 1, dirY: 0, pulseIndex: role === 'finale' ? 10 : role === 'fire' ? 14 : 3, pulseCount: 14, role } })
  const thunder = impactOf(hit('thunder')), finale = impactOf(hit('finale')), fire = impactOf(hit('fire'))
  assert.equal(thunder.tier, 'medium'); assert.equal(thunder.sound, null); assert.ok(thunder.kick > 0 && thunder.hold > 0)
  assert.equal(finale.tier, 'heavy'); assert.equal(finale.sound, 'heavy'); assert.ok(finale.kick > thunder.kick && finale.hold > thunder.hold)
  assert.equal(fire.tier, 'light'); assert.equal(fire.sound, null); assert.equal(fire.kick, 0); assert.equal(fire.terminal, false)
  const p = r => poseOf(hit(r), .02).strength
  assert.ok(p('finale') > p('thunder') && p('thunder') > p('fire'))
})
test('2026-12 ink-wash: sword-qi hit tints sit between the 流云斩 and 双月斩 references',()=>{
 assert.deepEqual(HIT_TINT.sj_arc,[196,226,242]);assert.deepEqual(HIT_TINT.sj_cross,[168,200,230])
 for(const skill of ['sj_moon','sj_moon_triple','sj_shadow','sj_gate','sj_line','evo_tiandi','sj_yujian','sj_jinghong','evo_wanjian']){
  const [r,g,b]=HIT_TINT[skill]
  assert.ok(r>=168&&r<=196&&g>=200&&g<=226&&b>=230&&b<=242,`${skill} ${HIT_TINT[skill]}`)
 }
})

test('swing cues land on each real release, rotate quick variants and only lead the first cut of big swings', async () => {
  const { swingCues, SWING_LEAD } = await import('../js/xianxia/TowerHitFeedback.js')
  const { castActionTiming } = await import('../js/xianxia/TowerSkillTiming.js')
  const triple = swingCues({ skill: 'sj_moon_triple', startedAt: 10, releaseAt: 10.18, hits: 3, speed: 0 })
  const releases = castActionTiming('sj_moon_triple', 3, 0).releases
  assert.deepEqual(triple.map(c => c.sound), ['swing-a', 'swing-b', 'swing-c'])
  triple.forEach((c, i) => assert.ok(Math.abs(c.at - (10 + releases[i] - SWING_LEAD[c.sound])) < 1e-9))
  assert.equal(new Set(triple.map(c => c.key)).size, 3)
  const line = swingCues({ skill: 'sj_line', startedAt: 2, releaseAt: 2.35, hits: 3, speed: 0 })
  assert.equal(line.length, 1); assert.equal(line[0].sound, 'swing-heavy'); assert.ok(line[0].at >= 2)
  const basic = swingCues({ skill: 'basic_attack', startedAt: 1, releaseAt: 1.2 })
  assert.equal(basic[0].sound, 'swing-a'); assert.ok(Math.abs(basic[0].at - 1.13) < 1e-9)
  assert.deepEqual(swingCues({ skill: 'sj_formation', startedAt: 1, releaseAt: 1.3 }), [])
  assert.deepEqual(swingCues(null), [])
})

test('formation cues follow the real 九天雷火 and 两仪 zones, and 四象 keeps no millstone', async () => {
  const { formationCues, grindingFormation, FORMATION_RAIN_LEAD } = await import('../js/xianxia/TowerHitFeedback.js')
  const liangyi = { id: 'z1', kind: 'formation', formId: 'sj_formation', hostile: false, startedAt: 4, nextAt: 4.5, pulseIndex: 0, ticks: 16, expiresAt: 12.2 }
  const sixiang = { ...liangyi, id: 'z2', formId: 'evo_sixiang' }
  const leihuo = { id: 'z3', kind: 'qinglian', hostile: false, startedAt: 6, nextAt: 6.15, pulseIndex: 1, ticks: 14, expiresAt: 8.1 }
  const s = { time: 5, zones: [liangyi, sixiang, leihuo], effects: [{ id: 'fx1', kind: 'qinglian', phase: 'windup', startedAt: 5.2 }] }
  const cues = formationCues(s)
  assert.deepEqual(cues.map(c => c.sound).sort(), ['leihuo-charge', 'leihuo-strike', 'liangyi-rain-a', 'sixiang-zhuque'])
  assert.ok(Math.abs(cues.find(c => c.sound === 'liangyi-rain-a').at - (4.5 - FORMATION_RAIN_LEAD)) < 1e-9)
  assert.equal(cues.find(c => c.sound === 'leihuo-strike').at, 6)
  assert.equal(formationCues({ time: 5, zones: [{ ...liangyi, pulseIndex: 2, nextAt: 5.5 }] })[0].sound, 'liangyi-rain-b')
  // TowerRun counts ticks down (remaining pulses): a full cast walks pulseIndex 0..15 with ticks 16..1.
  const rain = Array.from({ length: 16 }, (_, i) => formationCues({ time: 4 + i * .5, zones: [{ ...liangyi, pulseIndex: i, ticks: 16 - i, nextAt: 4.5 + i * .5 }] }))
  assert.ok(rain.every(c => c.length === 1))
  assert.deepEqual(rain.map(c => c[0].sound), Array.from({ length: 16 }, (_, i) => (i + 1) % 3 ? 'liangyi-rain-a' : 'liangyi-rain-b'))
  assert.equal(new Set(rain.map(c => c[0].key)).size, 16)
  assert.equal(formationCues({ time: 12, zones: [{ ...liangyi, pulseIndex: 16, ticks: 0, nextAt: 12.5 }] }).length, 0)
  // A hitch frame where s.time has jumped past several nextAt values still yields one cue for the zone.
  assert.equal(formationCues({ time: 9, zones: [{ ...liangyi, pulseIndex: 5, ticks: 11, nextAt: 7 }] }).length, 1)
  assert.equal(grindingFormation(s), liangyi)
  assert.equal(grindingFormation({ time: 5, zones: [sixiang] }), null)
  assert.equal(grindingFormation({ time: 13, zones: [liangyi] }), null)
})
// 2026-12-05 打击感精修第一批
test('basic attack gets light, quieter hit feedback without camera shake', async () => {
  const { hitImpact } = await import('../js/xianxia/TowerHitFeedback.js')
  const impact = hitImpact(hit('basic_attack'))
  assert.equal(impact.tier, 'light'); assert.equal(impact.sound, 'slash'); assert.equal(impact.volume, .55); assert.equal(impact.kick, 0)
  assert.equal(hitImpact(hit('sj_arc')).volume, 1)
  const pose = skillHitFeedback(hit('basic_attack'), 1.01)
  assert.equal(pose.tier, 'light'); assert.ok(pose.flash > 0 && Math.hypot(pose.x, pose.y) > 0)
})
test('medium and heavy recoil peak at 1.5x the light formula, capped at 6 and 9 px; light is unchanged', () => {
  const peak = (skill, extra) => Math.max(...Array.from({ length: 40 }, (_, i) => skillHitFeedback(hit(skill, extra), 1 + i * .005))
    .filter(Boolean).map(p => Math.hypot(p.x, p.y)))
  // Light formula: 4 * strength at the compression peak.
  assert.ok(Math.abs(peak('sj_yujian') / (4 * HIT_PROFILES.sj_yujian.strength) - 1) < .04)
  assert.ok(Math.abs(peak('sj_moon_triple') / (6 * HIT_PROFILES.sj_moon_triple.strength) - 1) < .04)
  assert.ok(Math.abs(peak('sj_line') / (6 * HIT_PROFILES.sj_line.strength) - 1) < .04)
  assert.ok(peak('sj_arc', { critical: true, impact: { skill: 'sj_arc', dirX: 1, dirY: 0, pulseIndex: 3, pulseCount: 3 } }) <= 6 + 1e-9)
  for (const skill of Object.keys(HIT_PROFILES)) for (const critical of [false, true]) {
    const p = peak(skill, { critical, impact: { skill, dirX: 1, dirY: 0, pulseIndex: 3, pulseCount: 3 } })
    assert.ok(p <= 9 + 1e-9, `${skill} ${p}`)
  }
})
test('monster darkening lasts one frame (two for heavy) and then clears', () => {
  const light = hit('sj_yujian'), medium = hit('sj_moon_triple'), heavy = hit('sj_cross')
  assert.equal(skillHitFeedback(light, 1.01).flash, .2); assert.equal(skillHitFeedback(light, 1.02).flash, 0)
  assert.equal(skillHitFeedback(medium, 1.01).flash, .35); assert.equal(skillHitFeedback(medium, 1.02).flash, 0)
  assert.equal(skillHitFeedback(heavy, 1.01).flash, .45); assert.equal(skillHitFeedback(heavy, 1.03).flash, .45)
  assert.equal(skillHitFeedback(heavy, 1.04).flash, 0)
})
test('formation finales carry their own palette instead of warm gold; ordinary pulses carry none', () => {
  const finale = skill => skillHitFeedback(hit(skill, { impact: { skill, dirX: 0, dirY: -1, pulseIndex: 9, pulseCount: 9 } }), 1.01)
  for (const skill of ['sj_formation', 'evo_sixiang', 'sj_sancai']) {
    const p = finale(skill)
    assert.ok(p.terminal && Array.isArray(p.palette) && p.palette.length >= 2, skill)
    for (const c of [p.tint, ...p.palette]) assert.notDeepEqual([...c], [248, 226, 170])
  }
  assert.deepEqual(finale('evo_sixiang').palette, [[198, 86, 66], [239, 245, 250], [120, 166, 200], [110, 172, 134]])
  assert.equal(skillHitFeedback(hit('evo_sixiang', { impact: { skill: 'evo_sixiang', dirX: 0, dirY: -1, pulseIndex: 2, pulseCount: 9 } }), 1.01).palette, undefined)
  assert.equal(skillHitFeedback(hit('sj_cross'), 1.01).palette, undefined)
})
// 2026-12-05 打击感精修第二批
test('剑破虚空 tier ramp: first two blades medium with stab, the third heavy, a single blade stays heavy', async () => {
  const { hitImpact } = await import('../js/xianxia/TowerHitFeedback.js')
  const line = (pulseIndex, pulseCount) => hit('sj_line', { impact: { skill: 'sj_line', dirX: 1, dirY: 0, pulseIndex, pulseCount, castId: 'c' } })
  for (const i of [1, 2]) {
    const impact = hitImpact(line(i, 3))
    assert.equal(impact.tier, 'medium'); assert.equal(impact.sound, 'stab'); assert.equal(impact.kick, .2)
    assert.equal(skillHitFeedback(line(i, 3), 1.01).tier, 'medium')
  }
  for (const [i, n] of [[3, 3], [1, 1]]) {
    const impact = hitImpact(line(i, n))
    assert.equal(impact.tier, 'heavy'); assert.equal(impact.sound, 'heavy'); assert.equal(impact.kick, .4)
    assert.equal(skillHitFeedback(line(i, n), 1.01).tier, 'heavy')
  }
  assert.ok(skillHitFeedback(line(3, 3), 1.01).strength > skillHitFeedback(line(2, 3), 1.01).strength)
  const rift = hitImpact(hit('sj_line_rift'))
  assert.equal(rift.tier, 'heavy'); assert.equal(rift.sound, 'rift'); assert.equal(rift.kick, .4)
  assert.deepEqual(HIT_TINT.sj_line_rift, [178, 210, 236])
})
test('batch 2 changes no other skill tier', async () => {
  const { hitImpact } = await import('../js/xianxia/TowerHitFeedback.js')
  const previous = { basic_attack: 'light', sj_yujian: 'light', sj_wanjian: 'light', sj_qinglian: 'light', evo_wuwo: 'light',
    sj_formation: 'light', evo_sixiang: 'light', sj_arc: 'medium', sj_moon_triple: 'medium', sj_shadow: 'medium', sj_sancai: 'medium',
    sj_jinghong: 'medium', evo_wanjian: 'medium', sj_mark: 'medium', sj_moon: 'heavy', sj_cross: 'heavy', evo_tiandi: 'heavy', sj_gate: 'heavy' }
  const terminalHeavy = new Set(['sj_formation', 'evo_sixiang', 'evo_wanjian', 'sj_shadow', 'sj_jinghong', 'sj_sancai'])
  for (const skill of Object.keys(HIT_PROFILES)) {
    if (skill === 'sj_line' || skill === 'sj_line_rift' || skill === 'sj_qinglian') continue
    assert.equal(hitImpact(hit(skill)).tier, previous[skill], skill)
    const last = hit(skill, { impact: { skill, dirX: 1, dirY: 0, pulseIndex: 3, pulseCount: 3, castId: 'c' } })
    assert.equal(hitImpact(last).tier, terminalHeavy.has(skill) ? 'heavy' : previous[skill], `${skill} terminal`)
  }
})
test('周天剑阵 and 无我 hits carry the short ink mark; other skills do not', () => {
  for (const skill of ['sj_wanjian', 'evo_wuwo']) assert.equal(skillHitFeedback(hit(skill), 1.01).inkMark, true)
  for (const skill of ['sj_yujian', 'sj_line', 'sj_formation']) assert.equal(skillHitFeedback(hit(skill), 1.01).inkMark, undefined)
})
// 2026-12-05 打击感精修第三批
test('hit-stop only on 一剑开天 (4 frames) and the 剑破虚空 rift echo (3 frames); every other hit has none', async () => {
  const { hitImpact, HIT_STOP } = await import('../js/xianxia/TowerHitFeedback.js')
  assert.deepEqual({ ...HIT_STOP }, { evo_tiandi: .066, sj_line_rift: .05 })
  for (const skill of Object.keys(HIT_PROFILES)) {
    const last = hit(skill, { impact: { skill, dirX: 1, dirY: 0, pulseIndex: 3, pulseCount: 3, castId: 'c', role: 'finale' } })
    for (const h of [hit(skill), last]) assert.equal(hitImpact(h).stop, HIT_STOP[skill] ?? 0, skill)
  }
  assert.equal(hitImpact(hit('sj_line')).stop, 0)
  assert.equal(hitImpact(hit('evo_tiandi', { critical: true })).stop, .066)
})
test('四象 cues: the lit eye element on each fall, the four-eye finale on the last, no 两仪 sounds', async () => {
  const { formationCues, FORMATION_RAIN_LEAD, SIXIANG_EYE_SOUNDS } = await import('../js/xianxia/TowerHitFeedback.js')
  // TowerRun: ticks = remaining falls (ticks + pulseIndex === pulseCount).
  const z = { id: 'z2', kind: 'formation', formId: 'evo_sixiang', hostile: false, startedAt: 4, nextAt: 4.5, pulseIndex: 0, ticks: 16, pulseCount: 16, expiresAt: 12.2 }
  const sound = pulseIndex => formationCues({ time: 5, zones: [{ ...z, pulseIndex, ticks: 16 - pulseIndex }] }).map(c => c.sound)
  assert.deepEqual(Array.from({ length: 15 }, (_, i) => sound(i)[0]), Array.from({ length: 15 }, (_, i) => SIXIANG_EYE_SOUNDS[i % 4]))
  assert.deepEqual(sound(15), ['sixiang-finale']); assert.deepEqual(sound(16), [])
  assert.deepEqual(formationCues({ time: 5, zones: [{ ...z, pulseCount: 20, pulseIndex: 19, ticks: 1 }] }).map(c => c.sound), ['sixiang-finale'])
  assert.deepEqual(formationCues({ time: 5, zones: [{ ...z, pulseCount: 20, pulseIndex: 15, ticks: 5 }] }).map(c => c.sound), [SIXIANG_EYE_SOUNDS[3]])
  const [cue] = formationCues({ time: 5, zones: [z] })
  assert.equal(cue.key, 'sixiang:z2:1'); assert.ok(Math.abs(cue.at - (4.5 - FORMATION_RAIN_LEAD)) < 1e-9); assert.equal(cue.channel, null)
  assert.deepEqual(formationCues({ time: 5, zones: [{ ...z, hostile: true }] }), [])
})
