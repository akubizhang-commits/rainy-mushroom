'use strict';
// 2026-12 用户确认：玄月斩先短暂蓄力（0.2秒）→突进最多90（试玩后改：碰到路线上第一只怪即停在它面前，被碰到的怪受30%，含Boss）→到位斩击（70%）；
// 逐月斩蓄力0.5秒后原地三连斩；剑破虚空移除突进，原地蓄力0.5秒后穿刺。三招整招锁摇杆；受击不打断，死亡取消。
// 蓄力沿用出刀前的起手帧并在剑身聚起墨风剑气。玄月斩试玩后改拔刀斩（用户选P2，iai-draw 图集，剑由游戏按标准长度画）：
// 压身收剑蓄力（定第4帧）→突进中剑后拉、抬到肩后（第5–7帧）→出刀帧第8帧（源帧43），收势第9帧起（源帧44）；月弧左右镜像。
// 剑破虚空裂隙完全张开（出刀后 .78 秒）补一拍表现回响（打击感精修），随新的0.5秒蓄力整体后移。
// Real Cocos web build in the training arena at 1280×720 and 844×390, both facings.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createServer}=require('node:http');
const {chromium}=require('/Users/zhangnu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const ROOT=path.resolve(__dirname,'..'),OUT=path.join(ROOT,'docs/xianxia/reports/skill-motion-charge-dash');
const VIEWPORTS=[{width:1280,height:720},{width:844,height:390}];
const near=(a,b,tol,label)=>assert.ok(Math.abs(a-b)<=tol,`${label}: ${a} vs ${b}`);

function install(){
 const h=window.__towerTest.host;
 const T=window.__charge={
  // bodies: [{id,dx,dy,role,radius}], dx measured along the facing.
  arena({active,passive={},face=1,bodies=[{id:'target',dx:150,dy:0}]}){
   h.enterTraining();
   const s=h.run.state,p=s.player,template=s.pending[0]||s.enemies[0];
   s.loadout.growthVersion=1;s.loadout.active=active;s.loadout.passive=passive;
   s.loadout.evolutions=[];s.loadout.evolutionLevels={};
   s.cooldowns=Object.fromEntries(Object.keys(active).map(id=>[id,100]));
   s.enemies=bodies.map(b=>{
    const e=h.run._enemy({...template,id:'charge-'+b.id,x:p.x+face*b.dx,y:p.y+b.dy});
    e.hp=e.maxHp=1e8;e.moveSpeed=0;e.ai.readyAt=e.ai.graceUntil=e.ai.entryUntil=1e8;
    if(b.role)e.role=b.role;if(b.radius)e.radius=b.radius;return e;
   });
   s.pending=[];s.reserved=[];s.wavePlanned=1;s.waveKilled=0;s.actions.readyAt=1e9;
   T.hold=false;p.hp=p.maxHp;p.faceX=face;p.faceY=0;h.run.setInput(0,0);h.run._playtestAssist=false;
   h.characterArt.reset();h.draw();
   T.hits=[];const run=h.run,proto=Object.getPrototypeOf(run);
   run._damageEnemy=function(hit,...rest){
    if(['sj_moon','sj_moon_triple','sj_line'].includes(hit.source))
     T.hits.push({target:hit.target.replace('charge-',''),source:hit.source,damage:hit.damage,t:this.state.time,segment:hit.revealAt===undefined?'dash':'slash'});
    return proto._damageEnemy.call(this,hit,...rest);
   };
   return {s,p};
  },
  done(){T.hold=false;delete h.run._damageEnemy;delete h.run._enemyActions;h.run.setInput(0,0)},
  tick(){
   const s=h.run.state,a=h.characterArt,before=a.sample(s);
   h.run.advance(1/60,event=>a.observeCast(event));
   a.observe(before,s);h.draw();
   // Largest displacement on ticks that are still inside the cast action (the endsAt tick is unlocked).
   if(T.action&&s.actions.current===T.action&&T.p0)
    T.moved={x:Math.max(T.moved.x,Math.abs(s.player.x-T.p0.x)),y:Math.max(T.moved.y,Math.abs(s.player.y-T.p0.y))};
  },
  cast(id){const s=h.run.state;s.cooldowns[id]=0;T.action=null;T.tick();s.cooldowns[id]=100;T.action=s.actions.current;
   T.p0={x:s.player.x,y:s.player.y};T.moved={x:0,y:0};return T.action},
  // Pausing may clear input; re-hold the joystick whenever the run resumes.
  go(){h.run.resume?.();if(T.hold)h.run.setInput(0,1)},
  until(t){T.go();const s=h.run.state,a=T.action;while(s.actions.current===a&&s.time-a.startedAt<t-1e-9)T.tick();h.run.pause();h.draw();return T.state()},
  // lastIn: the final tick still inside the action (the endsAt tick itself is already unlocked).
  finish(){T.go();const s=h.run.state,a=T.action;let lastIn=T.state();while(s.actions.current===a){T.tick();if(s.actions.current===a)lastIn=T.state()}h.run.pause();h.draw();return {...T.state(),lastIn}},
  hitNext(){const run=h.run,proto=Object.getPrototypeOf(run);let once=true;
   run._enemyActions=function(incoming,old){proto._enemyActions.call(this,incoming,old);if(once){once=false;incoming.push({id:'charge-review-hit',damage:5,damageType:'physical'})}}},
  state(){
   const s=h.run.state,a=h.characterArt,f=a.body?.spriteFrame,act=T.action,p=s.player;
   return {t:act?s.time-act.startedAt:null,time:s.time,px:p.x,py:p.y,pr:p.radius,hp:p.hp,current:s.actions.current?.skill??null,
    base:a.frames.indexOf(f),triple:a.tripleFrames.indexOf(f),lunge:a.extra?.lunge?.frames?.indexOf(f)??-1,scaleX:a.root?.scale.x,angle:a.root?.angle,active:a.root?.active,
    charge:a.attack?.charge===undefined?null:a.attack.charge-(act?.startedAt??0),
    qiPaths:a.chargeQi?.impl?.paths?.length??a.chargeQi?.impl?._paths?.length??null,
    enemies:s.enemies.map(e=>({id:e.id.replace('charge-',''),x:e.x,y:e.y})),
    effects:s.effects.filter(e=>['cross','line'].includes(e.kind)).map(e=>({kind:e.kind,source:e.source,x:e.x,y:e.y,startedAt:e.startedAt}))};
  },
  box(wide){
   const a=h.characterArt,r=document.querySelector('canvas').getBoundingClientRect();
   const w=a.root.worldPosition,k=r.width/h.width,hw=wide?360:170,top=wide?240:150,height=wide?380:200;
   const x=Math.max(r.left,r.left+r.width/2+(w.x-hw)*k),y=Math.max(r.top,r.top+r.height/2-(w.y+top)*k);
   return {x,y,width:Math.min(r.right-x,hw*2*k),height:Math.min(r.bottom-y,height*k)};
  },
 };
}

async function runViewport(browser,port,viewport,report){
 const tag=`${viewport.width}x${viewport.height}`,shots=[];
 const context=await browser.newContext({viewport});
 const page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')report.consoleErrors.push(`${tag}: ${m.text()}`)});
 page.on('requestfailed',r=>report.failedRequests.push({tag,url:r.url(),failure:r.failure()}));
 await page.goto(`http://127.0.0.1:${port}/cocos-pilot/build/web-mobile/index.html?ruleset=xianxia&tower=1&smoke=1&playtest=1`);
 await page.waitForFunction(()=>window.__towerTest?.host?.menu);
 await page.evaluate(()=>{const h=window.__towerTest.host;h.enterTraining();h.run.pause();h.draw()});
 await page.waitForFunction(()=>{const a=window.__towerTest.host.characterArt;return a?.frames?.length>0&&a.tripleFrames?.length>0});
 await page.evaluate(install);
 await page.waitForTimeout(600);
 const ev=(fn,arg)=>page.evaluate(fn,arg);
 const shoot=async(name,wide=false,crop=true)=>{
  const file=`${tag}-${name}.jpg`;
  const clip=crop?await ev(w=>window.__charge.box(w),wide):undefined;
  await page.screenshot({path:path.join(OUT,file),type:'jpeg',quality:84,...(clip?{clip}:{})});
  shots.push(file);return file;
 };
 const frozen=async(label)=>{
  const before=await ev(()=>window.__charge.state());
  await page.waitForTimeout(200);
  const after=await ev(()=>{window.__towerTest.host.draw();return window.__charge.state()});
  assert.deepEqual(after,before,label+': pause freezes time, position and frame');
  return before;
 };
 const slashOrd=i=>BASE.clips.slash.frames.indexOf(i),HIT=BASE.clips.slash.hitFrame,POSE=HIT-2;
 const result={viewport:tag,moon:{},triple:{},line:{},screenshots:shots};
 for(const face of [1,-1]){
  const side=face>0?'right':'left';
  // 玄月斩: charge → dash stops at the first (aimed, nearest) monster → slash hits it and the boss behind; hit mid-dash; pause both phases.
  await ev(face=>{const T=window.__charge;
   T.arena({active:{sj_moon:1},face,bodies:[{id:'first',dx:80,dy:0,radius:10},{id:'boss',dx:150,dy:0,role:'boss'}]});
   T.cast('sj_moon');window.__charge.hold=true;window.__towerTest.host.run.setInput(0,1);},face);
  const x0=await ev(()=>window.__charge.state());
  const charge=await ev(()=>window.__charge.until(.15));
  assert.equal(charge.current,'sj_moon');
  near(charge.px,x0.px,1e-9,'no travel during the charge');near(charge.py,x0.py,1e-9,'joystick locked');
  assert.equal(charge.lunge,4,'拔刀 charge: holds the coiled frame mid-charge '+JSON.stringify(charge));
  near(charge.charge,.2,1e-9,'charge window');
  assert.equal(Math.sign(charge.scaleX),face);
  await frozen('玄月斩 mid-charge');
  await shoot(`sj_moon-${side}-1-mid-charge`);
  const dash=await ev(()=>{const T=window.__charge;window.__towerTest.host.run.resume?.();T.until(.2+1/60);T.hitNext();window.__towerTest.host.run.resume?.();return T.until(.25)});
  assert.ok(Math.abs(dash.px-x0.px)>20&&Math.abs(dash.px-x0.px)<90,'mid-dash '+(dash.px-x0.px));
  assert.ok(dash.hp<x0.hp,'a hit during the dash lands');
  assert.equal(dash.current,'sj_moon','and does not cancel the action');
  near(dash.py,x0.py,1e-9,'joystick locked during the dash');
  await frozen('玄月斩 mid-dash');
  assert.ok([5,6,7].includes(dash.lunge),'draw-back during the dash '+dash.lunge);
  await shoot(`sj_moon-${side}-2-mid-dash`,true);
  const slash=await ev(()=>{window.__towerTest.host.run.resume?.();return window.__charge.until(18/60)});
  near(slash.t,18/60,1e-9,'slash tick');
  assert.equal(slash.lunge,8,'draw-cut frame (src 43) on the slash tick '+JSON.stringify(slash));
  const sweep=slash.effects.filter(e=>e.kind==='cross'&&e.source==='sj_moon');
  assert.equal(sweep.length,1,'moon sweep released on the hit frame');
  near(sweep[0].startedAt,slash.time,1e-9,'sweep starts on the slash tick');near(sweep[0].x,slash.px,1e-9,'sweep at the arrival point');
  await shoot(`sj_moon-${side}-3-slash-hit`,true);
  const rec=await ev(()=>{window.__towerTest.host.run.resume?.();return window.__charge.until(20/60)});
  assert.equal(rec.lunge,9,'recovery starts on src 44 '+rec.lunge);
  await shoot(`sj_moon-${side}-4-recovery`,true);
  const end=await ev(()=>window.__charge.finish());
  const hits=await ev(()=>window.__charge.hits);
  const dx=(end.px-x0.px)*face;
  const stop=80-end.pr-10;
  near(dx,stop,1,'dash stops at the first monster\'s edge');
  near(end.lastIn.py,x0.py,1e-9,'locked all action');
  assert.equal(await ev(()=>window.__charge.moved.y),0,'玄月斩: no joystick movement on any tick of the action');
  for(const e of end.enemies){const b=x0.enemies.find(o=>o.id===e.id);near(e.x,b.x,1e-9,e.id+' not pushed');near(e.y,b.y,1e-9,e.id+' not pushed')}
  const of=(id,seg)=>hits.filter(h=>h.target===id&&h.segment===seg);
  assert.equal(of('first','dash').length,1,'the first monster takes the dash segment '+JSON.stringify(hits));
  assert.equal(of('first','slash').length,1,'and the slash: full 30%+70%');
  assert.equal(of('boss','dash').length,0,'no dash damage past the stop point');
  assert.equal(of('boss','slash').length,1,'the boss behind takes the slash');
  const started=end.time-end.t;
  for(const h of hits.filter(h=>h.segment==='dash'))assert.ok(h.t-started>.2&&h.t-started<=18/60+1e-9,'dash hits inside the dash window');
  near(of('first','dash')[0].damage*.7,of('first','slash')[0].damage*.3,1e-6,'30/70 split');
  const resumed=await ev(()=>{const T=window.__charge,h=window.__towerTest.host,s=h.run.state,y=s.player.y;T.go();T.tick();T.tick();T.done();h.run.pause();h.draw();return s.player.y-y});
  assert.ok(Math.abs(resumed)>0,'joystick works after the action');
  result.moon[side]={x0:x0.px,charge,dash,slash,recovery:rec,end,dx,hits};
  // Blade-length check: same cast with nothing nearby (no hurt tint, no occlusion), key P2 frames,
  // then the triple-slash horizontal cut with the same weapon for comparison.
  await ev(face=>{const T=window.__charge;T.arena({active:{sj_moon:1},face,bodies:[{id:'target',dx:200,dy:60}]});T.cast('sj_moon')},face);
  for(const [tick,label] of [[9,'charge-src34'],[16,'dash-src37'],[18,'hit-src43'],[20,'src44']]){
   const st=await ev(t=>{window.__towerTest.host.run.resume?.();return window.__charge.until(t)},tick/60);
   assert.ok(st.lunge>=0,'iai frame '+tick);
   await shoot(`sj_moon-${side}-blade-${label}`);
  }
  await ev(()=>{window.__charge.finish();window.__charge.done()});
  await ev(face=>{const T=window.__charge;T.arena({active:{sj_moon_triple:1},face,bodies:[{id:'target',dx:200,dy:60}]});T.cast('sj_moon_triple')},face);
  await ev(()=>{window.__towerTest.host.run.resume?.();return window.__charge.until(51/60)});
  await shoot(`sj_moon_triple-${side}-blade-cut2`);
  await ev(()=>{window.__charge.finish();window.__charge.done()});
  // 逐月斩: 0.5 s charge then the 41/51/60 combo, in place; a hit and a pause during the charge.
  await ev(face=>{const T=window.__charge;T.arena({active:{sj_moon_triple:1},face,bodies:[{id:'target',dx:200,dy:0}]});
   T.cast('sj_moon_triple');window.__charge.hold=true;window.__towerTest.host.run.setInput(0,1);},face);
  const t0=await ev(()=>{const T=window.__charge,b=T.until(.25);T.hitNext();window.__towerTest.host.run.resume?.();return {...T.until(.4),hpBefore:b.hp}});
  assert.equal(t0.current,'sj_moon_triple','a hit during the charge does not cancel');
  assert.ok(t0.hp<t0.hpBefore,'hit during the charge landed');
  delete t0.hpBefore;
  assert.equal(t0.triple,TRIPLE.clips.tripleSlash.frames[TRIPLE.clips.tripleSlash.cuts[0].hit-2],'cut 0 holds its cocked frame mid-charge '+JSON.stringify(t0));
  await frozen('逐月斩 mid-charge');
  await shoot(`sj_moon_triple-${side}-1-mid-charge`);
  const cuts=[];
  for(const [k,tick] of [41,51,60].entries()){
   const c=await ev(t=>{window.__towerTest.host.run.resume?.();return window.__charge.until(t)},tick/60);
   assert.equal(c.triple,TRIPLE.clips.tripleSlash.frames[TRIPLE.clips.tripleSlash.cuts[k].hit],`cut ${k+1} hit frame at tick ${tick}`);
   cuts.push(c);
   if(k===0)await shoot(`sj_moon_triple-${side}-2-cut1-hit`,true);
  }
  const tend=await ev(()=>window.__charge.finish());
  const thits=await ev(()=>{const T=window.__charge;const h=T.hits;T.done();return h});
  assert.deepEqual(await ev(()=>window.__charge.moved),{x:0,y:0},'逐月斩 in place and locked');
  assert.ok(thits[0].t-(tend.time-tend.t)>=41/60-1e-9,'no 逐月斩 damage before the first cut');
  result.triple[side]={charge:t0,cuts,end:tend,firstHitAt:thits[0].t-(tend.time-tend.t)};
  // 剑破虚空: 0.5 s in-place charge, thrust at 51 ticks with the rift, no displacement.
  await ev(face=>{const T=window.__charge;T.arena({active:{sj_line:1},face,bodies:[{id:'near',dx:60,dy:0},{id:'target',dx:300,dy:0}]});
   T.cast('sj_line');window.__charge.hold=true;window.__towerTest.host.run.setInput(0,1);},face);
  const l0=await ev(()=>{const T=window.__charge,b=T.until(.15);T.hitNext();window.__towerTest.host.run.resume?.();return {...T.until(.25),hpBefore:b.hp}});
  assert.equal(l0.current,'sj_line');
  assert.ok(l0.hp<l0.hpBefore,'剑破虚空: hit during the charge landed');delete l0.hpBefore;
  assert.equal(slashOrd(l0.base),POSE,'剑破虚空 holds the cocked frame mid-charge '+JSON.stringify(l0));
  near(l0.angle,3*face,1e-9,'3° thrust lean');
  await frozen('剑破虚空 mid-charge');
  await shoot(`sj_line-${side}-1-mid-charge`);
  const lr=await ev(()=>{window.__towerTest.host.run.resume?.();return window.__charge.until(51/60)});
  assert.equal(slashOrd(lr.base),HIT,'剑破虚空 hit frame at 51 ticks');
  assert.ok(lr.effects.some(e=>e.kind==='line'&&Math.abs(e.startedAt-lr.time)<1e-9),'rift released on the hit tick');
  await shoot(`sj_line-${side}-2-thrust`,true);
  const lopen=await ev(()=>{window.__towerTest.host.run.resume?.();return window.__charge.until(51/60+.47)});
  await shoot(`sj_line-${side}-3-rift`,true);
  // Rift fully open = first thrust + .78 s: the presentation-only echo (flash, push-out, hit-stop, 嗡～) lands there.
  // The action ends at 56 ticks; keep ticking the live run past it (the rift outlives the cast).
  const echo=await ev(()=>{const h=window.__towerTest.host,T=window.__charge,s=h.run.state,t0=T.action.startedAt;T.go();
   const to=t=>{while(s.time-t0<t-1e-9)T.tick()};
   to(51/60+.78-1/60);const pre=h.lineArt.riftEchoes(s.time,s.enemies).length;
   to(51/60+.78);const n=h.lineArt.riftEchoes(s.time,s.enemies);h.run.pause();h.draw();
   return {pre,at:s.time-t0,count:n.length,sources:[...new Set(n.map(e=>e.source))]}});
  assert.equal(echo.pre,0,'no rift echo before the rift is fully open');
  assert.ok(echo.count>0&&echo.sources.join()==='sj_line_rift','rift echo at first thrust + .78 s '+JSON.stringify(echo));
  near(echo.at,51/60+.78,1/60+1e-9,'rift-open beat at 1.63 s');
  await shoot(`sj_line-${side}-4-rift-open-beat`,false,false);
  const lend=await ev(()=>window.__charge.finish());
  const lhits=await ev(()=>{const T=window.__charge;const h=T.hits;T.done();return h});
  assert.deepEqual(await ev(()=>window.__charge.moved),{x:0,y:0},'剑破虚空 never moves and stays locked');
  assert.ok(lhits.length>=2,'line hits both');
  result.line[side]={charge:l0,release:lr,open:lopen,echo,end:lend,firstHitAt:lhits[0].t-(lend.time-lend.t)};
  near(result.line[side].firstHitAt,51/60,1e-9,'first 剑破虚空 hit at 51 ticks');
 }
 // Root before 玄月斩: no dash, no dash damage, slash still 70%.
 result.moon.rooted=await ev(()=>{const T=window.__charge,h=window.__towerTest.host;
  const {s,p}=T.arena({active:{sj_moon:1},bodies:[{id:'boss',dx:50,dy:0,role:'boss',radius:10},{id:'far',dx:200,dy:0}]});
  s.monsterControl.rootUntil=s.time+2;const x=p.x;T.cast('sj_moon');T.finish();const hits=T.hits;T.done();return {moved:p.x-x,hits}});
 assert.equal(result.moon.rooted.moved,0,'rooted: no dash');
 assert.equal(result.moon.rooted.hits.filter(h=>h.segment==='dash').length,0,'rooted: no dash damage');
 assert.ok(result.moon.rooted.hits.some(h=>h.target==='far'&&h.segment==='slash'),'rooted: slash still fires');
 // Death mid-dash and during the 逐月斩 charge.
 for(const [skill,at] of [['sj_moon',.25],['sj_moon_triple',.3],['sj_line',.3]]){
  const d=await ev(({skill,at})=>{const T=window.__charge,h=window.__towerTest.host;
   const {s,p}=T.arena({active:{[skill]:1},bodies:[{id:'target',dx:200,dy:0}]});T.cast(skill);T.until(at);
   h.run.resume?.();p.hp=0;T.tick();const out={phase:s.phase,current:s.actions.current?.skill??null,active:h.characterArt.root?.active,defeat:h.characterArt.defeatProgress};T.done();h.run.pause();return out},{skill,at});
  assert.equal(d.current,null,skill+': death cancels the action '+JSON.stringify(d));
  assert.ok(d.active===false||d.defeat!==null,skill+': character hidden or falling');
  result[skill==='sj_moon'?'moon':skill==='sj_line'?'line':'triple'].death=d;
 }
 await shoot('death-during-charge',false,false);
 // Riding 玄月斩: dashes with the flight-slash fallback.
 result.moon.riding=await ev(()=>{const T=window.__charge,h=window.__towerTest.host;
  const {s,p}=T.arena({active:{sj_moon:1},passive:{sj_flight:1},bodies:[{id:'far',dx:200,dy:0}]});const x=p.x;T.cast('sj_moon');
  const mid=T.until(.15);h.run.resume?.();const end=T.finish();T.done();return {moved:p.x-x,mid,end}});
 assert.ok(Math.abs(result.moon.riding.moved-90)<1e-6,'riding dashes 90 '+result.moon.riding.moved);
 assert.ok(result.moon.riding.mid.base>=0,'riding uses base frames');
 await page.evaluate(()=>window.__towerTest.host.enterTraining());
 assert.deepEqual(errors,[],'no page errors');
 result.pageErrors=errors;
 await context.close();
 return result;
}

let BASE,TRIPLE,TIMING;
async function main(){
 fs.mkdirSync(OUT,{recursive:true});
 for(const f of fs.readdirSync(OUT))if(/\.jpg$/.test(f))fs.unlinkSync(path.join(OUT,f));
 const timing=await import(path.join(ROOT,'js/xianxia/TowerSkillTiming.js'));
 TIMING={sj_moon:timing.castActionTiming('sj_moon',1,0),sj_moon_triple:timing.castActionTiming('sj_moon_triple',3,0),sj_line:timing.castActionTiming('sj_line',1,0)};
 BASE=JSON.parse(fs.readFileSync(path.join(ROOT,'cocos-pilot/assets/resources/tower-character/ground-actions.json'),'utf8'));
 TRIPLE=JSON.parse(fs.readFileSync(path.join(ROOT,'cocos-pilot/assets/resources/tower-character/triple-slash.json'),'utf8'));
 const server=createServer((req,res)=>{
  const p=path.resolve(ROOT,'.'+decodeURIComponent(new URL(req.url,'http://local').pathname));
  if(!p.startsWith(ROOT+path.sep)){res.writeHead(403).end();return}
  fs.readFile(p,(e,b)=>{if(e){res.writeHead(404).end();return}
   res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.json':'application/json','.png':'image/png','.css':'text/css','.wav':'audio/wav','.mp3':'audio/mpeg'})[path.extname(p)]||'application/octet-stream');res.end(b)});
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;const report={status:'RUNNING',pass:false,consoleErrors:[],failedRequests:[],viewports:[],timing:TIMING};
 try{
  browser=await chromium.launch({headless:true,executablePath:'/Users/zhangnu/Library/Caches/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-mac-arm64/chrome-headless-shell'});
  for(const viewport of VIEWPORTS)report.viewports.push(await runViewport(browser,server.address().port,viewport,report));
  assert.deepEqual(report.consoleErrors,[],'no console errors');
  assert.deepEqual(report.failedRequests,[],'no failed requests');
  report.status='PASS';report.pass=true;
  report.note='Real Cocos web build, training arena; live run at 60 Hz with the joystick held up. Pauses hold 200 ms and compare time, position and frame.';
 }catch(e){report.status='FAIL';report.error=e.stack;process.exitCode=1}
 finally{
  if(browser)await browser.close();await new Promise(r=>server.close(r));
  fs.writeFileSync(path.join(OUT,'report.json'),JSON.stringify(report,null,2)+'\n');
  console.log(report.status,report.error||report.viewports.map(v=>`${v.viewport}: ${v.screenshots.length} shots`).join('; '));
 }
}
main();
