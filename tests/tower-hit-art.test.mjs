import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import {runInNewContext} from 'node:vm'
import {collectHitFeedback,skillHitFeedback,HIT_PROFILES} from '../js/xianxia/TowerHitFeedback.js'
class Color{constructor(r,g,b,a){Object.assign(this,{r,g,b,a})}}
class Graphics{
 calls=[]
 moveTo(...p){this.calls.push(p)}lineTo(...p){this.calls.push(p)}stroke(){this.calls.push([this.lineWidth,this.strokeColor.a])}close(){}fill(){this.calls.push([this.fillColor.a])}
}
const source=stripTypeScriptTypes(readFileSync(new URL('../cocos-pilot/assets/scripts/TowerHitArt.ts',import.meta.url),'utf8').replace(/^import .*$/gm,''),{mode:'transform'}).replace(/^export /gm,'')
const prefs={reducedMotion:false},presentationPreferences=()=>prefs
const Art=runInNewContext(`${source};TowerHitArt`,{Color,Graphics,collectHitFeedback,skillHitFeedback,presentationPreferences})
test('all skill styles draw finite foreground strokes only for settled hits and clear on exit',()=>{
 const art=new Art(),state={time:1.02,player:{hp:100},effects:[]}
 for(const skill of Object.keys(HIT_PROFILES)){
  state.effects=[{id:skill,kind:'hit',source:skill,targetId:'enemy',x:100,y:30,damage:4,startedAt:1,
   impact:{skill,dirX:0,dirY:1,pulseIndex:1,pulseCount:1}}]
  const before=JSON.stringify(state),g=new Graphics();art.sample(state);art.draw(g,{x:0,y:0})
  assert.equal(art.poses.length,1);assert.equal(art.covered.size,1);assert.equal(art.bodies.size,1)
  assert.ok(g.calls.length>5);assert.ok(g.calls.flat().every(Number.isFinite))
  assert.equal(JSON.stringify(state),before)
  const again=new Graphics();art.sample(state);art.draw(again,{x:0,y:0});assert.deepEqual(again.calls,g.calls)
 }
 state.player.hp=0;art.sample(state);assert.equal(art.poses.length,0);assert.equal(art.covered.size,0);assert.equal(art.bodies.size,0)
})
test('grouped and off-window hits remain covered so generic sparks cannot double the burst',()=>{
 const art=new Art(),hit={kind:'hit',targetId:'enemy',x:0,y:0,damage:4,startedAt:1,impact:{skill:'sj_cross',dirX:1,dirY:0,pulseIndex:1,pulseCount:1}}
 art.sample({time:1.2,player:{hp:100},effects:[{...hit,id:'a'},{...hit,id:'b'}]})
 assert.equal(art.poses.length,0);assert.equal(art.covered.size,2)
 art.reset();assert.equal(art.covered.size,0)
})
// 2026-12-05 打击感精修第一批: paper-white core, ink/white debris, formation colours, no pure white or warm gold.
test('hit strokes and fills never use the old pure-white core or warm-gold finale colours',()=>{
 class Recorder{colors=[];moveTo(){}lineTo(){}close(){}stroke(){this.colors.push(this.strokeColor)}fill(){this.colors.push(this.fillColor)}}
 const art=new Art(),seen=new Set()
 for(const skill of Object.keys(HIT_PROFILES))for(const [pulseIndex,pulseCount] of [[1,1],[9,9]])for(const time of [1.005,1.02,1.05]){
  const g=new Recorder()
  art.sample({time,player:{hp:100},effects:[{id:skill,kind:'hit',source:skill,targetId:'enemy',x:0,y:0,damage:4,startedAt:1,
   impact:{skill,dirX:1,dirY:0,pulseIndex,pulseCount}}]})
  art.draw(g,{x:0,y:0})
  for(const c of g.colors){const key=`${c.r},${c.g},${c.b}`;seen.add(key)
   assert.ok(!['246,250,252','250,252,255','248,226,170'].includes(key),`${skill} ${key}`)}
 }
 assert.ok(seen.has('22,33,41'),'ink debris dots');assert.ok(seen.has('239,245,250'),'paper-white core')
 assert.ok(seen.has('198,86,66'),'四象 finale debris uses the element colours')
})
test('reduced motion keeps recoil but drops the monster darkening',()=>{
 const art=new Art(),state={time:1.005,player:{hp:100},effects:[{id:'a',kind:'hit',source:'sj_cross',targetId:'enemy',x:0,y:0,damage:4,startedAt:1,
  impact:{skill:'sj_cross',dirX:1,dirY:0,pulseIndex:1,pulseCount:1}}]}
 art.sample(state);assert.ok(art.bodies.get('enemy').flash>0)
 prefs.reducedMotion=true
 try{art.sample(state);const body=art.bodies.get('enemy');assert.equal(body.flash,0);assert.ok(Math.hypot(body.x,body.y)>0)}
 finally{prefs.reducedMotion=false}
})
test('target flash is an ink halo under a tinted additive core, pooled, and off under reduced motion',()=>{
 class Node{constructor(name){Object.assign(this,{name,isValid:true,active:true,layer:1,children:[],parent:null,c:[]})}
  addChild(n){n.parent=this;this.children.push(n)}removeFromParent(){if(this.parent)this.parent.children.splice(this.parent.children.indexOf(this),1);this.parent=null}
  addComponent(T){const v=new T();this.c.push(v);return v}setPosition(x,y){this.position={x,y}}destroy(){this.isValid=false;this.removeFromParent()}}
 class UITransform{setAnchorPoint(){}setContentSize(w,h){this.size=[w,h]}}
 class Sprite{static SizeMode={CUSTOM:1}}
 class Texture2D{static Filter={LINEAR:1};setFilters(){}destroy(){}}
 const ctx={Color,Graphics,collectHitFeedback,skillHitFeedback,presentationPreferences,Node,UITransform,Sprite,Texture2D,
  SpriteFrame:class{destroy(){}},ImageAsset:class{},gfx:{BlendFactor:{SRC_ALPHA:2,ONE:1}},isValid:n=>!!n?.isValid,
  resources:{load:(_p,_t,done)=>done(null,{addRef(){},decRef(){}})}}
 const Flash=runInNewContext(`${source};TowerHitArt`,ctx),art=new Flash(),parent=new Node('fg')
 const state={time:1.01,player:{hp:100},effects:['a','b'].map(id=>({id,kind:'hit',source:'sj_cross',targetId:id,x:0,y:0,damage:4,startedAt:1,
  impact:{skill:'sj_cross',dirX:1,dirY:0,pulseIndex:1,pulseCount:1}}))}
 art.sample(state);art.flash(parent,{x:0,y:0})
 const sprites=parent.children.map(n=>n.c[1])
 assert.equal(parent.children.length,4)
 assert.deepEqual(parent.children.map(n=>n.name.split('-')[0]),['命中墨晕','命中闪光','命中墨晕','命中闪光'])
 assert.deepEqual(sprites.map(s=>s._dstBlendFactor),[undefined,1,undefined,1])
 assert.deepEqual([sprites[0].color.r,sprites[0].color.g,sprites[0].color.b],[22,33,41])
 for(const s of sprites)assert.ok(!(s.color.r>=246&&s.color.g>=250&&s.color.b>=252))
 art.sample(state);art.flash(parent,{x:0,y:0});assert.equal(parent.children.length,4,'nodes are pooled, not recreated')
 prefs.reducedMotion=true
 try{art.sample(state);art.flash(parent,{x:0,y:0});assert.ok(parent.children.every(n=>!n.active))}finally{prefs.reducedMotion=false}
 art.destroy();assert.equal(parent.children.length,0)
})
test('camera kick is linear in trauma (medium about 2 px, heavy about 4 px) and zero under reduced motion',()=>{
 const impactSource=stripTypeScriptTypes(readFileSync(new URL('../cocos-pilot/assets/scripts/TowerHitImpact.ts',import.meta.url),'utf8').replace(/^import .*$/gm,''),{mode:'transform'}).replace(/^export /gm,'')
 const Impact=runInNewContext(`${impactSource};TowerHitImpact`,{presentationPreferences,isValid:()=>false,resources:{load(){}},
  hitImpact:()=>null,swingCues:()=>[],formationCues:()=>[],grindingFormation:()=>null})
 const impact=new Impact(),peak=trauma=>{impact.trauma=trauma;let m=0;for(let t=0;t<1;t+=.001){const k=impact.cameraKick(t);m=Math.max(m,Math.abs(k.x))}return m}
 assert.ok(Math.abs(peak(.2)-2)<.05);assert.ok(Math.abs(peak(.4)-4)<.05)
 prefs.reducedMotion=true
 try{impact.trauma=.4;assert.deepEqual({...impact.cameraKick(.3)},{x:0,y:0})}finally{prefs.reducedMotion=false}
})
// 2026-12-05 打击感精修第三批：重击顿帧只停画面，减少动态、暂停、重开时都不停。
test('hit-stop freezes the picture for exactly the hold after the chosen hit, never paused, rewound or under reduced motion',()=>{
 const impactSource=stripTypeScriptTypes(readFileSync(new URL('../cocos-pilot/assets/scripts/TowerHitImpact.ts',import.meta.url),'utf8').replace(/^import .*$/gm,''),{mode:'transform'}).replace(/^export /gm,'')
 const Impact=runInNewContext(`${impactSource};TowerHitImpact`,{presentationPreferences,isValid:()=>false,resources:{load(){}},
  hitImpact:e=>({skill:e.source,tier:'heavy',sound:null,hold:0,gap:.1,kick:0,volume:1,stop:e.source==='evo_tiandi'?.066:e.source==='sj_line_rift'?.05:0}),
  swingCues:()=>[],formationCues:()=>[],grindingFormation:()=>null,AudioClip:null})
 const run=(source,opts={})=>{
  const impact=new Impact(),s={time:0,phase:'playing',player:{hp:10},effects:[]};impact.sync(null,s)
  s.time=1;s.effects=[{kind:'hit',id:'h',source,targetId:'e',damage:5,startedAt:1}];impact.sync(null,s)
  const held=[];for(let k=1;k<=8;k++){s.time=1+k/60;if(opts.pause&&k===1)s.phase='paused';if(impact.frozen(s))held.push(k);else impact.sync(null,s)}
  return {impact,s,held}
 }
 assert.deepEqual(run('evo_tiandi').held,[1,2,3],'impact frame stays on screen for 4 frames')
 assert.deepEqual(run('sj_line_rift').held,[1,2],'impact frame stays on screen for 3 frames')
 assert.deepEqual(run('sj_line').held,[])
 assert.deepEqual(run('evo_tiandi',{pause:true}).held,[])
 const {impact,s}=run('evo_tiandi');s.time=1.07;assert.equal(impact.frozen(s),false,'never after the hold')
 s.time=.5;assert.equal(impact.frozen(s),false,'a rewound clock never freezes')
 const r=run('evo_tiandi');r.s.time=1.02;r.impact.reset(r.s);assert.equal(r.impact.frozen(r.s),false,'reset clears the hold')
 assert.equal(r.impact.frozen({...r.s}),false,'another state never freezes')
 prefs.reducedMotion=true
 try{assert.deepEqual(run('evo_tiandi').held,[])}finally{prefs.reducedMotion=false}
})
