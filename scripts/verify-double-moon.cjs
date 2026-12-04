'use strict';
// 2026-12-05 用户确认：双月斩原地快速连挥两剑（三连斩第一刀斜斩、第二刀横斩），不冲刺、不位移、不推怪；
// 每道交叉剑气在对应那剑的出刀帧发出、方向一致；整招锁摇杆；伤害与冷却不变（两剑各一半）。
// Real Cocos web build in the training arena at 1280×720 and 844×390, both facings.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createServer}=require('node:http');
const {chromium}=require('/Users/zhangnu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const ROOT=path.resolve(__dirname,'..'),OUT=path.join(ROOT,'docs/xianxia/reports/double-moon-two-swings');
const VIEWPORTS=[{width:1280,height:720},{width:844,height:390}];
const near=(a,b,tol,label)=>assert.ok(Math.abs(a-b)<=tol,`${label}: ${a} vs ${b}`);

function install(){
 const h=window.__towerTest.host;
 const T=window.__double={
  arena({active,passive={},gap=60}){
   h.enterTraining();
   const s=h.run.state,p=s.player,template=s.pending[0]||s.enemies[0];
   s.loadout.growthVersion=1;s.loadout.active=active;s.loadout.passive=passive;
   s.loadout.evolutions=[];s.loadout.evolutionLevels={};
   s.cooldowns=Object.fromEntries(Object.keys(active).map(id=>[id,100]));
   const e=h.run._enemy({...template,id:'double-review-target',x:p.x,y:p.y});
   e.hp=e.maxHp=1e8;e.moveSpeed=0;e.ai.readyAt=e.ai.graceUntil=e.ai.entryUntil=1e8;
   s.enemies=[e];s.pending=[];s.reserved=[];s.wavePlanned=1;s.waveKilled=0;
   e.x=p.x+p.radius+e.radius+gap;e.y=p.y;
   return {s,p,e};
  },
  tick(){
   const s=h.run.state,a=h.characterArt,before=a.sample(s);
   h.run.advance(1/60,event=>a.observeCast(event));
   a.observe(before,s);h.draw();
  },
  cast(id){
   const s=h.run.state;s.cooldowns[id]=0;T.tick();s.cooldowns[id]=100;
   return s.actions.current;
  },
  frame(){
   const a=h.characterArt,f=a.body?.spriteFrame;
   return {triple:a.tripleFrames.indexOf(f),base:a.frames.indexOf(f),scaleX:a.root?.scale.x,angle:a.root?.angle,active:a.root?.active};
  },
  // 双月斩 actors drawn this frame, with the painting each visible blade uses (0 rear diagonal, 1 front horizontal).
  cross(){
   const s=h.run.state,art=h.crossBurstArt,out=[];
   for(const [id,a] of art.actors){
    const e=s.effects.find(x=>x.id===id);if(!e)continue;
    const arcs=a.arcs.map((arc,i)=>({i,active:arc.node.active,frame:art.frames.indexOf(arc.sprite.spriteFrame),alpha:arc.sprite.color.a}));
    out.push({id,pulse:e.pulseIndex,startedAt:e.startedAt,x:e.x,y:e.y,dirX:e.dirX,angle:a.node.angle,scaleY:a.node.scale.y,
     visible:arcs.filter(x=>x.active).map(x=>({i:x.i,frame:x.frame,alpha:x.alpha}))});
   }
   return out;
  },
  // CSS-pixel box around the character; wide=true also covers the 270-radius qi.
  box(wide){
   const a=h.characterArt,r=document.querySelector('canvas').getBoundingClientRect();
   const w=a.root.worldPosition,k=r.width/h.width,hw=wide?360:160,top=wide?220:150,height=wide?360:200;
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
 await page.waitForFunction(n=>{const h=window.__towerTest.host,a=h.characterArt;return a?.tripleFrames?.length===n&&h.crossBurstArt?.ready},TRIPLE.frames.length);
 await page.evaluate(install);
 await page.evaluate(()=>{window.__double.arena({active:{sj_cross:10}});window.__towerTest.host.run.pause();window.__towerTest.host.draw()});
 await page.waitForTimeout(800);
 const shoot=async(name,crop=true,wide=false)=>{
  const file=`${tag}-${name}.jpg`;
  const clip=crop?await page.evaluate(w=>window.__double.box(w),wide):undefined;
  await page.screenshot({path:path.join(OUT,file),type:'jpeg',quality:82,...(clip?{clip}:{})});
  shots.push(file);return file;
 };
 const result={viewport:tag,controlled:[],release:[],live:{},screenshots:shots};
 const cuts=TRIPLE.clips.tripleSlash.cuts;

 // Controlled: saved action clock, paused, redrawn. Windup/hit/recovery per cut, both facings, plus riding hit.
 const controlled=[];
 for(const face of [1,-1])for(const cut of [0,1])for(const phase of ['windup','hit','recovery'])controlled.push({face,flying:false,cut,phase});
 for(const cut of [0,1])controlled.push({face:1,flying:true,cut,phase:'hit'});
 for(const c of controlled){
  const data=await page.evaluate(c=>{
   const h=window.__towerTest.host,T=window.__double;
   const {s}=T.arena({active:{sj_cross:10},passive:c.flying?{sj_flight:1}:{}});
   h.run.pause();s.player.hp=100;s.player.faceX=c.face;
   const t=c.timing,start=10,rel=t.releases.map(r=>start+r),end=start+t.duration;
   const k=c.cut,cutStart=k?(rel[k-1]+rel[k])/2:start,cutEnd=k<rel.length-1?(rel[k]+rel[k+1])/2:end;
   s.actions={current:{skill:'sj_cross',parent:'sj_cross',hits:2,startedAt:start,releaseAt:rel[0],endsAt:end,dirX:c.face,dirY:0,speed:0},basic:null};
   s.time=c.phase==='windup'?Math.floor(((cutStart+rel[k])/2)*60)/60:c.phase==='hit'?rel[k]:Math.floor(((rel[k]+cutEnd)/2)*60)/60;
   h.draw();
   return {...c,timing:undefined,time:s.time,...T.frame()};
  },{...c,timing:TIMING});
  if(c.flying){assert.equal(data.triple,-1,'riding uses flightSlash');assert.ok(BASE.clips.flightSlash.frames.includes(data.base),JSON.stringify(data))}
  else{
   const cut=cuts[c.cut];
   if(c.phase==='hit')assert.equal(data.triple,cut.hit,'hit frame at release '+JSON.stringify(data));
   if(c.phase==='windup')assert.ok(data.triple>=cut.start&&data.triple<cut.hit,JSON.stringify(data));
   if(c.phase==='recovery')assert.ok(data.triple>cut.hit&&data.triple<=cut.end,JSON.stringify(data));
   assert.ok(Math.sign(data.scaleX)===c.face,'facing mirrors');
   assert.equal(data.angle,0);
  }
  data.screenshot=await shoot(`sj_cross-${c.flying?'flight':'ground'}-${c.face>0?'right':'left'}-cut${c.cut+1}-${c.phase}`);
  result.controlled.push(data);
 }

 // Release ticks, live: each swing's hit frame and exactly one new crossing qi with that swing's painting.
 for(const face of [1,-1])for(let k=0;k<2;k++){
  const data=await page.evaluate(({face,k,releases})=>{
   const h=window.__towerTest.host,T=window.__double;
   const {s,p,e}=T.arena({active:{sj_cross:10},gap:80});
   if(face<0)e.x=p.x-(e.x-p.x);
   const action=T.cast('sj_cross'),at=action.startedAt+releases[k];
   while(s.actions.current===action&&s.time<at-1e-9)T.tick();
   h.run.pause();h.draw();
   return {face,cut:k,time:s.time,release:at,px:p.x,py:p.y,...T.frame(),cross:T.cross()};
  },{face,k,releases:TIMING.releases});
  near(data.time,data.release,1e-9,'paused on the release tick');
  assert.equal(data.triple,cuts[k].hit,`cut ${k+1} hit frame on release `+JSON.stringify(data));
  assert.equal(Math.sign(data.scaleX),face);
  const own=data.cross.filter(q=>Math.abs(q.startedAt-data.release)<1e-9);
  assert.equal(own.length,1,'exactly one qi released on this tick '+JSON.stringify(data.cross));
  const q=own[0];
  assert.equal(q.pulse,k+1,'qi follows the swing');
  assert.deepEqual(q.visible.map(v=>[v.i,v.frame]),[[k,k]],'swing 1 rear diagonal, swing 2 front horizontal');
  assert.ok(q.visible[0].alpha>0,'qi visible on the release frame');
  assert.equal(q.angle,face>0?0:180);assert.equal(q.scaleY,face);
  near(q.x,data.px,1e-9,'qi at the player');near(q.y,data.py,1e-9,'qi at the player');
  assert.equal(data.cross.length,k+1,'swing 1 qi still showing when swing 2 crosses it');
  data.screenshot=await shoot(`release-sj_cross-${face>0?'right':'left'}-cut${k+1}`,true,true);
  result.release.push(data);
 }

 // Live 1: joystick held, both facings: no movement, no push, two half hits on the release ticks, movement resumes.
 for(const face of [1,-1]){
  const live=await page.evaluate(face=>{
   const h=window.__towerTest.host,T=window.__double;
   const {s,p,e}=T.arena({active:{sj_cross:10},gap:40}),run=h.run;
   if(face<0)e.x=p.x-(e.x-p.x);
   const hits=[],proto=Object.getPrototypeOf(run);
   run._damageEnemy=function(hit,...rest){if(hit.source==='sj_cross')hits.push({damage:hit.damage,t:this.state.time});return proto._damageEnemy.call(this,hit,...rest)};
   const action=T.cast('sj_cross'),x0=p.x,y0=p.y,ex=e.x,ey=e.y;h.run.setInput(0,1);
   let maxMove=0,maxPush=0,ticks=0,tripleTicks=0;
   for(T.tick();s.actions.current===action;T.tick()){
    ticks++;if(T.frame().triple>=0)tripleTicks++;
    maxMove=Math.max(maxMove,Math.hypot(p.x-x0,p.y-y0));maxPush=Math.max(maxPush,Math.hypot(e.x-ex,e.y-ey));
   }
   delete run._damageEnemy;
   const ended=s.time;T.tick();T.tick();
   h.run.setInput(0,0);h.run.pause();h.draw();
   return {maxMove,maxPush,duration:action.endsAt-action.startedAt,hits:hits.map(x=>({damage:x.damage,at:x.t-action.startedAt})),
    ticks,tripleTicks,resumed:Math.hypot(p.x-x0,p.y-y0),endedAt:ended-action.startedAt};
  },face);
  assert.ok(live.maxMove<1e-9&&live.maxPush<1e-9,'in place, no push '+JSON.stringify(live));
  near(live.duration,26/60,1e-9,'26-frame action');
  assert.equal(live.hits.length,2,'two hits '+JSON.stringify(live.hits));
  near(live.hits[0].at,11/60,1e-9,'swing 1 hit');near(live.hits[1].at,21/60,1e-9,'swing 2 hit');
  near(live.hits[0].damage,live.hits[1].damage,1e-9,'equal halves');
  assert.equal(live.tripleTicks,live.ticks,'rendered from the triple atlas');
  assert.ok(live.resumed>0,'joystick works again after the action');
  result.live[`inPlace-${face>0?'right':'left'}`]=live;
  await shoot(`live-in-place-end-${face>0?'right':'left'}`);
 }

 // Live 2: pause between the swings freezes time, frame and both qi for 200 ms.
 const paused=await page.evaluate(()=>{
  const h=window.__towerTest.host,T=window.__double;
  const {s}=T.arena({active:{sj_cross:10}});
  const action=T.cast('sj_cross');
  for(let i=0;i<15&&s.actions.current===action;i++)T.tick();
  h.run.pause();h.draw();
  return {time:s.time,frame:T.frame(),cross:T.cross()};
 });
 await page.waitForTimeout(200);
 const after=await page.evaluate(()=>{const h=window.__towerTest.host;h.draw();return {time:h.run.state.time,frame:window.__double.frame(),cross:window.__double.cross()}});
 assert.deepEqual(after,paused,'pause freezes the action');
 assert.ok(paused.frame.triple>=0&&paused.cross.length===1);
 result.live.pause={before:paused,after};
 await shoot('live-paused-between-swings',true,true);
 await shoot('live-paused-between-swings-full',false);

 // Live 3: a monster hit after swing 1 does not cancel the action; swing 2 still lands.
 result.live.hit=await page.evaluate(()=>{
  const h=window.__towerTest.host,T=window.__double;
  const {s,p}=T.arena({active:{sj_cross:10}}),run=h.run;
  const action=T.cast('sj_cross');
  while(s.time-action.startedAt<.25)T.tick();
  const hp=p.hp,frameBefore=T.frame().triple,proto=Object.getPrototypeOf(run);
  run._enemyActions=function(incoming,old){proto._enemyActions.call(this,incoming,old);incoming.push({id:'double-review-hit',damage:5,damageType:'physical'})};
  T.tick();delete run._enemyActions;
  const kept=s.actions.current===action,hpLost=hp-p.hp,frames=[];
  while(s.actions.current===action){T.tick();if(s.actions.current!==action)break;frames.push(T.frame().triple)}
  const pulses=s.effects.filter(e=>e.kind==='cross'&&e.startedAt>=action.startedAt).map(e=>e.pulseIndex);
  h.run.pause();h.draw();
  return {hpLost,kept,frameBefore,frameAfter:frames[frames.length-1],pulses};
 });
 assert.ok(result.live.hit.hpLost>0,'the hit landed '+JSON.stringify(result.live.hit));
 assert.ok(result.live.hit.kept,'action continues after a hit');
 assert.ok(result.live.hit.frameAfter>result.live.hit.frameBefore,'frames keep advancing');
 assert.deepEqual(result.live.hit.pulses,[1,2],'swing 2 still released');
 await shoot('live-hit-end',true,true);

 // Live 4: death mid-action hides the character and the qi.
 result.live.death=await page.evaluate(()=>{
  const h=window.__towerTest.host,T=window.__double;
  const {s,p}=T.arena({active:{sj_cross:10}});
  T.cast('sj_cross');
  for(let i=0;i<14;i++)T.tick();
  const mid=T.frame();
  p.hp=0;h.draw();
  return {midTriple:mid.triple,active:h.characterArt.root.active,crossActors:h.crossBurstArt.actors.size};
 });
 assert.ok(result.live.death.midTriple>=0);
 assert.equal(result.live.death.active,false,'death hides the character mid-action');
 assert.equal(result.live.death.crossActors,0,'death clears the qi');
 await shoot('live-death',false);

 // Live 5: riding 双月斩 uses the per-cut flight fallback without errors.
 result.live.riding=await page.evaluate(()=>{
  const h=window.__towerTest.host,T=window.__double;
  const {s,p}=T.arena({active:{sj_cross:10},passive:{sj_flight:1}});
  const action=T.cast('sj_cross'),x0=p.x,frames=[];
  for(T.tick();s.actions.current===action;T.tick())frames.push(T.frame().base);
  h.run.pause();h.draw();
  return {moved:p.x-x0,frames,triple:T.frame().triple};
 });
 assert.equal(result.live.riding.moved,0,'riding: no step');
 assert.ok(result.live.riding.frames.every(f=>f>=0),'riding uses base frames');
 await shoot('live-riding-end',true,true);
 await page.evaluate(()=>window.__towerTest.host.enterTraining());

 assert.deepEqual(errors,[],'no page errors');
 result.pageErrors=errors;
 await context.close();
 return result;
}

let TIMING,TRIPLE,BASE;
async function main(){
 fs.mkdirSync(OUT,{recursive:true});
 for(const f of fs.readdirSync(OUT))if(/\.jpg$/.test(f))fs.unlinkSync(path.join(OUT,f));
 const timing=await import(path.join(ROOT,'js/xianxia/TowerSkillTiming.js'));
 TIMING=timing.castActionTiming('sj_cross',2,0);
 TRIPLE=JSON.parse(fs.readFileSync(path.join(ROOT,'cocos-pilot/assets/resources/tower-character/triple-slash.json'),'utf8'));
 BASE=JSON.parse(fs.readFileSync(path.join(ROOT,'cocos-pilot/assets/resources/tower-character/ground-actions.json'),'utf8'));
 const server=createServer((req,res)=>{
  const p=path.resolve(ROOT,'.'+decodeURIComponent(new URL(req.url,'http://local').pathname));
  if(!p.startsWith(ROOT+path.sep)){res.writeHead(403).end();return}
  fs.readFile(p,(e,b)=>{if(e){res.writeHead(404).end();return}
   res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.json':'application/json','.png':'image/png','.css':'text/css'})[path.extname(p)]||'application/octet-stream');res.end(b)});
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;const report={status:'RUNNING',pass:false,consoleErrors:[],failedRequests:[],viewports:[],
  timing:TIMING,cuts:TRIPLE.clips.tripleSlash.cuts.slice(0,2)};
 try{
  browser=await chromium.launch({headless:true,executablePath:'/Users/zhangnu/Library/Caches/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-mac-arm64/chrome-headless-shell'});
  for(const viewport of VIEWPORTS)report.viewports.push(await runViewport(browser,server.address().port,viewport,report));
  assert.deepEqual(report.consoleErrors,[],'no console errors');
  assert.deepEqual(report.failedRequests,[],'no failed requests');
  report.status='PASS';report.pass=true;
  report.note='Real Cocos web build, training arena. Controlled cases are paused saved-action snapshots; live cases advance the real run at 60 Hz with the joystick held.';
 }catch(e){report.status='FAIL';report.error=e.stack;process.exitCode=1}
 finally{
  if(browser)await browser.close();await new Promise(r=>server.close(r));
  fs.writeFileSync(path.join(OUT,'report.json'),JSON.stringify(report,null,2)+'\n');
  console.log(report.status,report.error||report.viewports.map(v=>`${v.viewport}: ${v.controlled.length} controlled, ${v.release.length} release, ${Object.keys(v.live).length} live, ${v.screenshots.length} shots`).join('; '));
 }
}
main();
