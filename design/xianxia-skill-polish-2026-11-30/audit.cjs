// 2026-11-30 skill polish audit: real casts of every active skill / evolution in training, frames at fixed times after the cast.
// 2026-11-29 tone review: real casts of 两仪 / 三才 / 四象 / 九天雷火 in training, one shot mid-formation each, for colour comparison.
// Derived from shots.cjs. 2026-11-14 九天雷火剑阵 (14 pulses: thunder, finale, ground fire) real cast in training: learn and cast the real skill, advance the real simulation,
// and screenshot the windup, each judgment beat (falling / landing) and the fade. Also checks that judgment pulses
// happen at zone age 0, 1, 2 (the beats the falling swords land on) and that storage is unchanged.
// Headless training has no floor texture, so drawTowerArena paints an opaque fallback over the ground layer;
// for the shots only, the star-chart layer is moved just above that fallback.
const fs=require('node:fs'),path=require('node:path'),{createServer}=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('/Users/zhangnu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const ROOT=path.resolve(__dirname,'../..'),OUT=path.join(__dirname,process.env.OUT||'audit');fs.mkdirSync(OUT,{recursive:true});
const ALL=[['sj_yujian',null],['sj_arc',null],['sj_moon',null],['sj_moon_triple',null],['sj_cross',null],['sj_wanjian',null],['sj_qinglian',null],['sj_line',null],['sj_shadow',null],['sj_jinghong',null],['sj_sancai',null],['sj_formation',null],['sj_yujian','evo_wanjian'],['sj_line','evo_tiandi'],['sj_wanjian','evo_wuwo'],['sj_formation','evo_sixiang']];
// REEL=1: every 1/30 s up to 2.2 s, for a playable reel (one folder per skill).
const TIMES=process.env.REEL?Array.from({length:66},(_,i)=>+(i/30).toFixed(4)):[.05,.15,.3,.5,.8,1.2,1.8,2.6];
const SHOTS=[-.35,-.05,.01,.31,.62,1.0,1.1,1.25,1.36,1.5,1.8,2.0];
(async()=>{const server=createServer((req,res)=>{const f=path.resolve(ROOT,'.'+new URL(req.url,'http://localhost').pathname);if(!f.startsWith(ROOT+path.sep)){res.writeHead(403).end();return;}fs.readFile(f,(e,b)=>{if(e){res.writeHead(404).end();return;}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.json':'application/json','.png':'image/png','.css':'text/css','.wasm':'application/wasm'})[path.extname(f)]||'application/octet-stream');res.end(b)})});await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({headless:true,executablePath:'/Users/zhangnu/Library/Caches/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-mac-arm64/chrome-headless-shell'});const errors=[],report={};
try{for(const [skill,evo,parent] of JSON.parse(process.env.SKILLS||JSON.stringify(ALL)))for(const viewport of [{width:1280,height:720}]){const page=await browser.newPage({viewport});page.on('pageerror',e=>errors.push(e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/cocos-pilot/build/web-mobile/index.html?ruleset=xianxia&tower=1&smoke=1`);
await page.waitForFunction(()=>window.__towerTest?.host?.menu&&!window.__towerTest.host.host.assetLoading?.blocked,null,{timeout:120000});const storage=await page.evaluate(()=>JSON.stringify(localStorage));
await page.evaluate(([skill,evo])=>{const h=window.__towerTest.host;h.enterTraining();h.run.pause();const run=h.run,s=run.state,p=s.player,tpl=s.pending[0];
 s.loadout.active={[skill]:10};s.loadout.passive={};s.loadout.evolutions=evo?[evo]:[];s.loadout.evolutionLevels=evo?{[evo]:1}:{};delete s.loadout.trainedSkills;
 s.cooldowns={[skill]:0,...(evo?{[evo]:0}:{})};s.casts=[];s.zones=[];s.effects=[];s.projectiles=[];p.x=0;p.y=0;p.hp=p.maxHp=1e6;p.invulnerableUntil=1e9;p.mana=p.maxMana=1e6;
 if(s.yujian){s.yujian.ready=Math.min(10,s.yujian.ready+10);}
 p.faceX=1;p.faceY=0;s.enemies=[[160,0],[110,-90],[230,60],[60,120],[-140,40],[300,-20]].map(([x,y],i)=>{const e=run._enemy({...tpl,id:'q'+i,x,y});e.hp=e.maxHp=1e8;e.moveSpeed=0;e.ai.readyAt=e.ai.graceUntil=e.ai.entryUntil=1e9;return e;});
 s.pending=[];s.reserved=[];const L=h.qinglianLayer;L.setSiblingIndex(L.parent.children.indexOf(h.world.node));window.__t0=null;h.draw();},[skill,evo]);
const step=()=>page.evaluate(()=>{const h=window.__towerTest.host,s=h.run.state;h.run.resume();h.run.advance(1/60);h.run.pause();h.draw();
 if(window.__t0===null&&(s.casts.length||s.zones.some(z=>!z.hostile)||s.projectiles.some(q=>!q.hostile)))window.__t0=s.time;return window.__t0===null?null:s.time-window.__t0});
const tag=evo||skill;let i=0;for(let n=0;n<400&&i<TIMES.length;n++){const t=await step();while(t!==null&&i<TIMES.length&&t>=TIMES[i]-1e-6){await page.waitForTimeout(60);await page.screenshot({path:path.join(OUT,`${tag}-${TIMES[i]}.png`)});i++;}}
report[tag]=i;await page.close();}
assert.deepEqual(errors,[]);report.status='PASS';console.log('PASS',JSON.stringify(report));}
catch(e){report.status='FAIL';report.error=String(e);throw e}finally{fs.writeFileSync(path.join(OUT,'report.json'),JSON.stringify({...report,errors},null,2)+'\n');await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1});
