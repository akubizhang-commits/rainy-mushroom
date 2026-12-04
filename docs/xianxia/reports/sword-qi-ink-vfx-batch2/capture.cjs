// 2026-12 剑气流水墨统一第二批（剑破虚空、一剑开天）：复制自 ../sword-qi-ink-vfx/capture.cjs。真实 web 构建中施放各候选技能，按施放后固定时刻截图（1280×720）。
// 由 design/xianxia-skill-polish-2026-11-30/audit.cjs 派生；改为读取已在运行的本地服务（BASE，默认 8792）。
// 用法：OUT=before node docs/xianxia/reports/sword-qi-ink-vfx-batch2/capture.cjs；VIEWPORT=844x390 换视口（缺省 1280x720）
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('/Users/zhangnu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const BASE=process.env.BASE||'http://127.0.0.1:8792';
const VIEWPORT=process.env.VIEWPORT||'1280x720',[VW,VH]=VIEWPORT.split('x').map(Number);
const OUT=path.join(__dirname,process.env.OUT||'before','frames');fs.mkdirSync(OUT,{recursive:true});
// [tag, active skill, evolution, passives]
const ALL=[['sj_arc','sj_arc',null,{}],['sj_cross','sj_cross',null,{}],['sj_moon','sj_moon',null,{}],['sj_moon_triple','sj_moon_triple',null,{}],
 ['sj_line','sj_line',null,{}],['evo_tiandi','sj_line','evo_tiandi',{}],['sj_gate','sj_cross',null,{sj_gate:2}],['sj_shadow','sj_shadow',null,{}],['sj_shadow_gate','sj_shadow',null,{sj_gate:2}]];
const TIMES=(process.env.TIMES?JSON.parse(process.env.TIMES):[.03,.06,.1,.15,.2,.25,.3,.4,.5,.6,.7,.85,1,1.2,1.4,1.6,1.8,2.1]);
(async()=>{
const browser=await chromium.launch({headless:true,executablePath:'/Users/zhangnu/Library/Caches/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-mac-arm64/chrome-headless-shell'});const errors=[],report={};
try{for(const [tag,skill,evo,passive] of (process.env.SKILLS?ALL.filter(r=>JSON.parse(process.env.SKILLS).includes(r[0])):ALL)){
 const page=await browser.newPage({viewport:{width:VW,height:VH}});page.on('pageerror',e=>errors.push(`${tag}: ${e.message}`));
 await page.goto(`${BASE}/cocos-pilot/build/web-mobile/index.html?ruleset=xianxia&tower=1&smoke=1`);
 await page.waitForFunction(()=>window.__towerTest?.host?.menu&&!window.__towerTest.host.host.assetLoading?.blocked,null,{timeout:120000});
 await page.evaluate(([skill,evo,passive])=>{const h=window.__towerTest.host;h.enterTraining();h.run.pause();const run=h.run,s=run.state,p=s.player,tpl=s.pending[0];
  s.loadout.active={[skill]:10};s.loadout.passive={...passive};s.loadout.evolutions=evo?[evo]:[];s.loadout.evolutionLevels=evo?{[evo]:1}:{};delete s.loadout.trainedSkills;
  s.cooldowns={[skill]:0,...(evo?{[evo]:0}:{})};s.casts=[];s.zones=[];s.effects=[];s.projectiles=[];p.x=0;p.y=0;p.hp=p.maxHp=1e6;p.invulnerableUntil=1e9;p.mana=p.maxMana=1e6;
  p.faceX=1;p.faceY=0;s.enemies=[[160,0],[110,-90],[230,60],[60,120],[-140,40],[300,-20]].map(([x,y],i)=>{const e=run._enemy({...tpl,id:'q'+i,x,y});e.hp=e.maxHp=1e8;e.moveSpeed=0;e.ai.readyAt=e.ai.graceUntil=e.ai.entryUntil=1e9;return e;});
  s.pending=[];s.reserved=[];window.__t0=null;h.draw();},[skill,evo,passive]);
 const step=()=>page.evaluate(()=>{const h=window.__towerTest.host,s=h.run.state;h.run.resume();h.run.advance(1/60);h.run.pause();h.draw();
  if(window.__t0===null&&(s.casts.length||s.zones.some(z=>!z.hostile)||s.projectiles.some(q=>!q.hostile)))window.__t0=s.time;return window.__t0===null?null:s.time-window.__t0});
 let i=0;for(let n=0;n<400&&i<TIMES.length;n++){const t=await step();while(t!==null&&i<TIMES.length&&t>=TIMES[i]-1e-6){await page.waitForTimeout(60);await page.screenshot({path:path.join(OUT,`${tag}-${TIMES[i].toFixed(2)}.png`)});i++;}}
 report[tag]=i;await page.close();}
 assert.deepEqual(errors,[]);report.status='PASS';console.log('PASS',JSON.stringify(report));}
catch(e){report.status='FAIL';report.error=String(e);throw e}
finally{fs.writeFileSync(path.join(OUT,'..','report.json'),JSON.stringify({base:BASE,viewport:VIEWPORT,times:TIMES,...report,errors},null,2)+'\n');await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
