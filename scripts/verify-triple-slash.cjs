'use strict';
// 2026-12-03 用户确认：逐月斩三连斩（每刀前进12并推怪，Boss推不动）、流云斩原地三刀、一剑开天原地掐剑诀，三者整招锁摇杆。
// Real Cocos web build in the training arena at 1280×720 and 844×390.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createServer}=require('node:http');
const {chromium}=require('/Users/zhangnu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const ROOT=path.resolve(__dirname,'..'),OUT=path.join(ROOT,'docs/xianxia/reports/player-skill-motion-batch1');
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
 await page.waitForFunction(()=>{const a=window.__towerTest.host.characterArt;return a?.tripleFrames?.length===40&&a?.sealFrames?.length===36});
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
 const result={viewport:tag,controlled:[],live:{},screenshots:shots};

 // Controlled snapshots: saved action clock, paused, redrawn.
 const controlled=[];
 for(const face of [1,-1])for(const cut of [0,1,2])for(const phase of ['windup','hit','recovery'])
  controlled.push({skill:'sj_moon_triple',face,flying:false,cut,phase});
 for(const cut of [0,1,2])controlled.push({skill:'sj_moon_triple',face:1,flying:true,cut,phase:'hit'});
 for(const cut of [0,1,2])controlled.push({skill:'sj_arc',face:1,flying:false,cut,phase:'hit'});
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
  const triple=TRIPLE.clips.tripleSlash;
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

 // Live 1: 逐月斩 into a normal monster in contact, joystick held sideways.
 result.live.push=await page.evaluate(()=>{
  const h=window.__towerTest.host,T=window.__triple;
  const {s,p,e,contact}=T.arena({active:{sj_moon_triple:1}});
  // The joystick is held from the tick the action starts (the lock is read at tick start).
  const action=T.cast('sj_moon_triple'),frames=[];
  const x0=p.x,y0=p.y,e0=e.x;h.run.setInput(0,1);
  // Read positions while the action is still live; the joystick acts again once endsAt passes.
  let last={px:p.x,py:p.y,ex:e.x,ey:e.y};
  while(s.actions.current===action){T.tick();if(s.actions.current!==action)break;frames.push(T.frame().triple);last={px:p.x,py:p.y,ex:e.x,ey:e.y}}
  h.run.pause();h.draw();
  return {player:last.px-x0,playerY:last.py-y0,enemy:last.ex-e0,gap:Math.hypot(last.ex-last.px,last.ey-last.py)-contact,
   tripleTicks:frames.filter(f=>f>=0).length,ticks:frames.length,resumedAfterEnd:Math.hypot(p.x-last.px,p.y-last.py)};
 });
 near(result.live.push.player,36,.5,'player steps 36');
 near(result.live.push.enemy,result.live.push.player,1e-6,'enemy pushed the same distance');
 assert.equal(result.live.push.playerY,0,'joystick had no effect');
 assert.equal(result.live.push.tripleTicks,result.live.push.ticks,'combo rendered from the triple atlas');
 assert.ok(result.live.push.resumedAfterEnd>0,'joystick works again after the action');
 await shoot('live-push-end');

 // Live 2: a boss cannot be pushed; the player stops at contact.
 result.live.boss=await page.evaluate(()=>{
  const h=window.__towerTest.host,T=window.__triple;
  const {s,p,e,contact}=T.arena({active:{sj_moon_triple:1},role:'boss',gap:10});
  const action=T.cast('sj_moon_triple');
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

 // Live 3: pause mid-combo freezes the clock and the sprite for 200 ms of wall time.
 const paused=await page.evaluate(()=>{
  const h=window.__towerTest.host,T=window.__triple;
  const {s}=T.arena({active:{sj_moon_triple:1}});
  const action=T.cast('sj_moon_triple');
  for(let i=0;i<40&&s.actions.current===action;i++)T.tick();
  h.run.pause();h.draw();
  return {time:s.time,frame:T.frame()};
 });
 await page.waitForTimeout(200);
 const after=await page.evaluate(()=>{const h=window.__towerTest.host;h.draw();return {time:h.run.state.time,frame:window.__triple.frame()}});
 assert.deepEqual(after,paused,'pause freezes the combo');
 assert.ok(paused.frame.triple>=0);
 result.live.pause={before:paused,after};
 await shoot('live-paused-mid-combo');
 await shoot('live-paused-mid-combo-full',false);

 // Live 4: a monster hit mid-combo neither cancels the action nor stops the frames.
 result.live.hit=await page.evaluate(()=>{
  const h=window.__towerTest.host,T=window.__triple;
  const {s,p}=T.arena({active:{sj_moon_triple:1}}),run=h.run;
  const action=T.cast('sj_moon_triple');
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
 near(result.live.hit.step,24,.5,'cuts 2 and 3 still step');
 await shoot('live-hit-end');

 // Live 5: death mid-combo hides the character.
 result.live.death=await page.evaluate(()=>{
  const h=window.__towerTest.host,T=window.__triple;
  const {s,p}=T.arena({active:{sj_moon_triple:1}});
  const action=T.cast('sj_moon_triple');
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
  console.log(report.status,report.error||report.viewports.map(v=>`${v.viewport}: ${v.controlled.length} controlled, ${Object.keys(v.live).length} live, ${v.screenshots.length} shots`).join('; '));
 }
}
main();
