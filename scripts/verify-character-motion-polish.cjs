'use strict';
// 2026-12-05 用户确认：程序动作补强（不花额度）。真实 Cocos 网页构建，演武场，1280×720 与 844×390：
// 第二档：剑破虚空突进穿刺（真实前冲180、穿怪、途中无敌、遇石柱停），剑指召剑。
// 第二档：站立待机循环、普攻正反手交替（画面0.33秒，出刀帧在判定时刻）。
// 待机呼吸、摇杆一推就跑且步频随速度变化、受击闪色后仰、御剑倾斜与转身（人和脚下飞剑同步）、惊鸿剑有身体动作、死亡倒地淡出后才结算。
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createServer}=require('node:http');
const {chromium}=require('/Users/zhangnu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const ROOT=path.resolve(__dirname,'..'),OUT=path.join(ROOT,'docs/xianxia/reports/character-motion-polish');
const VIEWPORTS=[{width:1280,height:720},{width:844,height:390}];
function install(){
 const h=window.__towerTest.host;
 const T=window.__polish={
  arena({passive={},enemy=false}={}){
   h.enterTraining();
   const s=h.run.state,p=s.player,template=s.pending[0]||s.enemies[0];
   s.loadout.growthVersion=1;s.loadout.active={};s.loadout.passive=passive;s.loadout.evolutions=[];s.loadout.evolutionLevels={};
   s.cooldowns={};s.pending=[];s.reserved=[];s.wavePlanned=1;s.waveKilled=0;s.enemies=[];
   if(enemy){
    const e=h.run._enemy({...template,id:'polish-target',x:p.x+160,y:p.y});
    e.hp=e.maxHp=1e8;e.moveSpeed=0;e.ai.readyAt=e.ai.graceUntil=e.ai.entryUntil=1e8;s.enemies=[e];
   }
   p.hp=p.maxHp;p.faceX=1;p.faceY=0;h.run.setInput(0,0);h.run.pause();h.characterArt.reset();h.draw();
   return {s,p};
  },
  tick(n=1){
   const s=h.run.state,a=h.characterArt;
   for(let i=0;i<n;i++){const before=a.sample(s);h.run.advance(1/60,e=>a.observeCast(e));a.observe(before,s)}
   h.draw();
  },
  play(){h.run.state.phase='playing'},
  pose(){
   const a=h.characterArt,c=a.body?.color,sword=h.flightLayer&&h.flightLayer.children[0]?.children[0];
   return {mode:a.mode,base:a.frames.indexOf(a.body?.spriteFrame),scaleX:a.root?.scale.x,scaleY:a.root?.scale.y,angle:a.root?.angle,
    x:a.root?.position.x,y:a.root?.position.y,active:a.root?.active,color:c?[c.r,c.g,c.b]:null,runClock:a.runClock,
    swordAngle:sword?.angle,idleLoop:a.extra.idle?.frames.indexOf(a.body?.spriteFrame)??-1,lunge:a.extra.lunge?.frames.indexOf(a.body?.spriteFrame)??-1,command:a.extra.command?.frames.indexOf(a.body?.spriteFrame)??-1,back:a.extra.backhand?.frames.indexOf(a.body?.spriteFrame)??-1,opacity:a.fade?.opacity,defeat:a.defeatProgress,screen:h.screen};
  },
  box(){
   const a=h.characterArt,r=document.querySelector('canvas').getBoundingClientRect();
   const w=a.root.worldPosition,k=r.width/h.width;
   const x=Math.max(r.left,r.left+r.width/2+(w.x-130)*k),y=Math.max(r.top,r.top+r.height/2-(w.y+140)*k);
   return {x,y,width:Math.min(r.right-x,260*k),height:Math.min(r.bottom-y,190*k)};
  },
 };
}
async function runViewport(browser,port,viewport,report){
 const tag=`${viewport.width}x${viewport.height}`,shots=[];
 const context=await browser.newContext({viewport});
 const page=await context.newPage();
 page.on('pageerror',e=>report.consoleErrors.push(`${tag}: ${e.message}`));
 page.on('console',m=>{if(m.type()==='error')report.consoleErrors.push(`${tag}: ${m.text()}`)});
 page.on('requestfailed',r=>report.failedRequests.push({tag,url:r.url(),failure:r.failure()}));
 await page.goto(`http://127.0.0.1:${port}/cocos-pilot/build/web-mobile/index.html?ruleset=xianxia&tower=1&smoke=1&playtest=1`);
 await page.waitForFunction(()=>window.__towerTest?.host?.menu);
 await page.evaluate(()=>{const h=window.__towerTest.host;h.enterTraining();h.run.pause();h.run.state.loadout.passive={sj_flight:1};h.draw()});
 await page.waitForFunction(()=>{const h=window.__towerTest.host,a=h.characterArt;return a?.frames?.length>0&&h.flightSwordArt?.ready&&a.extra.idle?.frames.length&&a.extra.backhand?.frames.length&&a.extra.lunge?.frames.length&&a.extra.command?.frames.length});
 await page.evaluate(install);
 const shoot=async(name,crop=true)=>{
  const file=`${tag}-${name}.jpg`,clip=crop?await page.evaluate(()=>window.__polish.box()):undefined;
  await page.screenshot({path:path.join(OUT,file),type:'jpeg',quality:84,...(clip?{clip}:{})});shots.push(file);
 };
 const r={viewport:tag,screenshots:shots};
 // 1. Standing idle plays the authored loop from the feet; pause freezes it.
 r.idle=await page.evaluate(()=>{
  const T=window.__polish,{s}=T.arena(),a=[];
  for(const t of [0,1,2,3.5]){s.time=13+t;window.__towerTest.host.draw();a.push(T.pose())}
  return a;
 });
 assert.ok(r.idle.every(p=>p.mode==='idle'&&p.y===r.idle[0].y&&p.idleLoop>=0),'authored idle loop, feet planted '+JSON.stringify(r.idle));
 assert.ok(new Set(r.idle.map(p=>p.idleLoop)).size>2,'the loop advances');
 await page.evaluate(()=>{const s=window.__towerTest.host.run.state;s.time=14;window.__towerTest.host.draw()});
 await page.waitForTimeout(300);
 await shoot('idle-loop');
 // 1b. Live basic attacks alternate forehand / backhand; hit frame on the damage tick; 0.33 s body.
 r.basic=await page.evaluate(()=>{
  const T=window.__polish,h=window.__towerTest.host,{s}=T.arena({enemy:true}),out=[];
  s.enemies[0].x=s.player.x+60;T.play();
  for(let n=0;n<400&&out.length<3;n++){
   T.tick();const b=s.actions?.basic;
   if(b&&Math.abs(s.time-b.releaseAt)<1e-9)out.push({at:s.time-b.startedAt,...T.pose(),variant:h.characterArt.attack?.variant||'forehand',end:h.characterArt.attack.end-b.startedAt});
  }
  h.run.pause();return out;
 });
 assert.equal(r.basic.length,3,'three swings observed '+JSON.stringify(r.basic));
 assert.deepEqual(r.basic.map(b=>b.variant),['forehand','backhand','forehand']);
 assert.ok(r.basic[1].back===10,'backhand shows its hit frame on the damage tick '+JSON.stringify(r.basic[1]));
 assert.ok(r.basic.every(b=>Math.abs(b.end-1/3)<.02),'0.33 s presentation');
 await page.evaluate(()=>{
  const T=window.__polish,h=window.__towerTest.host,{s}=T.arena({enemy:true}),a=h.characterArt;
  s.enemies[0].x=s.player.x+60;a.backhandNext=true;T.play();
  for(let n=0;n<200;n++){T.tick();const b=s.actions?.basic;if(b&&Math.abs(s.time-b.releaseAt)<1e-9)break}
  h.run.pause();h.draw();
 });
 await shoot('basic-backhand-hit');
 // 1c. 剑破虚空: live dash 180 through a monster, invulnerable, lunge frames; screenshot mid-dash.
 r.dash=await page.evaluate(()=>{
  const T=window.__polish,h=window.__towerTest.host,{s,p}=T.arena({enemy:true}),run=h.run,proto=Object.getPrototypeOf(run);
  const e=s.enemies[0];e.x=p.x+90;e.y=p.y;s.loadout.active={sj_line:1};s.cooldowns={sj_line:0};s.actions.readyAt=1e9;
  const assist=run._playtestAssist;run._playtestAssist=false;T.play();T.tick();s.cooldowns.sj_line=100;
  const a=s.actions.current,x0=p.x,ex=e.x,out={skill:a?.skill,frames:[]};window.__dashX0=x0;
  run._enemyActions=function(incoming,old){proto._enemyActions.call(this,incoming,old);if(s.time>a.releaseAt+1e-9)incoming.push({id:'v-hit',damage:5,damageType:'physical'})};
  let hpDuring=null;
  while(s.actions.current===a){T.tick();const t=s.time-a.startedAt;out.frames.push({t,dx:p.x-x0,lunge:T.pose().lunge});
   if(t>.36&&t<.5&&hpDuring===null){hpDuring=p.hp;}
   if(Math.abs(t-.43)<.009){run.pause();out.mid=T.pose();h.draw();break}}
  return {...out,x0,ex,ePassed:e.x,hpStart:p.maxHp,hpDuring,assist};
 });
 await page.waitForTimeout(150);
 await shoot('lunge-mid-dash');
 r.dashEnd=await page.evaluate(()=>{
  const T=window.__polish,h=window.__towerTest.host,s=h.run.state,p=s.player,a=s.actions.current;T.play();
  while(s.actions.current===a)T.tick();delete h.run._enemyActions;h.run.pause();h.draw();
  return {dx:p.x-window.__dashX0,hp:p.hp,x:p.x};
 });
 assert.equal(r.dash.skill,'sj_line');
 assert.ok(r.dash.frames.every(f=>f.lunge>=0),'lunge atlas drawn through the action '+JSON.stringify(r.dash.frames.slice(0,3)));
 assert.ok(r.dash.mid.lunge>=6,'mid-dash holds the extended lunge');
 assert.ok(Math.abs(r.dash.frames.at(-1).dx-120)<25,'about two thirds of the 180 dash at 0.43 s '+r.dash.frames.at(-1).dx);
 assert.equal(r.dash.ePassed,r.dash.ex,'monster passed through, not pushed');
 assert.equal(r.dash.hpDuring,r.dash.hpStart,'no damage during the dash');
 assert.ok(Math.abs(r.dashEnd.dx-180)<1e-6,'one 180 dash '+r.dashEnd.dx);
 // 1d. 剑指召剑 on 御剑术 at the hold.
 r.command=await page.evaluate(()=>{
  const T=window.__polish,h=window.__towerTest.host,{s}=T.arena(),a=h.characterArt;
  a.observeCast({skill:'sj_yujian',startedAt:s.time,releaseAt:s.time+.3,endsAt:s.time+.6,dirX:1,dirY:0});
  s.time+=.3;h.draw();return T.pose();
 });
 assert.ok(r.command.command>=0,'sword-finger atlas drawn');
 await shoot('command-point');
 // 2. A light push already runs; stride clock scales with actual speed.
 r.run=await page.evaluate(()=>{
  const T=window.__polish,h=window.__towerTest.host,{s}=T.arena(),out={};
  T.play();h.run.setInput(.35,0);T.tick(30);out.light=T.pose();
  const c0=h.characterArt.runClock;h.run.setInput(1,0);T.tick(30);out.full=T.pose();out.fullAdvance=h.characterArt.runClock-c0;
  out.lightAdvance=c0;h.run.setInput(0,0);h.run.pause();h.draw();return out;
 });
 assert.equal(r.run.light.mode,'run','a light push runs');
 assert.ok(r.run.fullAdvance>r.run.lightAdvance*1.5,'full speed strides faster');
 // 3. Landed hit: tint and recoil, then clear inside the invulnerability window.
 r.hurt=await page.evaluate(()=>{
  const T=window.__polish,h=window.__towerTest.host,{s,p}=T.arena({enemy:true}),run=h.run,proto=Object.getPrototypeOf(run);const assist=run._playtestAssist;run._playtestAssist=false;
  T.play();T.tick(2);const rest=T.pose();
  run._enemyActions=function(incoming,old){proto._enemyActions.call(this,incoming,old);incoming.push({id:'polish-hit',damage:5,damageType:'physical'})};
  T.tick();delete run._enemyActions;run._playtestAssist=assist;const hit=T.pose(),hp=p.hp;
  h.run.pause();h.draw();
  return {rest,hit,hp,maxHp:p.maxHp,hurtUntil:s.hurtUntil,time:s.time,tint:h.characterArt.tint,fx:s.effects.filter(e=>e.kind==='player_hit').length};
 });
 assert.ok(r.hurt.hp<r.hurt.maxHp,'the injected hit landed');
 assert.ok(r.hurt.hit.color[1]<230,'body tinted on the hit '+JSON.stringify(r.hurt));
 assert.ok(r.hurt.hit.x<r.hurt.rest.x,'right-facing body recoils left');
 await shoot('hurt-flash');
 r.hurtEnd=await page.evaluate(()=>{const T=window.__polish;T.play();T.tick(14);window.__towerTest.host.run.pause();window.__towerTest.host.draw();return T.pose()});
 assert.deepEqual(r.hurtEnd.color,[255,255,255],'flash cleared');
 // 4. Riding: lean into travel, squash-turn the body and swing the sword through its heading together.
 r.flight=await page.evaluate(()=>{
  const T=window.__polish,h=window.__towerTest.host,{s}=T.arena({passive:{sj_flight:1}}),out={};
  T.play();h.run.setInput(1,0);T.tick(30);out.leanRight=T.pose();
  h.run.setInput(-1,0);T.tick(3);out.midTurn=T.pose();h.run.pause();h.draw();
  return out;
 });
 assert.ok(r.flight.leanRight.angle<-3,'leans right while flying right '+r.flight.leanRight.angle);
 assert.ok(Math.abs(r.flight.midTurn.scaleX)<Math.abs(r.flight.leanRight.scaleX)*.8,'body narrows mid-turn');
 assert.ok(r.flight.midTurn.swordAngle>0&&r.flight.midTurn.swordAngle<180,'sword mid-swing '+r.flight.midTurn.swordAngle);
 await shoot('flight-mid-turn');
 r.flightEnd=await page.evaluate(()=>{const T=window.__polish,h=window.__towerTest.host;T.play();h.run.setInput(-1,0);T.tick(20);h.run.pause();h.draw();return T.pose()});
 assert.ok(r.flightEnd.scaleX<0&&r.flightEnd.swordAngle===180&&r.flightEnd.angle>3,'turn completes and leans left');
 await shoot('flight-lean-left');
 // 5. 惊鸿剑 has a body gesture.
 r.jinghong=await page.evaluate(()=>{
  const T=window.__polish,h=window.__towerTest.host,{s}=T.arena(),a=h.characterArt;
  a.observeCast({skill:'sj_jinghong',startedAt:s.time,releaseAt:s.time+.3,dirX:1,dirY:0});
  s.time+=.2;h.draw();return {style:a.attack?.style,command:a.extra.command.frames.indexOf(a.body.spriteFrame)};
 });
 assert.equal(r.jinghong.style,'command');assert.ok(r.jinghong.command>=0,'drawn from the sword-finger atlas');
 await shoot('jinghong-gesture');
 // 6. Death: the host's own frame loop holds the fall, then shows the result.
 await page.evaluate(()=>{const T=window.__polish,{p}=T.arena();T.play();p.hp=0});
 await page.waitForFunction(()=>window.__towerTest.host.characterArt.defeatProgress>.35);
 r.deathMid=await page.evaluate(()=>window.__polish.pose());
 assert.equal(r.deathMid.screen,'battle');assert.ok(r.deathMid.active&&Math.abs(r.deathMid.angle)>20,'falling body visible');
 await shoot('death-falling');
 await page.waitForFunction(()=>window.__towerTest.host.screen==='camp',null,{timeout:3000});
 r.deathEnd=await page.evaluate(()=>window.__polish.pose());
 assert.equal(r.deathEnd.defeat,null);
 await shoot('death-result',false);
 await context.close();
 return r;
}
async function main(){
 fs.mkdirSync(OUT,{recursive:true});
 for(const f of fs.readdirSync(OUT))if(/\.jpg$/.test(f))fs.unlinkSync(path.join(OUT,f));
 const server=createServer((req,res)=>{
  const p=path.resolve(ROOT,'.'+decodeURIComponent(new URL(req.url,'http://local').pathname));
  if(!p.startsWith(ROOT+path.sep)){res.writeHead(403).end();return}
  fs.readFile(p,(e,b)=>{if(e){res.writeHead(404).end();return}
   res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.json':'application/json','.png':'image/png','.css':'text/css'})[path.extname(p)]||'application/octet-stream');res.end(b)});
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;const report={status:'RUNNING',pass:false,consoleErrors:[],failedRequests:[],viewports:[]};
 try{
  browser=await chromium.launch({headless:true,executablePath:'/Users/zhangnu/Library/Caches/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-mac-arm64/chrome-headless-shell'});
  for(const viewport of VIEWPORTS)report.viewports.push(await runViewport(browser,server.address().port,viewport,report));
  assert.deepEqual(report.consoleErrors,[],'no console errors');
  assert.deepEqual(report.failedRequests,[],'no failed requests');
  report.status='PASS';report.pass=true;
 }catch(e){report.status='FAIL';report.error=e.stack;process.exitCode=1}
 finally{
  if(browser)await browser.close();await new Promise(r=>server.close(r));
  fs.writeFileSync(path.join(OUT,'report.json'),JSON.stringify(report,null,2)+'\n');
  console.log(report.status,report.error||report.viewports.map(v=>`${v.viewport}: ${v.screenshots.length} shots`).join('; '));
 }
}
main();
