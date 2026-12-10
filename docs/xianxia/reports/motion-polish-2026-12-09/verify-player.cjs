'use strict';
// 2026-12-09 motion polish verification (P1 剑破虚空 in-place thrust, P6 riding float/sway; read-only), real Cocos build, training arena.
const fs=require('node:fs'),path=require('node:path');
const {createServer}=require('node:http');
const {chromium}=require('/Users/zhangnu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const ROOT='/Users/zhangnu/WeChatProjects/rainy-mushroom/.worktrees/motion-audit-polish';
const OUT=path.join(ROOT,'docs/xianxia/reports/motion-polish-2026-12-09/player');
const SKILLS=['sj_line'];
function install(){
 const h=window.__towerTest.host;
 const T=window.__pl={
  arena({active={},passive={},enemy=true}={}){
   h.enterTraining();
   const s=h.run.state,p=s.player,template=s.pending[0]||s.enemies[0];
   const evo=Object.keys(active).filter(k=>k.startsWith('evo_'));
   if(evo.length)active={sj_yujian:10,sj_arc:10,sj_cross:10,sj_wanjian:10,sj_formation:10,sj_line:10,sj_shadow:10};
   s.loadout.growthVersion=1;s.loadout.active=active;s.loadout.passive=passive;s.loadout.evolutions=evo;
   s.loadout.evolutionLevels=Object.fromEntries(evo.map(k=>[k,2]));
   s.cooldowns=Object.fromEntries([...Object.keys(active),...evo].map(id=>[id,100]));
   s.enemies=enemy?[(()=>{const e=h.run._enemy({...template,id:'pl-target',x:p.x+130,y:p.y});e.hp=e.maxHp=1e9;e.moveSpeed=0;e.ai.readyAt=e.ai.graceUntil=e.ai.entryUntil=1e8;return e})()]:[];
   s.pending=[];s.reserved=[];s.wavePlanned=1;s.waveKilled=0;s.actions.readyAt=1e9;
   p.hp=p.maxHp;p.faceX=1;p.faceY=0;h.run.setInput(0,0);h.characterArt.reset();h.draw();
  },
  tick(){const s=h.run.state,a=h.characterArt,b=a.sample(s);h.run.resume();h.run.advance(1/60,e=>a.observeCast(e));h.run.pause();a.observe(b,s);h.draw();},
  cast(id){const s=h.run.state;if(id==='basic_attack'){s.actions.readyAt=0;}else s.cooldowns[id]=0;T.tick();if(id!=='basic_attack')s.cooldowns[id]=100;else s.actions.readyAt=1e9;T.action=s.actions.current||s.actions.basic;return T.action?{skill:T.action.skill,start:T.action.startedAt,ends:T.action.endsAt}:null},
  clip(){
   const a=h.characterArt,f=a.body?.spriteFrame;
   const sets={ground:a.frames,triple:a.tripleFrames,seal:a.sealFrames};
   for(const [k,v] of Object.entries(a.extra||{}))sets[k]=v?.frames||[];
   const pose=`@x${a.root.position.x.toFixed(1)} y${a.root.position.y.toFixed(2)} a${a.root.angle.toFixed(2)}`;
   for(const [k,v] of Object.entries(sets)){const i=(v||[]).indexOf(f);if(i>=0)return `${k}#${i}${pose}`}
   return 'none'+pose;
  },
  box(){
   const a=h.characterArt,r=document.querySelector('canvas').getBoundingClientRect();
   const w=a.root.worldPosition,k=r.width/h.width;
   const x=Math.max(r.left,r.left+r.width/2+(w.x-150)*k),y=Math.max(r.top,r.top+r.height/2-(w.y+150)*k);
   return {x,y,width:Math.min(r.right-x,330*k),height:Math.min(r.bottom-y,200*k)};
  },
 };
}
(async()=>{
 fs.mkdirSync(OUT,{recursive:true});
 const server=createServer((req,res)=>{
  const file=path.resolve(ROOT,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
  if(!file.startsWith(ROOT+path.sep)){res.writeHead(403).end();return;}
  fs.readFile(file,(e,b)=>{if(e){res.writeHead(404).end();return;}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.json':'application/json','.wasm':'application/wasm','.png':'image/png','.css':'text/css','.jpg':'image/jpeg'})[path.extname(file)]||'application/octet-stream');res.end(b);});
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({headless:true,executablePath:'/Users/zhangnu/Library/Caches/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-mac-arm64/chrome-headless-shell'});
 const report={};
 try{
  for(const viewport of [{width:1280,height:720},{width:844,height:390}]){
   const tag=`${viewport.width}x${viewport.height}`,page=await browser.newPage({viewport});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(`http://127.0.0.1:${server.address().port}/cocos-pilot/build/web-mobile/index.html?ruleset=xianxia&tower=1&smoke=1&playtest=1`);
   await page.waitForFunction(()=>window.__towerTest?.host?.menu,null,{timeout:60000});
   await page.evaluate(()=>{const h=window.__towerTest.host;h.enterTraining();h.run.pause();h.run.state.loadout.passive={sj_flight:1};h.draw()});
   await page.waitForFunction(()=>{const a=window.__towerTest.host.characterArt;return a?.frames?.length&&a.tripleFrames?.length&&a.sealFrames?.length&&a.extra?.idle?.frames?.length&&a.extra?.lunge?.frames?.length&&a.extra?.thrust?.frames?.length&&a.extra?.command?.frames?.length&&a.extra?.backhand?.frames?.length},null,{timeout:60000});
   await page.evaluate(install);
   const shot=async name=>{await page.waitForTimeout(80);const box=await page.evaluate(()=>window.__pl.box());const file=`${tag}-${name}.jpg`;await page.screenshot({path:path.join(OUT,file),type:'jpeg',quality:84,clip:box});return file};
   const rec=report[tag]={states:{},skills:{},errors};
   for(const flying of [false,true]){
    const passive=flying?{sj_flight:1}:{};
    // idle and run
    rec.states[(flying?'flight-':'')+'idle']=await page.evaluate(p=>{const T=window.__pl;T.arena({passive:p,enemy:false});for(let i=0;i<40;i++)T.tick();return T.clip()},passive);
    await shot((flying?'flight-':'')+'idle');
    if(flying){rec.states['flight-idle-samples']=[];for(let i=0;i<4;i++){rec.states['flight-idle-samples'].push(await page.evaluate(()=>{const T=window.__pl;for(let i=0;i<25;i++)T.tick();return T.clip()}));await shot('flight-idle-'+i);}
     const frozen=await page.evaluate(()=>{const T=window.__pl,h=window.__towerTest.host,a=T.clip();h.draw();h.draw();return [a,T.clip()]});rec.states['flight-paused']=frozen;}
    rec.states[(flying?'flight-':'')+'run']=await page.evaluate(()=>{const T=window.__pl,h=window.__towerTest.host;h.run.setInput(1,0);const out=[];for(let i=0;i<40;i++){T.tick();if(i%10===9)out.push(T.clip())}return out});
    await shot((flying?'flight-':'')+'run');
    await page.evaluate(()=>window.__towerTest.host.run.setInput(0,0));
    for(const id of SKILLS){
     const key=(flying?'flight-':'')+id;
     const act=await page.evaluate(([id,p])=>{const T=window.__pl;T.arena({active:id==='basic_attack'?{}:{[id]:10},passive:p});for(let i=0;i<5;i++)T.tick();return T.cast(id)},[id,passive]);
     const r=rec.skills[key]={action:act,frames:[],files:[]};
     if(!act){r.note='no cast';continue;}
     const dur=Math.max(.3,act.ends-act.start);
     for(const f of [.08,.3,.5,.62,.75,.92,1.3]){
      const c=await page.evaluate(([t0,t])=>{const T=window.__pl,s=window.__towerTest.host.run.state;while(s.time-t0<t)T.tick();return T.clip()},[act.start,dur*f]);
      r.frames.push(c);r.files.push(await shot(`${key}-${Math.round(f*100)}`));
     }
    }
   }
   // hurt
   rec.states.hurt=await page.evaluate(()=>{const T=window.__pl,h=window.__towerTest.host;T.arena({enemy:false});for(let i=0;i<10;i++)T.tick();const s=h.run.state;s.hurtUntil=s.time+.6;T.tick();T.tick();const a=h.characterArt;return {clip:T.clip(),angle:a.root?.angle,color:a.body?.color&&[a.body.color.r,a.body.color.g,a.body.color.b]}});
   await shot('hurt');
   await page.close();
  }
 }finally{fs.writeFileSync(path.join(OUT,'report.json'),JSON.stringify(report,null,1));await browser.close();server.close();}
 console.log(JSON.stringify(Object.fromEntries(Object.entries(report).map(([k,v])=>[k,{states:v.states,skills:Object.fromEntries(Object.entries(v.skills).map(([s,x])=>[s,x.frames.join(' ')||x.note])),errors:v.errors}])),null,1));
})().catch(e=>{console.error(e);process.exitCode=1});
