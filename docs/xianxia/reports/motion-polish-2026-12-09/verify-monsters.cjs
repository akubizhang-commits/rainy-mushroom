'use strict';
// 2026-12-09 motion polish verification (M1 standing, M2 spider death, M6 boss cells; read-only): spawn each roster archetype on its authored floor in the compiled Cocos build,
// simulate approach/attack/skills/hits, then a confirmed kill; classify the rendered sprite frame every tick
// (clip name or static portrait) and crop screenshots on the first occurrence of each state.
const fs=require('node:fs'),path=require('node:path');
const {createServer}=require('node:http');
const {chromium}=require('/Users/zhangnu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const ROOT='/Users/zhangnu/WeChatProjects/rainy-mushroom/.worktrees/motion-audit-polish';
const OUT=path.join(ROOT,'docs/xianxia/reports/motion-polish-2026-12-09/raw');
const SAMPLES=[
 [1,'boar_normal_r1'],[1,'wolf_normal_r1'],[1,'spider_normal_r1'],[1,'boar_elite_f1_w5_n1'],[1,'spider_elite_f1_w15_n4'],[1,'boar_boss'],
 [2,'bat_normal_r1'],[2,'bat_elite_f2_w10_n2'],[2,'wolf_elite_f2_w5_n1'],[2,'wolf_boss'],
 [3,'spider_boss'],
 [4,'crocodile_normal_r2'],[4,'crocodile_elite_f4_w5_n1'],[4,'bat_elite_f4_w15_n4'],[4,'crocodile_boss'],
 [5,'snake_normal_r2'],[5,'snake_elite_f5_w5_n1'],[5,'crocodile_elite_f5_w10_n2'],[5,'spider_elite_f5_w15_n4'],[5,'snake_boss'],
 [6,'bear_normal_r3'],[6,'bear_elite_f6_w5_n1'],[6,'bear_normal_r4'],[6,'boar_normal_r4'],[6,'bat_normal_r4'],[6,'bear_boss'],
 [7,'tiger_normal_r3'],[7,'falcon_normal_r3'],[7,'tiger_elite_f7_w5_n1'],[7,'falcon_elite_f7_w10_n2'],[7,'falcon_normal_r4'],[7,'tiger_normal_r4'],[7,'rhino_boss'],
 [8,'wolf_normal_r4'],[8,'wolf_elite_f8_w5_n1'],[8,'snake_normal_r4'],[8,'spider_normal_r4'],[8,'yak_boss'],
 [9,'tiger_boss_zhenyan'],
];
const RAGE=!!process.env.RAGE,PFX=RAGE?'rage-':'';
const only=process.argv[2]?new Set(process.argv[2].split(',')):null;
const VIEWPORTS=(process.argv[3]||'1280x720').split(',').map(s=>{const [w,h]=s.split('x').map(Number);return {width:w,height:h}});
function install(){
 const h=window.__towerTest.host;
 window.__aud={
  spawn(floor,archetype){
   h.enterTraining();
   const Run=h.run.constructor;
   h.run=new Run({attemptId:1,floor,seed:17,hp:100,xp:0,arenaVersion:1,loadout:h.run.state.loadout});
   const run=h.run,s=run.state;run.setPlaytestAssist(true);
   s.loadout.active={};s.loadout.evolutions=[];
   s.pending=[];s.reserved=[];s.enemies=[];s.projectiles=[];s.effects=[];s.zones=[];s.drops=[];
   if(s.monsterMechanics)s.monsterMechanics.zones=[];
   s.player.x=0;s.player.y=0;s.player.maxHp=s.player.hp=1e9;
   const e=run._enemy({archetype,id:'aud',x:240,y:20});
   e.hp=e.maxHp*(window.__audRage?.19:1);s.enemies=[e];s.wavePlanned=99;
   window.__audE=e;window.__audLog=[];window.__audNext=0;
   h.camera={x:0,y:0};h.attackTargetId=e.id;h.draw();
   return {standKey:'hit-000',family:e.family,art:h.monsterArt.constructor.artFamily(e.family,archetype),role:e.role,rank:e.rank,name:e.name,skills:e.mechanic?.skills||[],radius:e.radius};
  },
  renderer(){
   const root=h.monsterArt,e=window.__audE;
   for(const r of [root,...root.speciesRenderers.values()])if(r.actors.has(e.id))return r;
   return null;
  },
  ready(){const r=this.renderer();if(!r)return false;return r.motionFamily!==r.actors.get(window.__audE.id).family||!!(r.motionAtlas&&r.motionTexture);},
  classify(){
   const r=this.renderer(),e=window.__audE;if(!r)return {clip:'removed'};
   const a=r.actors.get(e.id);if(!a)return {clip:'removed'};
   if(!r.__inv){r.__inv=new Map();for(const [k,f] of r.motionFrames)r.__inv.set(f,k);}
   if(r.__inv.size<r.motionFrames.size){r.__inv=new Map();for(const [k,f] of r.motionFrames)r.__inv.set(f,k);}
   const rk=r.rageFrames?[...r.rageFrames].find(([,f])=>f===a.sprite.spriteFrame)?.[0]:undefined;
   const key=r.__inv.get(a.sprite.spriteFrame)||(rk?rk+'(rage)':'portrait');
   const c=a.sprite.color,sf=a.sprite.spriteFrame;
   return {clip:key.replace(/-\d+(\(rage\))?$/,'$1'),key,w:Math.round(a.transform.width),h:+a.transform.height.toFixed(2),scale:+a.node.scale.y.toFixed(2),angle:Math.round(a.node.angle),
    color:[c.r,c.g,c.b,c.a],rect:sf?[sf.rect.width,sf.rect.height]:null,tex:sf?.texture?[sf.texture.width,sf.texture.height]:null,
    pos:[Math.round(a.node.worldPosition.x),Math.round(a.node.worldPosition.y)],anchor:[+a.transform.anchorX.toFixed(2),+a.transform.anchorY.toFixed(2)]};
  },
  state(){
   const e=window.__audE,s=h.run.state,m=e.mechanic;
   const mode=e.hp<=0?'dead':m&&['windup','active','recovery'].includes(m.phase)?`skill:${m.skillId}:${m.phase}`:e.ai.mode==='approach'?(window.__audMoving?'move':'stand'):`atk:${e.ai.attack?.kind}:${e.ai.mode}`;
   return {t:+s.time.toFixed(3),mode,hp:e.hp/e.maxHp,enraged:!!m?.enraged};
  },
  // Advance n ticks; stop early when a new (mode|clip) category appears. Returns the samples.
  step(n,hitEvery,killAt){
   const s=h.run.state,e=window.__audE,out=[];
   for(let i=0;i<n;i++){
    const before=[e.x,e.y];
    h.run.resume();
    if(killAt!==null&&s.time>=killAt&&e.hp>0)h.run._damageEnemy({target:e.id,damage:1e15,direct:false,scaled:true,source:'audit'});
    else if(e.hp>0&&s.time>=window.__audNext){window.__audNext=s.time+hitEvery;h.run._damageEnemy({target:e.id,damage:e.maxHp*(window.__audRage?.002:.03),direct:false,scaled:true,source:'audit'});}
    h.run.advance(1/60);h.run.pause();
    s.player.hp=s.player.maxHp;
    s.enemies=s.enemies.filter(x=>x===e||x.temporary);
    window.__audMoving=Math.hypot(e.x-before[0],e.y-before[1])>.01;
    h.draw();
    const st=this.state(),cl=this.classify();
    const rec={...st,...cl};window.__audLog.push(rec);
    const cat=`${st.mode}|${cl?.clip}${st.mode==='stand'&&cl?.key==='hit-000'?':0':''}${st.mode==='dead'&&/^death-\d+$/.test(cl?.key||'')?'@'+Math.floor(+cl.key.slice(6)/6):''}${st.enraged?"|R":""}`;
    window.__audSeen??=new Set();
    if(!window.__audSeen.has(cat)){window.__audSeen.add(cat);out.push({...rec,newCat:cat});return out;}
    if(cl?.clip==='removed')return out;
   }
   return out;
  },
  box(pad=1.25){
   const r=this.renderer(),a=r?.actors.get(window.__audE.id),c=document.querySelector('canvas').getBoundingClientRect();
   if(!a)return null;
   const k=c.width/h.width,w=a.node.worldPosition,size=Math.max(a.transform.width,a.transform.height)*Math.abs(a.node.scale.y);
   const side=Math.max(140,size*pad*2)*k;
   let x=c.left+c.width/2+w.x*k-side/2,y=c.top+c.height/2-(w.y+size*.45)*k-side/2;
   x=Math.max(c.left,Math.min(c.right-side,x));y=Math.max(c.top,Math.min(c.bottom-side,y));
   return {x,y,width:Math.min(side,c.width),height:Math.min(side,c.height)};
  },
 };
}
(async()=>{
 fs.mkdirSync(OUT,{recursive:true});
 const server=createServer((req,res)=>{
  const file=path.resolve(ROOT,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
  if(!file.startsWith(ROOT+path.sep)){res.writeHead(403).end();return;}
  fs.readFile(file,(error,body)=>{
   if(error){res.writeHead(404).end();return;}
   res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.json':'application/json','.wasm':'application/wasm','.png':'image/png','.css':'text/css','.jpg':'image/jpeg'})[path.extname(file)]||'application/octet-stream');
   res.end(body);
  });
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({headless:true,executablePath:'/Users/zhangnu/Library/Caches/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-mac-arm64/chrome-headless-shell'});
 const all=fs.existsSync(path.join(OUT,'..','samples.json'))?JSON.parse(fs.readFileSync(path.join(OUT,'..','samples.json'),'utf8')):{};
 try{
  for(const viewport of VIEWPORTS){
   const tag=`${viewport.width}x${viewport.height}`;
   const page=await browser.newPage({viewport});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(`http://127.0.0.1:${server.address().port}/cocos-pilot/build/web-mobile/index.html?ruleset=xianxia&tower=1&smoke=1&playtest=1`);
   await page.waitForFunction(()=>!!window.__towerTest?.host?.menu,null,{timeout:60000});
   await page.evaluate(install);
   // Let the menu's loading screen finish before the first capture.
   await page.waitForTimeout(8000);
   for(const [floor,arch] of SAMPLES){
    if(only&&!only.has(arch))continue;
    const info=await page.evaluate(([f,a,r])=>{window.__audSeen=new Set();window.__audRage=r;return window.__aud.spawn(f,a)},[floor,arch,RAGE]);
    try{await page.waitForFunction(()=>window.__aud.ready(),null,{timeout:20000});}catch{info.loadTimeout=true;}
    // Wait for the loading cover (游戏加载界面) to close so no capture lands on it.
    await page.waitForFunction(()=>{const find=n=>n.name==='游戏加载界面'?n:n.children.map(find).find(Boolean);const c=window.cc?.director?.getScene?.();const l=c&&find(c);return !l||!l.activeInHierarchy;},null,{timeout:30000}).catch(()=>{info.coverTimeout=true;});
    await page.waitForTimeout(250);
    const boss=info.role==='boss',dur=RAGE?19:boss?26:10,killAt=dur;let fullRage=false,fullStand=false,fullDead=false;
    const shots=[];let guard=0;
    while(guard++<200){
     const out=await page.evaluate(([n,k])=>window.__aud.step(n,1.2,k),[(dur+3)*60,killAt]);
     const last=out[out.length-1];
     if(!last)break;
     if(last.newCat&&shots.length<22){
      await page.waitForTimeout(60);
      const box=await page.evaluate(()=>window.__aud.box());
      const file=`${PFX}${arch}-${tag}-${String(shots.length).padStart(2,'0')}-${last.newCat.replace(/[^a-z0-9]+/gi,'_')}.jpg`;
      if(box)await page.screenshot({path:path.join(OUT,file),type:'jpeg',quality:82,clip:box});
      shots.push({file,...last});
     }
     if((last.enraged&&!fullRage&&last.mode==='stand')||(!last.enraged&&!fullStand&&last.mode==='stand'&&last.key===info.standKey)||(last.mode==='dead'&&!fullDead)){
      const kind=last.mode==='dead'?'death':last.enraged?'rage-stand':'stand';
      if(kind==='death')fullDead=true;else if(last.enraged)fullRage=true;else fullStand=true;
      const file=`${PFX}${arch}-${tag}-full-${kind}.jpg`;
      await page.screenshot({path:path.join(OUT,file),type:'jpeg',quality:80});shots.push({file,full:true,...last});
     }
     if(last.clip==='removed'||last.t>dur+2.5)break;
    }
    // full frame mid-fight for scale/labels (boss only)
    const log=await page.evaluate(()=>window.__audLog);
    const tally={};for(const r of log){const k=`${r.mode.replace(/:(windup|active|recovery)$/,'')}|${r.clip}`;tally[k]=(tally[k]||0)+1;}
    all[`${PFX}${arch}@${tag}`]={floor,arch,viewport:tag,...info,shots,tally,ticks:log.length,
     sizes:[...new Set(log.map(r=>r.w))].slice(0,12),rects:[...new Set(log.filter(r=>r.rect).map(r=>r.rect.join('x')))],
     rageSamples:log.filter(r=>r.enraged).slice(0,1),standHeights:(()=>{const v=log.filter(r=>r.mode==='stand'&&r.key==='hit-000').map(r=>r.h);return v.length?[Math.min(...v),Math.max(...v)]:null})(),deathSamples:log.filter(r=>r.mode==='dead').filter((r,i)=>i%6===0).slice(0,8).map(r=>({t:r.t,clip:r.clip,angle:r.angle,alpha:r.color?.[3],w:r.w}))};
    console.log(arch,tag,JSON.stringify(tally));
   }
   if(errors.length)console.log('page errors',errors.slice(0,5));
   await page.close();
  }
 }finally{
  fs.writeFileSync(path.join(OUT,'..','samples.json'),JSON.stringify(all,null,1));
  await browser.close();server.close();
 }
})().catch(e=>{console.error(e);process.exitCode=1});
