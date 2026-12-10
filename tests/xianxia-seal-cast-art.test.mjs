import test from 'node:test'
import {castActionTiming} from '../js/xianxia/TowerSkillTiming.js'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import {runInNewContext} from 'node:vm'

class Node {
  isValid=true;active=true;layer=1;components=new Map();children=[]
  constructor(name){this.name=name}
  addChild(n){n.parent=this;this.children.push(n)}
  addComponent(C){const c=new C();c.node=this;this.components.set(C,c);return c}
  getComponent(C){return this.components.get(C)}
  setPosition(x,y){this.position={x,y}}
  setScale(x,y,z){this.scale={x,y,z}}
  removeFromParent(){this.parent=null}
  destroy(){this.isValid=false}
}
class UITransform {setContentSize(w,h){this.size=[w,h]}setAnchorPoint(x,y){this.anchor=[x,y]}}
class Sprite {static SizeMode={CUSTOM:1}}
class SpriteFrame {isValid=true;destroy(){this.isValid=false}}
class Texture2D {
  static Filter={LINEAR:1}
  set image(value){this.uploadedImage=value;this.mipFilterAtUpload=this.mipFilter}
  get image(){return this.uploadedImage}
  setMipFilter(value){this.mipFilter=value}
  setFilters(){}
  destroy(){}
}
class Graphics {clear(){}moveTo(){}lineTo(){}close(){}fill(){}stroke(){}circle(){}}
class Color {constructor(value){this.value=value}}
class ImageAsset {refs=0;addRef(){this.refs++}decRef(){this.refs--}}
class JsonAsset {}
class Rect {constructor(x,y,width,height){Object.assign(this,{x,y,width,height})}}
class Size {constructor(width,height){Object.assign(this,{width,height})}}
function fixture(options){
  const requests=[]
  const qualityCode=stripTypeScriptTypes(readFileSync(new URL('../cocos-pilot/assets/scripts/WeaponQualityArt.ts',import.meta.url),'utf8')
    .replace(/^import .*$/gm,''),{mode:'transform'}).replace(/^export /gm,'')
  const WeaponQualityArt=runInNewContext(`(()=>{${qualityCode};return WeaponQualityArt})()`,{Color,Graphics})
  const code=stripTypeScriptTypes(readFileSync(new URL('../cocos-pilot/assets/scripts/TowerCharacterArt.ts',import.meta.url),'utf8')
    .replace(/^import .*$/gm,''),{mode:'transform'}).replace(/^export /gm,'')
  const Art=runInNewContext(`(()=>{${code};return TowerCharacterArt})()`,{
    Node,UITransform,Sprite,SpriteFrame,Texture2D,Graphics,Color,ImageAsset,JsonAsset,Rect,Size,WeaponQualityArt,castActionTiming,
    isValid:n=>n?.isValid===true,equipmentTier:()=>({color:'#fff'}),isStarterEquipment:()=>false,
    resources:{load:(path,Type,done)=>requests.push({path,Type,done})},
  })
  const art=new Art(options),parent=new Node('world')
  const atlas={version:1,width:2048,height:384,cellWidth:256,cellHeight:384,facing:'right',
    anchor:[133,285],bodyHeight:160,
    frames:Array.from({length:8},(_,i)=>({x:i*256,y:0,w:256,h:384,grip:[150,210],guard:[164,220],direction:[1,1]})),
    clips:{idle:{frames:[0],fps:1,loop:true},walk:{frames:[1,2],fps:12,loop:true},
      run:{frames:[3,4],fps:12,loop:true},slash:{frames:[5,6,7],hitFrame:1,fps:10,loop:false}}}
  const s={time:10,phase:'fighting',player:{hp:100,faceX:1,x:0,y:0,moveSpeed:100},loadout:{}}
  art.draw(parent,s,0,0,false)
  for(const req of requests.filter(r=>r.path==='tower-character/ground-actions')){
    const a=new req.Type();if(req.Type===ImageAsset){a.width=2048;a.height=384}else a.json=atlas
    req.done(null,a)
  }
  art.draw(parent,s,0,0,false)
  const seal={...atlas,width:2048,height:1024,cellWidth:512,cellHeight:512,bodyHeight:370,anchor:[258,441],
    frames:Array.from({length:8},(_,i)=>({x:(i%4)*512,y:Math.floor(i/4)*512,w:512,h:512,
      grip:[200,260],guard:[220,250],direction:[i<4?1:-1,-.3]})),
    clips:{}}
  for(const [side,offset] of [['right',0],['left',4]]){
    seal.clips[side+'Windup']={frames:[offset,offset+1],fps:12,loop:false}
    seal.clips[side+'Hold']={frames:[offset+2],fps:12,loop:true}
    seal.clips[side+'Recovery']={frames:[offset+3],fps:12,loop:false}
  }
  return {art,parent,s,seal,requests}
}
test('menu portrait skips unused seal resources while retaining the shared character renderer',()=>{
 const {art,requests}=fixture({sealActions:false})
 assert.equal(requests.some(r=>r.path==='tower-character/seal-actions'),false)
 assert.ok(art.body.spriteFrame)
 art.destroy()
})
test('seal uses directional frames and simulation timing while sword qi retains slash',()=>{
  const {art,parent,s,seal}=fixture()
  art.sealAtlas=seal;art.sealFrames=seal.frames.map(f=>Object.assign(new SpriteFrame(),{rect:f}))
  s.actions={current:{skill:'sj_yujian',startedAt:10,releaseAt:10.3,endsAt:10.5,dirX:1}}
  s.time=10.16;art.draw(parent,s,17,20,false)
  assert.equal(art.body.spriteFrame,art.sealFrames[1],'windup must use authored seal')
  s.time=10.3;art.draw(parent,s,17,20,false)
  assert.equal(art.body.spriteFrame,art.sealFrames[2],'release holds upright fingers')
  const frozen=art.body.spriteFrame,unchanged=JSON.stringify(s)
  art.draw(parent,s,17,20,false);assert.equal(art.body.spriteFrame,frozen)
  assert.equal(JSON.stringify(s),unchanged,'renderer must not mutate combat or saves')
  s.actions.current.dirX=-1;s.player.faceX=-1;art.draw(parent,s,17,20,true)
  assert.equal(art.body.spriteFrame,art.sealFrames[6],'flight uses authored left-facing seal')
  assert.ok(art.root.scale.x>0,'never mirror seal hands')
  s.time=10.49;art.draw(parent,s,17,20,true)
  assert.equal(art.body.spriteFrame,art.sealFrames[7],'recover before action ends')
  s.actions.current.skill='sj_moon';s.actions.current.dirX=1;s.time=10.3
  art.draw(parent,s,17,20,false)
  assert.equal(art.body.spriteFrame,art.frames[6],'sword qi keeps slash')
  s.player.hp=0;art.draw(parent,s,17,20,false);assert.equal(art.root.active,false)
  art.destroy();assert.equal(frozen.isValid,false)
})
test('equipped weapon art switches safely, keeps original color, and releases late loads',()=>{
  const {art,parent,s,requests}=fixture()
  s.loadout.weapon={definitionId:'eq_sword_suwen',tier:'fa'}
  art.draw(parent,s,0,0,false)
  const req=requests.find(r=>r.path==='tower-held-weapons-v2/eq_sword_suwen')
  assert.ok(req,'equipped sword must request its own artwork')
  s.loadout.weapon={definitionId:'eq_sword_zhenyue',tier:'bao'}
  art.draw(parent,s,0,0,false)
  const old=new ImageAsset();old.width=700;old.height=80;req.done(null,old)
  art.draw(parent,s,0,0,false)
  assert.equal(art.heldBlade.node.active,false,'old sword must not flash during new load')
  const current=requests.find(r=>r.path==='tower-held-weapons-v2/eq_sword_zhenyue')
  const image=new ImageAsset();image.width=700;image.height=80;current.done(null,image)
  const before=JSON.stringify(s)
  art.draw(parent,s,0,0,false)
  assert.equal(art.heldBlade.node.active,true)
  assert.equal(art.heldBlade.color.value,'#ffffff','tier must not tint source art')
  assert.equal(JSON.stringify(s),before,'presentation cannot change run/save state')
  s.loadout.weapon={definitionId:'unknown',tier:'fa'}
  art.draw(parent,s,0,0,false)
  assert.equal(art.heldBlade.node.active,false,'unmapped weapons use neutral fallback')
  assert.equal(art.sword.fillColor.value,'#dce4e6')
  art.destroy();assert.equal(image.refs,0);assert.equal(old.refs,0)
})
test('held sword enables minification filtering before uploading the full-resolution image',()=>{
  const {art,parent,s,requests}=fixture()
  s.loadout.weapon={definitionId:'eq_sword_suwen',tier:'fa'}
  art.draw(parent,s,0,0,false)
  const req=requests.find(r=>r.path.endsWith('/eq_sword_suwen'))
  const image=new ImageAsset();image.width=1024;image.height=128
  req.done(null,image);art.draw(parent,s,0,0,false)
  const texture=art.heldBlade.spriteFrame.texture
  assert.equal(texture.mipFilterAtUpload,Texture2D.Filter.LINEAR,
    'setting the filter after image upload cannot allocate generated mip levels')
  assert.equal(texture.image,image,'keep the high-resolution source available for close views')
  art.destroy();assert.equal(image.refs,0)
})
test('missing weapon art keeps the neutral fallback and callbacks after destruction retain nothing',()=>{
  const {art,parent,s,requests}=fixture()
  s.loadout.weapon={definitionId:'eq_sword_suwen',tier:'fa'}
  art.draw(parent,s,0,0,false)
  requests.find(r=>r.path==='tower-held-weapons-v2/eq_sword_suwen').done(new Error('404'),null)
  art.draw(parent,s,0,0,false)
  assert.equal(art.heldBlade.node.active,false)
  assert.equal(art.sword.fillColor.value,'#dce4e6')
  s.loadout.weapon={definitionId:'eq_sword_zhenyue',tier:'bao'}
  art.draw(parent,s,0,0,false)
  const late=requests.find(r=>r.path==='tower-held-weapons-v2/eq_sword_zhenyue')
  art.destroy()
  const image=new ImageAsset();image.width=699;image.height=89
  late.done(null,image)
  assert.equal(image.refs,0)
  assert.equal(art.heldArt.size,0)
})
test('seal asset loader validates and releases its own image without breaking base art',()=>{
  const {art,parent,s,seal,requests}=fixture()
  const pending=requests.filter(r=>r.path==='tower-character/seal-actions')
  assert.equal(pending.length,2)
  const image=new ImageAsset();image.width=seal.width;image.height=seal.height
  for(const req of pending){const a=req.Type===ImageAsset?image:Object.assign(new JsonAsset(),{json:seal});req.done(null,a)}
  s.actions={current:{skill:'sj_formation',startedAt:10,releaseAt:10.3,endsAt:10.5,dirX:1}}
  s.time=10.3;art.draw(parent,s,0,0,false)
  assert.equal(art.body.spriteFrame,art.sealFrames[2])
  assert.equal(image.refs,1);art.destroy();assert.equal(image.refs,0)
})
test('flight sword qi advances riding slash frames, follows riding direction and freezes on pause',()=>{
 const {art,parent,s}=fixture()
 art.atlas.clips.flightSlash={...art.atlas.clips.slash,frames:[2,3,4]}
 for(const skill of ['sj_arc','sj_moon','sj_moon_triple','sj_cross','sj_line','evo_tiandi','basic_attack']){
  // 2026-12-03: 逐月斩 now shares 流云斩's three saved cuts (1.3 s timing).
  // 2026-12-05: 双月斩 uses the first two cuts.
  const triple=['sj_arc','sj_moon_triple','sj_cross'].includes(skill),hits=skill==='sj_cross'?2:triple?3:1
  const timing=triple?castActionTiming(skill,hits):null;
  const releaseAt=10+(timing?.releases[0]??.3),endsAt=10+(timing?.duration??.5);
  s.player.faceX=-1;s.actions={current:{skill,startedAt:10,releaseAt,endsAt,dirX:1,hits,speed:0}}
  s.time=10.1;art.draw(parent,s,0,0,true)
  assert.equal(art.body.spriteFrame,art.frames[2],skill+' flight windup')
  s.time=releaseAt;art.draw(parent,s,0,0,true)
  assert.equal(art.body.spriteFrame,art.frames[3],skill+' flight release')
  assert.equal(art.visibleFacing,-1,'feet must face with riding sword')
  const frame=art.body.spriteFrame,pos={...art.root.position}
  art.draw(parent,s,0,0,true);assert.equal(art.body.spriteFrame,frame);assert.deepEqual(art.root.position,pos)
  // 2026-12-05：普攻画面放宽到原时长的5/3，出刀帧不变。
  const shown=skill==='basic_attack'?10+(endsAt-10)*5/3:endsAt
  s.time=shown+.01;art.draw(parent,s,0,0,true);assert.equal(art.body.spriteFrame,art.frames[1])
 }
})
// 2026-12-03 用户确认：逐月斩/流云斩用三连斩，一剑开天原地掐剑诀。
function tripleAtlas(){
  return {version:1,width:2048,height:768,cellWidth:256,cellHeight:384,facing:'right',anchor:[133,285],bodyHeight:160,
    frames:Array.from({length:10},(_,i)=>({x:(i%8)*256,y:Math.floor(i/8)*384,w:256,h:384,grip:[150,210],guard:[164,220],direction:[1,-.2]})),
    clips:{tripleSlash:{frames:[0,1,2,3,4,5,6,7,8,9],fps:24,loop:false,cuts:[{start:0,end:3,hit:1},{start:4,end:6,hit:5},{start:7,end:9,hit:8}]}}}
}
function answer(requests,path,json,error=null){
  for(const req of requests.filter(r=>r.path===path)){
    if(error){req.done(error,null);continue}
    const a=new req.Type();if(req.Type===ImageAsset){a.width=json.width;a.height=json.height}else a.json=json
    req.done(null,a)
  }
}
function play(art,parent,s,skill,{dirX=1,flying=false,hits=3}={}){
  const timing=castActionTiming(skill,hits,0),ticks=Math.round(timing.duration*60),seen=[]
  s.actions={current:{skill,hits,speed:0,startedAt:10,releaseAt:10+timing.releases[0],endsAt:10+timing.duration,dirX,dirY:0}}
  for(let k=0;k<ticks;k++){
    s.time=10+k/60;art.draw(parent,s,0,0,flying)
    seen.push({tick:k,triple:art.tripleFrames.indexOf(art.body.spriteFrame),base:art.frames.indexOf(art.body.spriteFrame),scaleX:art.root.scale.x,angle:art.root.angle})
  }
  return {timing,seen,releaseTicks:timing.releases.map(t=>Math.round(t*60))}
}
test('逐月斩 and 流云斩 play the authored three cuts with hit frames on the saved release ticks',()=>{
  const {art,parent,s,requests}=fixture(),atlas=tripleAtlas()
  answer(requests,'tower-character/triple-slash',atlas)
  assert.equal(art.tripleFrames.length,10)
  const cuts=atlas.clips.tripleSlash.cuts
  for(const skill of ['sj_moon_triple','sj_arc']){
    const {seen,releaseTicks,timing}=play(art,parent,s,skill)
    assert.ok(seen.every(x=>x.triple>=0),skill+' renders only triple-atlas frames')
    releaseTicks.forEach((tick,i)=>assert.equal(seen[tick].triple,cuts[i].hit,`${skill} cut ${i+1} hit frame at its release`))
    for(const [i,cut] of cuts.entries()){
      const inCut=seen.filter(x=>x.triple>=cut.start&&x.triple<=cut.end)
      for(let k=1;k<inCut.length;k++)assert.ok(inCut[k].triple>=inCut[k-1].triple,`${skill} cut ${i+1} advances monotonically`)
      assert.ok(inCut.length>0)
    }
    assert.ok(seen.every(x=>x.scaleX>0&&x.angle===0),'right facing, upright')
    // 2026-12：逐月斩0.5秒蓄力＋0.58秒三连斩；流云斩0.65秒快速三连斩。
    if(skill==='sj_moon_triple')assert.equal(Math.round(timing.duration*60),65,'逐月斩 charge + fast combo')
    if(skill==='sj_arc')assert.ok(timing.duration>.6&&timing.duration<.7,'流云斩 is the 0.65 s combo')
  }
  const left=play(art,parent,s,'sj_moon_triple',{dirX:-1})
  assert.ok(left.seen.every(x=>x.scaleX<0),'left facing mirrors the right-facing source')
  s.time=10+left.timing.duration+.01;art.draw(parent,s,0,0,false)
  assert.equal(art.tripleFrames.indexOf(art.body.spriteFrame),-1,'returns to the ground clips after the action')
})
// 2026-12-05 用户确认：双月斩原地连挥两剑，用三连斩第一刀（斜斩）和第二刀（横斩）。
test('双月斩 plays cuts 1 and 2 with hit frames on its two release ticks, both facings',()=>{
  const {art,parent,s,requests}=fixture(),atlas=tripleAtlas()
  answer(requests,'tower-character/triple-slash',atlas)
  const cuts=atlas.clips.tripleSlash.cuts
  for(const dirX of [1,-1]){
    const {seen,releaseTicks,timing}=play(art,parent,s,'sj_cross',{dirX,hits:2})
    assert.deepEqual(releaseTicks,[11,21]);assert.equal(Math.round(timing.duration*60),26)
    assert.ok(seen.every(x=>x.triple>=0&&x.triple<=cuts[1].end),'only cuts 1 and 2 of the triple atlas')
    releaseTicks.forEach((tick,i)=>assert.equal(seen[tick].triple,cuts[i].hit,`cut ${i+1} hit frame at its release`))
    assert.ok(seen.every(x=>dirX<0?x.scaleX<0:x.scaleX>0))
  }
  const riding=fixture()
  answer(riding.requests,'tower-character/triple-slash',atlas)
  riding.art.atlas.clips.flightSlash={...riding.art.atlas.clips.slash,frames:[2,3,4]}
  const flown=play(riding.art,riding.parent,riding.s,'sj_cross',{flying:true,hits:2})
  for(const tick of flown.releaseTicks)assert.equal(flown.seen[tick].base,3,'riding slash hit frame per cut')
})
test('riding 逐月斩 and a missing triple atlas keep the slash clips split into three strokes',()=>{
  const flight=fixture()
  answer(flight.requests,'tower-character/triple-slash',tripleAtlas())
  flight.art.atlas.clips.flightSlash={...flight.art.atlas.clips.slash,frames:[2,3,4]}
  const riding=play(flight.art,flight.parent,flight.s,'sj_moon_triple',{flying:true})
  assert.ok(riding.seen.every(x=>x.triple===-1),'riding never shows the on-foot combo')
  for(const tick of riding.releaseTicks)assert.equal(riding.seen[tick].base,3,'riding slash hit frame per cut')
  const missing=fixture()
  answer(missing.requests,'tower-character/triple-slash',null,new Error('404'))
  const fallback=play(missing.art,missing.parent,missing.s,'sj_moon_triple')
  assert.equal(missing.art.tripleFrames.length,0)
  for(const tick of fallback.releaseTicks)assert.equal(fallback.seen[tick].base,6,'slash hit frame per cut')
  const before=fallback.releaseTicks[1]-1
  assert.equal(fallback.seen[before].base,5,'each cut restarts its own windup')
  const invalid=fixture(),bad=tripleAtlas()
  bad.clips.tripleSlash.cuts[1]={start:5,end:6,hit:4}
  answer(invalid.requests,'tower-character/triple-slash',bad)
  assert.equal(invalid.art.tripleFrames.length,0,'cut hits outside their cut are rejected')
})
test('一剑开天 renders the sword seal in place, and the combo hides on death and freezes on pause',()=>{
  const {art,parent,s,seal,requests}=fixture()
  answer(requests,'tower-character/seal-actions',seal)
  answer(requests,'tower-character/triple-slash',tripleAtlas())
  const timing=castActionTiming('evo_tiandi',1,0)
  s.actions={current:{skill:'evo_tiandi',hits:1,speed:0,startedAt:10,releaseAt:10+timing.releases[0],endsAt:10+timing.duration,dirX:1,dirY:0}}
  for(let k=0;k<Math.round(timing.duration*60);k++){
    s.time=10+k/60;art.draw(parent,s,0,0,false)
    assert.ok(art.sealFrames.indexOf(art.body.spriteFrame)>=0,'tiandi tick '+k+' uses seal, not slash')
    assert.equal(art.root.angle,0,'no heavy lean')
  }
  const {seen,timing:combo}=play(art,parent,s,'sj_moon_triple')
  s.time=10+combo.releases[1];art.draw(parent,s,4,5,false)
  const frame=art.body.spriteFrame,pos={...art.root.position},unchanged=JSON.stringify(s)
  for(let i=0;i<3;i++)art.draw(parent,s,4,5,false)
  assert.equal(art.body.spriteFrame,frame,'paused clock keeps the same frame');assert.deepEqual(art.root.position,pos)
  assert.equal(JSON.stringify(s),unchanged,'renderer must not mutate the run')
  assert.ok(seen.length>0)
  s.player.hp=0;art.draw(parent,s,4,5,false)
  assert.equal(art.root.active,false,'death hides the character mid-combo')
  const image=art.tripleImage;art.destroy();assert.equal(image.refs,0,'triple atlas released')
})
// 2026-12-05 用户确认：站立待机改用循环动作，普攻在原挥剑与反手斩之间交替；御剑仍用踩剑帧。
function extraAtlas(clip,count,extra){
  return {version:1,width:2048,height:768,cellWidth:256,cellHeight:384,facing:'right',anchor:[133,285],bodyHeight:160,
    frames:Array.from({length:count},(_,i)=>({x:(i%8)*256,y:Math.floor(i/8)*384,w:256,h:384,grip:[150,210],guard:[164,220],direction:[1,.5]})),
    clips:{[clip]:{frames:Array.from({length:count},(_,i)=>i),...extra}}}
}
test('standing idle plays the authored loop on foot only and drops the procedural breath',()=>{
 const {art,parent,s,requests}=fixture()
 answer(requests,'tower-character/idle-loop',extraAtlas('idle',4,{fps:8,loop:true}))
 const idle=art.extra.idle
 s.time=10;art.draw(parent,s,0,0,false);assert.strictEqual(art.body.spriteFrame,idle.frames[0])
 s.time=10+2.5/8;art.draw(parent,s,0,0,false);assert.strictEqual(art.body.spriteFrame,idle.frames[2])
 assert.equal(art.root.scale.y,108/160,'the authored loop replaces the procedural breath')
 s.loadout={passive:{sj_flight:1}};art.draw(parent,s,0,0,true)
 assert.strictEqual(art.body.spriteFrame,art.frames[1],'riding keeps the planted-feet frame')
})
test('live basic swings alternate forehand and backhand; a restored swing defaults to the forehand',()=>{
 const {art,parent,s,requests}=fixture()
 answer(requests,'tower-character/backhand-slash',extraAtlas('backhandSlash',5,{fps:12,loop:false,hitFrame:3}))
 const back=art.extra.backhand
 const swing=start=>{
  const basic={skill:'basic_attack',startedAt:start,releaseAt:start+.1,endsAt:start+.2,dirX:1,dirY:0}
  art.observeCast(basic);s.actions={current:null,basic};s.time=start+.1;art.draw(parent,s,0,0,false)
  return art.body.spriteFrame
 }
 assert.strictEqual(swing(20),art.frames[6],'first swing: forehand hit frame')
 assert.strictEqual(swing(21),back.frames[3],'second swing: backhand hit frame on the damage tick')
 assert.strictEqual(swing(22),art.frames[6])
 s.time=22.3;s.actions={current:null,basic:null};art.draw(parent,s,0,0,false)
 assert.notStrictEqual(art.body.spriteFrame,art.frames[0],'recovery still playing at 0.3 s')
 s.time=22.34;art.draw(parent,s,0,0,false);assert.equal(art.attack,null)
 const restored={skill:'basic_attack',startedAt:30,releaseAt:30.1,endsAt:30.2,dirX:1,dirY:0}
 s.actions={current:null,basic:restored};s.time=30.1;art.draw(parent,s,0,0,false)
 assert.strictEqual(art.body.spriteFrame,art.frames[6],'no live cast: forehand')
 art.observeCast({skill:'basic_attack',startedAt:40,releaseAt:40.1,endsAt:40.2,dirX:1,dirY:0})
 s.loadout={passive:{sj_flight:1}};s.actions={current:null,basic:{skill:'basic_attack',startedAt:40,releaseAt:40.1,endsAt:40.2,dirX:1,dirY:0}}
 s.time=40.1;art.draw(parent,s,0,0,true)
 assert.ok(art.frames.includes(art.body.spriteFrame),'riding backhand falls back to the base atlas')
})
// 2026-12 用户确认：剑破虚空移除突进，改为原地蓄力0.5秒：不再加载突进穿刺图集，地面挥剑加3°前倾；
// 玄月斩蓄力0.2秒、逐月斩蓄力0.5秒；蓄力沿用起手帧（定在出刀帧前两帧），并在剑身聚起墨风剑气。
// 14-frame slash (hit ordinal 8) over the 8 test cells: ordinal 6 → cell 6, the hit ordinal 8 → cell 7.
const LONG_SLASH={frames:[0,1,2,3,4,5,6,7,7,7,7,7,7,7],hitFrame:8,fps:24,loop:false}
function live(s,skill,hits,dirX=1){
  const t=castActionTiming(skill,hits,0)
  s.actions={current:{skill,hits,speed:0,startedAt:10,releaseAt:10+t.releases[0],endsAt:10+t.duration,dirX,dirY:0}}
  return t
}
function spyQi(art){
  const g=art.chargeQi,calls={n:0}
  g.fill=()=>{calls.n++};g.clear=()=>{calls.n=0}
  return calls
}
test('剑破虚空 without the thrust atlas charges in place on the ground slash',()=>{
 const {art,parent,s,requests}=fixture()
 art.atlas.clips.slash=LONG_SLASH
 for(const dirX of [1,-1]){
  const t=live(s,'sj_line',1,dirX)
  assert.equal(t.charge,.5)
  s.time=10+.25;art.draw(parent,s,0,0,false)
  assert.strictEqual(art.body.spriteFrame,art.frames[6],'mid charge holds the cocked windup frame')
  assert.equal(art.root.angle,3*dirX,'3° thrust lean, facing-signed')
  s.time=10+51/60;art.draw(parent,s,0,0,false)
  assert.strictEqual(art.body.spriteFrame,art.frames[7],'hit frame on the release tick')
 }
})
test('玄月斩 without the lunge atlas falls back to the held cocked frame; qi gathers then clears',()=>{
 const {art,parent,s}=fixture()
 art.atlas.clips.slash=LONG_SLASH
 const t=live(s,'sj_moon',1)
 assert.equal(t.charge,.2)
 s.time=10+.04;art.draw(parent,s,0,0,false)
 const early=art.frames.indexOf(art.body.spriteFrame)
 assert.ok(early>=0&&early<6,'ramps into the hold during the first 40%')
 const qi=spyQi(art)
 s.time=10+.15;art.draw(parent,s,0,0,false)
 assert.strictEqual(art.body.spriteFrame,art.frames[6],'hold during the charge')
 assert.ok(qi.n>0,'聚气 drawn during the charge')
 const frame=art.body.spriteFrame,n=qi.n
 art.draw(parent,s,0,0,false)
 assert.strictEqual(art.body.spriteFrame,frame,'paused clock keeps the frame');assert.equal(qi.n,n,'and the same qi')
 s.time=10+18/60;art.draw(parent,s,0,0,false)
 assert.strictEqual(art.body.spriteFrame,art.frames[7],'hit frame on the slash tick')
 s.time=10+.2+.12+1/60;art.draw(parent,s,0,0,false)
 assert.equal(qi.n,0,'qi cleared after its fade')
 s.time=10+.1;art.draw(parent,s,0,0,false);assert.ok(qi.n>0)
 s.player.hp=0;art.draw(parent,s,0,0,false)
 assert.equal(qi.n,0,'qi cleared on death');assert.equal(art.root.active,false)
})
// 2026-12 用户选P2：玄月斩地面施放用拔刀斩视频剪出的 iai-draw 图集（19帧）：蓄力第0–3帧后定在第4帧，
// 突进第5–7帧，第8帧落在出刀那一刻，第9–18帧收势（比动作多留20/60秒，一动即止）；御剑仍用御剑挥剑。剑由游戏按标准长度画。
const IAI={fps:24,loop:false,hitFrame:8,chargeHold:4,dashFrames:[5,6,7]}
test('玄月斩 plays the iai-draw cut: coiled charge, draw-back on the dash, draw-cut frame on the slash tick',()=>{
 const {art,parent,s,requests}=fixture()
 assert.equal(requests.some(r=>r.path==='tower-character/lunge-thrust'),true,'2026-12-09: lunge-thrust is loaded again, for 剑破虚空')
 answer(requests,'tower-character/iai-draw',{...extraAtlas('iaiDraw',19,IAI),height:1152})
 const lunge=art.extra.lunge,cell=()=>lunge.frames.indexOf(art.body.spriteFrame)
 for(const dirX of [1,-1]){
  art.attack=null
  const t=live(s,'sj_moon',1,dirX)
  const qi=spyQi(art)
  s.time=10+1/60;art.draw(parent,s,0,0,false);assert.equal(cell(),0,'charge starts the crouch')
  s.time=10+9/60;art.draw(parent,s,0,0,false);assert.equal(cell(),4,'holds the coiled frame for the rest of the charge')
  assert.ok(qi.n>0,'聚气 on the drawn-back blade')
  assert.ok(Math.sign(art.root.scale.x)===dirX,'facing')
  for(const [tick,want] of [[12,5],[13,5],[14,6],[15,6],[16,7],[17,7]]){
   s.time=10+tick/60;art.draw(parent,s,0,0,false);assert.equal(cell(),want,`dash tick ${tick}`)
  }
  s.time=10+t.releases[0];art.draw(parent,s,0,0,false);assert.equal(cell(),8,'draw-cut frame on the slash tick')
  s.time=10+t.duration-1/60;art.draw(parent,s,0,0,false);assert.ok(cell()>8&&cell()<18)
  s.actions={current:null,basic:null}
  s.time=10+t.releases[0]+19/60;art.draw(parent,s,0,0,false);assert.equal(cell(),18,'recovery outlasts the action')
  s.time=10+t.releases[0]+21/60;art.draw(parent,s,0,0,false);assert.equal(cell(),-1,'then back to the base atlas')
  assert.equal(art.attack,null)
 }
 art.attack=null;const t=live(s,'sj_moon',1);s.time=10+t.releases[0];art.draw(parent,s,0,0,false)
 s.actions={current:null,basic:null};art.mode='run';s.time=10+t.duration+1/60;art.draw(parent,s,0,0,false)
 assert.equal(art.attack,null);assert.equal(cell(),-1)
 art.mode='idle';art.attack=null;live(s,'sj_moon',1);s.loadout={passive:{sj_flight:1}};s.time=10+.15;art.draw(parent,s,0,0,true)
 assert.equal(cell(),-1,'riding never uses the iai atlas')
})
// 2026-12-09 P1：剑破虚空地面用 lunge-thrust 原地穿刺（17帧，hitFrame 6）：蓄力前2/3走到弓步起手第5帧并定到出刀，
// 第6帧落在出刀那一刻，收势至少留24/60秒；一动即止；御剑仍用御剑挥剑。不位移、不改判定。
test('剑破虚空 plays the in-place lunge thrust: charge holds the lunge start, thrust frame on the release tick',()=>{
 const {art,parent,s,requests}=fixture()
 answer(requests,'tower-character/lunge-thrust',{...extraAtlas('lungeThrust',17,{fps:12,loop:false,hitFrame:6}),height:1152})
 const thrust=art.extra.thrust,cell=()=>thrust.frames.indexOf(art.body.spriteFrame)
 for(const dirX of [1,-1]){
  art.attack=null
  const t=live(s,'sj_line',1,dirX)
  assert.equal(Math.round(t.releases[0]*60),51);assert.equal(Math.round(t.charge*60),30)
  const qi=spyQi(art)
  s.time=10+1/60;art.draw(parent,s,0,0,false);assert.equal(cell(),0,'charge opens on the draw-back')
  assert.equal(art.root.position.x,0,'in place');assert.equal(art.root.angle,0,'authored pose, no procedural lean')
  for(const tick of [20,27,40,50]){s.time=10+tick/60;art.draw(parent,s,0,0,false);assert.equal(cell(),5,`holds the lunge start at tick ${tick}`);if(tick===27)assert.ok(qi.n>0,'聚气 on the drawn blade')}
  assert.ok(Math.sign(art.root.scale.x)===dirX,'facing')
  const frame=art.body.spriteFrame;art.draw(parent,s,0,0,false);assert.strictEqual(art.body.spriteFrame,frame,'paused clock keeps the frame')
  s.time=10+t.releases[0];art.draw(parent,s,0,0,false);assert.equal(cell(),6,'thrust frame on the release tick')
  s.time=10+t.duration-1/60;art.draw(parent,s,0,0,false);assert.ok(cell()>6&&cell()<16)
  s.actions={current:null,basic:null}
  s.time=10+t.releases[0]+23/60;art.draw(parent,s,0,0,false);assert.equal(cell(),16,'recovery outlasts the action')
  s.time=10+t.releases[0]+25/60;art.draw(parent,s,0,0,false);assert.equal(cell(),-1,'then back to the base atlas')
  assert.equal(art.attack,null)
 }
 art.attack=null;const t=live(s,'sj_line',1);s.time=10+t.releases[0];art.draw(parent,s,0,0,false)
 s.actions={current:null,basic:null};art.mode='run';s.time=10+t.duration+1/60;art.draw(parent,s,0,0,false)
 assert.equal(art.attack,null,'moving again drops the recovery');assert.equal(cell(),-1)
 art.mode='idle';art.attack=null;live(s,'sj_line',1);s.loadout={passive:{sj_flight:1}};s.time=10+.3;art.draw(parent,s,0,0,true)
 assert.equal(cell(),-1,'riding never uses the thrust atlas')
})
// 2026-12-09 P6：御剑站立/移动：浮动＋呼吸＋以脚为轴±0.8°衣摆摆动，按模拟时间，暂停冻结。
test('riding idle floats and sways on the simulation clock; pause freezes it',()=>{
 const {art,parent,s}=fixture()
 s.loadout={passive:{sj_flight:1}}
 const at=t=>{s.time=t;art.draw(parent,s,0,0,true);return {y:art.root.position.y,angle:art.root.angle,sy:art.root.scale.y}}
 const a=at(20),b=at(20+1.7/4),c=at(20+1.7/4)
 assert.strictEqual(art.body.spriteFrame,art.frames[1],'planted-feet frame')
 assert.ok(Math.abs(b.angle-a.angle)>.5&&Math.abs(b.angle)<=.8+1e-9,'robe sway within 0.8°')
 assert.ok(a.y!==b.y,'float bob');assert.deepEqual(c,b,'paused clock freezes bob and sway')
 at(21);assert.ok(art.root.angle!==0)
 s.loadout={};s.time=22;art.draw(parent,s,0,0,false);assert.equal(art.root.angle,0,'on foot no sway')
})
test('an iai-draw clip without charge/dash segments falls back to the ground slash',()=>{
 const {art,parent,s,requests}=fixture()
 answer(requests,'tower-character/iai-draw',{...extraAtlas('iaiDraw',19,{fps:24,loop:false,hitFrame:8}),height:1152})
 live(s,'sj_moon',1);s.time=10+.15;art.draw(parent,s,0,0,false)
 assert.ok(art.frames.includes(art.body.spriteFrame))
})
test('逐月斩 holds triple cut 0 near its hit through the 0.5 s charge; cuts land at 41/51/60',()=>{
 const {art,parent,s,requests}=fixture(),atlas=tripleAtlas()
 atlas.clips.tripleSlash.cuts=[{start:0,end:3,hit:3},{start:4,end:6,hit:5},{start:7,end:9,hit:8}]
 answer(requests,'tower-character/triple-slash',atlas)
 const t=live(s,'sj_moon_triple',3)
 assert.deepEqual(t.releases.map(r=>Math.round(r*60)),[41,51,60])
 const qi=spyQi(art)
 s.time=10+.4;art.draw(parent,s,0,0,false)
 assert.equal(art.tripleFrames.indexOf(art.body.spriteFrame),1,'cut 0 holds hit-2 during the charge')
 assert.ok(qi.n>0,'聚气 on the combo blade')
 s.time=10+41/60;art.draw(parent,s,0,0,false)
 assert.equal(art.tripleFrames.indexOf(art.body.spriteFrame),3,'cut 1 hit frame')
 s.time=10+51/60;art.draw(parent,s,0,0,false)
 assert.equal(art.tripleFrames.indexOf(art.body.spriteFrame),5,'cut 2 hit frame')
 assert.equal(qi.n,0,'later cuts carry no charge qi')
 s.time=10+60/60;art.draw(parent,s,0,0,false)
 assert.equal(art.tripleFrames.indexOf(art.body.spriteFrame),8,'cut 3 hit frame')
})
test('command skills point the sword finger on foot through windup, hold and recovery',()=>{
 const {art,parent,s,seal,requests}=fixture()
 answer(requests,'tower-character/seal-actions',seal)
 const atlas=extraAtlas('commandHold',9,{fps:12,loop:true})
 atlas.clips={commandWindup:{frames:[0,1,2],fps:12,loop:false},commandHold:{frames:[3,4,5],fps:12,loop:true},commandRecovery:{frames:[6,7,8],fps:12,loop:false}}
 answer(requests,'tower-character/sword-finger',atlas)
 const cmd=art.extra.command
 for(const skill of ['sj_yujian','sj_jinghong','evo_wanjian']){
  art.attack=null
  art.observeCast({skill,startedAt:20,releaseAt:20.3,endsAt:20.6,dirX:-1,dirY:0})
  s.time=20.01;art.draw(parent,s,0,0,false);assert.strictEqual(art.body.spriteFrame,cmd.frames[0],skill+' windup')
  assert.ok(art.root.scale.x<0,'left facing mirrors')
  s.time=20.3;art.draw(parent,s,0,0,false);assert.ok([3,4,5].map(i=>cmd.frames[i]).includes(art.body.spriteFrame),skill+' hold at release')
  s.time=20.59;art.draw(parent,s,0,0,false);assert.strictEqual(art.body.spriteFrame,cmd.frames[8],skill+' recovery')
 }
 s.loadout={passive:{sj_flight:1}};art.observeCast({skill:'sj_yujian',startedAt:30,releaseAt:30.3,endsAt:30.6,dirX:1,dirY:0})
 s.time=30.3;art.draw(parent,s,0,0,true);assert.ok(art.sealFrames.includes(art.body.spriteFrame),'riding keeps the seal')
})
