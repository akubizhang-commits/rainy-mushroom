// 2026-12 用户报告“存档无法读写”：97 号进行中的战斗快照没有进化各自的冷却键（一剑开天等改为独立施放后必需），
// 读档校验失败、整档只读。SCHEMA 升到 98：旧档重置本模式；新档保存后重新打开仍可读写。
import test from 'node:test'
import assert from 'node:assert/strict'
import {TowerRun,validateTowerSnapshot} from '../js/xianxia/TowerRun.js'
import {TowerCampaignStore,TOWER_CAMPAIGN_KEY} from '../js/xianxia/TowerCampaign.js'
import {checksum} from '../js/xianxia/Checksum.js'
import {currentCampaignSchema} from './helpers/tower-schema.mjs'
const FORMAT='xianxia-sect-tower-campaign'
const disk=(raw=null)=>({get raw(){return raw},getItem:k=>k===TOWER_CAMPAIGN_KEY?raw:null,setItem:(k,v)=>{assert.equal(k,TOWER_CAMPAIGN_KEY);raw=v}})
const record=(state,schema=currentCampaignSchema)=>{const data=JSON.stringify(state);return JSON.stringify({format:FORMAT,schema,data,checksum:checksum(data)})}
for(const [parent,evolution] of [['sj_line','evo_tiandi'],['sj_formation','evo_sixiang'],['sj_yujian','evo_wanjian']])
 test(`a live battle with ${parent} + ${evolution} checkpoints, reopens writable and keeps both cooldowns`,()=>{
  const base=new TowerCampaignStore({getItem:()=>null,setItem(){}},0).state
  const state={...structuredClone(base),xp:14400,clearedFloor:9,skills:{sj_arc:1,sj_yujian:1,[parent]:10},books:parent==='sj_yujian'?[evolution]:[parent,evolution],evolutions:[evolution],evolutionRanks:{[evolution]:1}}
  const d=disk(record(state));let store=new TowerCampaignStore(d,0)
  assert.equal(store.readOnly,false)
  const start=store.act({type:'startFloor',floor:1,seed:123},0);assert.equal(start.ok,true)
  const run=TowerRun.restore(start.snapshot)
  for(let i=0;i<3600&&!run.state.casts.some(c=>c.formId===evolution);i++)run.advance(1/60)
  assert.ok(run.state.casts.some(c=>c.formId===evolution),`${evolution} casts in a real battle`)
  run.pause();const saved=run.snapshot()
  assert.ok(Number.isFinite(saved.cooldowns[parent])&&Number.isFinite(saved.cooldowns[evolution]))
  assert.equal(validateTowerSnapshot(saved),true)
  assert.equal(store.act({type:'checkpoint',snapshot:saved},0).ok,true)
  store=new TowerCampaignStore(d,0)
  assert.equal(store.readOnly,false);assert.equal(store.error,'')
  assert.deepEqual(store.state.activeRun.snapshot,saved)
 })
test('a schema-97 save whose live battle lacks the evolution cooldown is reset, not read-only',()=>{
 assert.equal(currentCampaignSchema,98)
 const base=new TowerCampaignStore({getItem:()=>null,setItem(){}},0).state
 const d=disk(record({...structuredClone(base),xp:500},97)),store=new TowerCampaignStore(d,0)
 assert.equal(store.readOnly,false);assert.equal(store.error,'')
 assert.deepEqual(store.migrationReport,{reset:true,fromSchema:97})
 assert.equal(JSON.parse(d.raw).schema,98)
 assert.equal(new TowerCampaignStore(d,0).readOnly,false)
})
