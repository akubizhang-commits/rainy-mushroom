'use strict';
// 2026-12-04 用户确认：逐月斩0.58秒原地三连斩（不动不推）；流云斩约1.3秒三刀，每刀前进20并连推普通怪，
// Boss与目标物推不动、定身优先、御剑照常前进；一剑开天原地掐剑诀；三者整招锁摇杆。每刀出刀帧都要有对应剑气。
// Real Cocos web build in the training arena at 1280×720 and 844×390.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createServer}=require('node:http');
const {chromium}=require('/Users/zhangnu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const ROOT=path.resolve(__dirname,'..'),OUT=path.join(ROOT,'docs/xianxia/reports/player-skill-motion-batch2');
const VIEWPORTS=[{width:1280,height:720},{width:844,height:390}];
const near=(a,b,tol,label)=>assert.ok(Math.abs(a-b)<=tol,`${label}: ${a} vs ${b}`);

// Page helpers, installed once per page.
function install(){
 const h=window.__towerTest.host;
 const T=window.__triple={
  // Fresh training arena with one still, durable enemy; everything else cleared.
  arena({active,passive={},role=null,gap=0}){
   h.enterTraining();
   const s=h.run.state,p=s.player,template=s.pending[0]||s.enemies[0];
   s.loadout.growthVersion=1;s.loadout.active=active;s.loadout.passive=passive;
   s.loadout.evolutions=[];s.loadout.evolutionLevels={};
   s.cooldowns=Object.fromEntries(Object.keys(active).map(id=>[id,100]));
   const e=h.run._enemy({...template,id:'triple-review-target',x:p.x,y:p.y});
   e.hp=e.maxHp=1e8;e.moveSpeed=0;e.ai.readyAt=e.ai.graceUntil=e.ai.entryUntil=1e8;
   if(role)e.role=role;
   s.enemies=[e];s.pending=[];s.reserved=[];s.wavePlanned=1;s.waveKilled=0;
   const standing=a=>a.family==='boar'&&a.role==='boss'?Math.max(a.radius,Math.min(110,a.radius*3.2)*.8):a.radius;
   e.x=p.x+p.radius+standing(e)+gap;e.y=p.y;
   return {s,p,e,contact:p.radius+standing(e)};
  },
  tick(events){
   const s=h.run.state,a=h.characterArt,before=a.sample(s);
   h.run.advance(1/60,event=>{events?.push(event.skill);a.observeCast(event)});
   a.observe(before,s);h.draw();
  },
  // Sword-qi actors drawn this frame: crescents (逐月斩) and 流云斩 arcs.
  qi(){
   const s=h.run.state,out=[];
   for(const [id,a] of h.qiArt.actors){const p=s.projectiles.find(x=>x.id===id);if(a.node.active&&p)out.push({kind:'crescent',pulse:p.pulseIndex,angle:a.node.angle,scaleY:a.node.scale.y,alpha:a.parts[0].sprite.color.a,dirX:p.dirX,startedAt:p.startedAt})}
   for(const [id,a] of h.arcArt.actors){const e=s.effects.find(x=>x.id===id);if(e)out.push({kind:'arc',pulse:e.pulseIndex,angle:a.node.angle,scaleY:a.node.scale.y,alpha:a.sprite.color.a,dirX:e.dirX,startedAt:e.startedAt,frame:h.arcArt.liuyunAssets[(e.pulseIndex||1)-1]?.frames.indexOf(a.sprite.spriteFrame)})}
   return out;
  },
  cast(id){
   const s=h.run.state;s.cooldowns[id]=0;T.tick();s.cooldowns[id]=100;
   return s.actions.current;
  },
  frame(){
   const a=h.characterArt,f=a.body?.spriteFrame;
   return {triple:a.tripleFrames.indexOf(f),seal:a.sealFrames.indexOf(f),base:a.frames.indexOf(f),
    rect:f?{x:f.rect.x,y:f.rect.y,w:f.rect.width,h:f.rect.height}:null,scaleX:a.root?.scale.x,angle:a.root?.angle,active:a.root?.active};
  },
  // CSS-pixel box around the character (world origin is the canvas centre): 320×200 design units.
  box(){
   const a=h.characterArt,r=document.querySelector('canvas').getBoundingClientRect();
   const w=a.root.worldPosition,k=r.width/h.width;
   const x=Math.max(r.left,r.left+r.width/2+(w.x-160)*k),y=Math.max(r.top,r.top+r.height/2-(w.y+150)*k);
   return {x,y,width:Math.min(r.right-x,320*k),height:Math.min(r.bottom-y,200*k)};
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
 await page.waitForFunction(n=>{const h=window.__towerTest.host,a=h.characterArt;return a?.tripleFrames?.length===n&&a?.sealFrames?.length===36&&h.qiArt?.ready&&h.arcArt?.ready},TRIPLE.frames.length);
 await page.evaluate(install);
 // Let the training scene replace the loading art before the first screenshot.
 await page.evaluate(()=>{window.__triple.arena({active:{sj_moon_triple:1}});window.__towerTest.host.run.pause();window.__towerTest.host.draw()});
 await page.waitForTimeout(800);
 const shoot=async(name,crop=true)=>{
  const file=`${tag}-${name}.jpg`;
  const clip=crop?await page.evaluate(()=>window.__triple.box()):undefined;
  await page.screenshot({path:path.join(OUT,file),type:'jpeg',quality:82,...(clip?{clip}:{})});
  shots.push(file);return file;
 };
 const result={viewport:tag,controlled:[],release:[],live:{},screenshots:shots};
 const triple=TRIPLE.clips.tripleSlash;

 // Controlled snapshots: saved action clock, paused, redrawn.
 const controlled=[];
 for(const skill of ['sj_moon_triple','sj_arc'])for(const face of [1,-1])for(const cut of [0,1,2])for(const phase of ['windup','hit','recovery'])
  controlled.push({skill,face,flying:false,cut,phase});
 for(const skill of ['sj_moon_triple','sj_arc'])for(const cut of [0,1,2])controlled.push({skill,face:1,flying:true,cut,phase:'hit'});
 for(const phase of ['windup','hit','recovery'])controlled.push({skill:'evo_tiandi',face:1,flying:false,cut:0,phase});
 for(const c of controlled){
  const data=await page.evaluate(c=>{
   const h=window.__towerTest.host,T=window.__triple;
   const {s,p}=T.arena({active:{sj_moon_triple:1},passive:c.flying?{sj_flight:1}:{}});
   h.run.pause();s.player.hp=100;s.player.faceX=c.face;
   const t=c.timing,start=10,rel=t.releases.map(r=>start+r),end=start+t.duration;
   const k=c.cut,cutStart=k?(rel[k-1]+rel[k])/2:start,cutEnd=k<rel.length-1?(rel[k]+rel[k+1])/2:end;
   s.actions={current:{skill:c.skill,parent:c.skill,hits:t.releases.length,startedAt:start,releaseAt:rel[0],endsAt:end,dirX:c.face,dirY:0,speed:0},basic:null};
   s.time=c.phase==='windup'?Math.floor(((cutStart+rel[k])/2)*60)/60:c.phase==='hit'?rel[k]:Math.floor(((rel[k]+cutEnd)/2)*60)/60;
   h.draw();
   return {...c,time:s.time,...T.frame(),waist:h.characterArt.waistPosition};
  },{...c,timing:TIMING[c.skill]});
  if(c.skill==='evo_tiandi'){assert.ok(data.seal>=0,'tiandi seal '+JSON.stringify(data));assert.ok(data.scaleX>0)}
  else if(c.flying){assert.equal(data.triple,-1,'riding uses flightSlash');assert.ok(BASE.clips.flightSlash.frames.includes(data.base),JSON.stringify(data))}
  else{
   assert.ok(data.triple>=0,JSON.stringify(data));
   const cut=triple.cuts[c.cut];
   if(c.phase==='hit')assert.equal(data.triple,cut.hit,'hit frame at release '+JSON.stringify(data));
   if(c.phase==='windup')assert.ok(data.triple>=cut.start&&data.triple<cut.hit,JSON.stringify(data));
   if(c.phase==='recovery')assert.ok(data.triple>cut.hit&&data.triple<=cut.end,JSON.stringify(data));
   assert.ok(Math.sign(data.scaleX)===c.face,'facing mirrors');
   assert.equal(data.angle,0);
  }
  data.screenshot=await shoot(`${c.skill}-${c.flying?'flight':'ground'}-${c.face>0?'right':'left'}-cut${c.cut+1}-${c.phase}`);
  result.controlled.push(data);
 }

 // Release frames, live: each cut's release tick shows its hit frame and the qi it just released.
 for(const skill of ['sj_moon_triple','sj_arc'])for(const face of [1,-1]){
  for(let k=0;k<3;k++){
   const data=await page.evaluate(({skill,face,k,releases})=>{
    const h=window.__towerTest.host,T=window.__triple;
    const {s,p,e}=T.arena({active:{[skill]:1},gap:skill==='sj_arc'?70:150});
    if(face<0)e.x=p.x-(e.x-p.x);
    const action=T.cast(skill),at=action.startedAt+releases[k];
    while(s.actions.current===action&&s.time<at-1e-9)T.tick();
    h.run.pause();h.draw();
    return {skill,face,cut:k,time:s.time,release:at,...T.frame(),qi:T.qi()};
   },{skill,face,k,releases:TIMING[skill].releases});
   near(data.time,data.release,1e-9,'paused on the release tick');
   assert.equal(data.triple,triple.cuts[k].hit,`${skill} cut ${k+1} hit frame on release `+JSON.stringify(data));
   assert.equal(Math.sign(data.scaleX),face);
   const own=data.qi.filter(q=>Math.abs(q.startedAt-data.release)<1e-9);
   assert.equal(own.length,1,`exactly one qi released on this tick `+JSON.stringify(data.qi));
   const q=own[0];
   assert.equal(q.kind,skill==='sj_arc'?'arc':'crescent');
   assert.equal(q.pulse,k+1,'qi pose follows the cut (1 diagonal, 2 sweep, 3 down)');
   assert.equal(Math.sign(q.dirX),face,'qi flies the way the swing faces');
   assert.equal(q.scaleY,face,'left-facing qi mirrors the right-facing swing');
   assert.ok(q.alpha>=150,'qi visible on the release frame');
   if(q.kind==='arc')assert.equal(q.frame,3,'流云斩 arc already formed on the release frame');
   data.screenshot=await shoot(`release-${skill}-${face>0?'right':'left'}-cut${k+1}`);
   result.release.push(data);
  }
 }

 // Live 1: 流云斩 into a normal monster in contact (and one behind it), joystick held sideways.
 result.live.push=await page.evaluate(()=>{
  const h=window.__towerTest.host,T=window.__triple;
  const {s,p,e,contact}=T.arena({active:{sj_arc:1}});
  const b=h.run._enemy({...e,id:'triple-review-behind',x:e.x+e.radius*2,y:e.y});
  Object.assign(b,{hp:1e8,maxHp:1e8,moveSpeed:0});b.ai.readyAt=b.ai.graceUntil=b.ai.entryUntil=1e8;s.enemies.push(b);
  const action=T.cast('sj_arc'),frames=[];
  const x0=p.x,y0=p.y,e0=e.x,b0=b.x;h.run.setInput(0,1);
  let last={px:p.x,py:p.y,ex:e.x,ey:e.y,bx:b.x};
  while(s.actions.current===action){T.tick();if(s.actions.current!==action)break;frames.push(T.frame().triple);last={px:p.x,py:p.y,ex:e.x,ey:e.y,bx:b.x}}
  h.run.pause();h.draw();
  return {player:last.px-x0,playerY:last.py-y0,enemy:last.ex-e0,behind:last.bx-b0,gap:Math.hypot(last.ex-last.px,last.ey-last.py)-contact,
   duration:action.endsAt-action.startedAt,tripleTicks:frames.filter(f=>f>=0).length,ticks:frames.length,resumedAfterEnd:Math.hypot(p.x-last.px,p.y-last.py)};
 });
 near(result.live.push.player,60,.5,'流云斩 steps 60');
 near(result.live.push.enemy,result.live.push.player,1e-6,'enemy pushed the same distance');
 near(result.live.push.behind,result.live.push.player,1e-6,'enemy behind pushed along');
 near(result.live.push.duration,78/60,1e-9,'流云斩 lasts 1.3 s');
 assert.equal(result.live.push.playerY,0,'joystick had no effect');
 assert.equal(result.live.push.tripleTicks,result.live.push.ticks,'combo rendered from the triple atlas');
 assert.ok(result.live.push.resumedAfterEnd>0,'joystick works again after the action');
 await shoot('live-push-end');

 // Live 2: 逐月斩 stays in place and pushes nothing, 0.58 s.
 result.live.moonInPlace=await page.evaluate(()=>{
  const h=window.__towerTest.host,T=window.__triple;
  const {s,p,e}=T.arena({active:{sj_moon_triple:1}});
  const action=T.cast('sj_moon_triple'),x0=p.x,y0=p.y,e0=e.x;h.run.setInput(1,1);
  let maxMove=0,maxPush=0;
  while(s.actions.current===action){T.tick();if(s.actions.current!==action)break;maxMove=Math.max(maxMove,Math.hypot(p.x-x0,p.y-y0));maxPush=Math.max(maxPush,Math.abs(e.x-e0))}
  h.run.pause();h.draw();
  return {maxMove,maxPush,duration:action.endsAt-action.startedAt};
 });
 assert.ok(result.live.moonInPlace.maxMove<1e-6&&result.live.moonInPlace.maxPush<1e-6,'逐月斩 in place '+JSON.stringify(result.live.moonInPlace));
 near(result.live.moonInPlace.duration,35/60,1e-9,'逐月斩 lasts 0.58 s');
 await shoot('live-moon-in-place-end');

 // Live 3: a boss cannot be pushed; the player stops at contact.
 result.live.boss=await page.evaluate(()=>{
  const h=window.__towerTest.host,T=window.__triple;
  const {s,p,e,contact}=T.arena({active:{sj_arc:1},role:'boss',gap:10});
  const action=T.cast('sj_arc');
  const x0=p.x,b0={x:e.x,y:e.y};h.run.setInput(-1,0);
  let last={px:p.x,py:p.y};
  while(s.actions.current===action){T.tick();if(s.actions.current===action)last={px:p.x,py:p.y}}
  h.run.pause();h.draw();
  return {player:last.px-x0,bossMoved:Math.hypot(e.x-b0.x,e.y-b0.y),gap:Math.hypot(e.x-last.px,e.y-last.py)-contact};
 });
 assert.equal(result.live.boss.bossMoved,0,'boss stays put');
 near(result.live.boss.player,10,1e-3,'player stops at the boss');
 assert.ok(result.live.boss.gap>=-1e-9);
 await shoot('live-boss-end');

 // Live 4: root wins: a rooted 流云斩 swings in place; riding still steps and pushes.
 result.live.root=await page.evaluate(()=>{
  const h=window.__towerTest.host,T=window.__triple;
  const {s,p,e}=T.arena({active:{sj_arc:1}});
  s.monsterControl.rootUntil=s.time+2;
  const action=T.cast('sj_arc'),x0=p.x,e0=e.x;
  while(s.actions.current===action)T.tick();
  h.run.pause();h.draw();
  return {player:p.x-x0,enemy:e.x-e0};
 });
 assert.equal(result.live.root.player,0,'rooted: no step');assert.equal(result.live.root.enemy,0,'rooted: no push');
 result.live.riding=await page.evaluate(()=>{
  const h=window.__towerTest.host,T=window.__triple;
  const {s,p,e}=T.arena({active:{sj_arc:1},passive:{sj_flight:1}});
  const action=T.cast('sj_arc'),x0=p.x,e0=e.x;
  while(s.actions.current===action)T.tick();
  h.run.pause();h.draw();
  return {player:p.x-x0,enemy:e.x-e0};
 });
 near(result.live.riding.player,60,.5,'riding steps 60');near(result.live.riding.enemy,result.live.riding.player,1e-6,'riding pushes');
 await shoot('live-riding-end');

 // Live 5: pause mid-combo freezes the clock and the sprite for 200 ms of wall time.
 for(const skill of ['sj_arc','sj_moon_triple']){
  const paused=await page.evaluate(skill=>{
   const h=window.__towerTest.host,T=window.__triple;
   const {s}=T.arena({active:{[skill]:1}});
   const action=T.cast(skill);
   for(let i=0;i<(skill==='sj_arc'?40:16)&&s.actions.current===action;i++)T.tick();
   h.run.pause();h.draw();
   return {time:s.time,frame:T.frame()};
  },skill);
  await page.waitForTimeout(200);
  const after=await page.evaluate(()=>{const h=window.__towerTest.host;h.draw();return {time:h.run.state.time,frame:window.__triple.frame()}});
  assert.deepEqual(after,paused,'pause freezes the combo');
  assert.ok(paused.frame.triple>=0);
  result.live[`pause-${skill}`]={before:paused,after};
  await shoot(`live-paused-mid-combo-${skill}`);
  if(skill==='sj_arc')await shoot('live-paused-mid-combo-full',false);
 }

 // Live 6: a monster hit mid-combo neither cancels the action nor stops the frames.
 result.live.hit=await page.evaluate(()=>{
  const h=window.__towerTest.host,T=window.__triple;
  const {s,p,e}=T.arena({active:{sj_arc:1},gap:90}),run=h.run;
  const action=T.cast('sj_arc');
  while(s.time-action.startedAt<.6)T.tick();
  const hp=p.hp,x=p.x,frameBefore=T.frame().triple,proto=Object.getPrototypeOf(run);
  run._enemyActions=function(incoming,old){proto._enemyActions.call(this,incoming,old);incoming.push({id:'triple-review-hit',damage:5,damageType:'physical'})};
  T.tick();delete run._enemyActions;
  const kept=s.actions.current===action,hpLost=hp-p.hp,frames=[];let lastX=p.x;
  while(s.actions.current===action){T.tick();if(s.actions.current!==action)break;frames.push(T.frame().triple);lastX=p.x}
  h.run.pause();h.draw();
  return {hpLost,kept,frameBefore,frameAfter:frames[frames.length-1],advanced:new Set(frames).size,step:lastX-x};
 });
 assert.ok(result.live.hit.hpLost>0,'the hit landed '+JSON.stringify(result.live.hit));
 assert.ok(result.live.hit.kept,'action continues after a hit');
 assert.ok(result.live.hit.frameAfter>result.live.hit.frameBefore&&result.live.hit.advanced>5,'frames keep advancing');
 near(result.live.hit.step,40,.5,'cuts 2 and 3 still step');
 await shoot('live-hit-end');

 // Live 7: death mid-combo hides the character.
 result.live.death=await page.evaluate(()=>{
  const h=window.__towerTest.host,T=window.__triple;
  const {s,p}=T.arena({active:{sj_arc:1}});
  const action=T.cast('sj_arc');
  for(let i=0;i<30;i++)T.tick();
  const mid=T.frame();
  p.hp=0;h.draw();
  return {midTriple:mid.triple,active:h.characterArt.root.active,actionWas:action.skill};
 });
 assert.ok(result.live.death.midTriple>=0);
 assert.equal(result.live.death.active,false,'death hides the character mid-combo');
 await shoot('live-death',false);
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
 TIMING=Object.fromEntries(['sj_moon_triple','sj_arc','evo_tiandi'].map(id=>[id,timing.castActionTiming(id,id==='evo_tiandi'?1:3,0)]));
 TRIPLE=JSON.parse(fs.readFileSync(path.join(ROOT,'cocos-pilot/assets/resources/tower-character/triple-slash.json'),'utf8'));
 BASE=JSON.parse(fs.readFileSync(path.join(ROOT,'cocos-pilot/assets/resources/tower-character/ground-actions.json'),'utf8'));
 const server=createServer((req,res)=>{
  const p=path.resolve(ROOT,'.'+decodeURIComponent(new URL(req.url,'http://local').pathname));
  if(!p.startsWith(ROOT+path.sep)){res.writeHead(403).end();return}
  fs.readFile(p,(e,b)=>{if(e){res.writeHead(404).end();return}
   res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.json':'application/json','.png':'image/png','.css':'text/css'})[path.extname(p)]||'application/octet-stream');res.end(b)});
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;const report={status:'RUNNING',consoleErrors:[],failedRequests:[],viewports:[],
  timing:TIMING,cuts:TRIPLE.clips.tripleSlash.cuts};
 try{
  browser=await chromium.launch({headless:true,executablePath:'/Users/zhangnu/Library/Caches/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-mac-arm64/chrome-headless-shell'});
  for(const viewport of VIEWPORTS)report.viewports.push(await runViewport(browser,server.address().port,viewport,report));
  report.status='PASS';
  report.note='Real Cocos web build, training arena. Controlled cases are paused saved-action snapshots; live cases advance the real run at 60 Hz with the joystick held.';
 }catch(e){report.status='FAIL';report.error=e.stack;process.exitCode=1}
 finally{
  if(browser)await browser.close();await new Promise(r=>server.close(r));
  fs.writeFileSync(path.join(OUT,'report.json'),JSON.stringify(report,null,2)+'\n');
  console.log(report.status,report.error||report.viewports.map(v=>`${v.viewport}: ${v.controlled.length} controlled, ${v.release.length} release, ${Object.keys(v.live).length} live, ${v.screenshots.length} shots`).join('; '));
 }
}
main();
