// 2026-12 剑修技能水墨统一 第一批（御剑尾流）：复制自 ../skill-vfx-style-audit-2026-12-03/capture.cjs。
// 真实 web 构建，演武场，每个 tag 只装一个技能施放，按施放后固定时刻截图。
// 新增 sj_yujian_flight：每步 resume 后写入移动输入 (-1,0)（setInput 只在 playing 时生效），人物持续移动，进入踏剑状态，截到御剑飞行尾流。
// 用法：OUT=before node docs/xianxia/reports/skill-vfx-batch1/capture.cjs；VIEWPORT=844x390 换视口（缺省 1280x720）；BASE 缺省 8792。
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('/Users/zhangnu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const BASE=process.env.BASE||'http://127.0.0.1:8792';
const VIEWPORT=process.env.VIEWPORT||'1280x720',[VW,VH]=VIEWPORT.split('x').map(Number);
const OUT=path.join(__dirname,process.env.OUT||'before','frames');fs.mkdirSync(OUT,{recursive:true});
// [tag, active skill, evolution, passives, move input]
const ALL=[['sj_yujian','sj_yujian',null,{},null],['sj_yujian_flight','sj_yujian',null,{sj_flight:1},[-1,0]],['sj_jinghong','sj_jinghong',null,{},null],
 ['evo_wanjian','sj_yujian','evo_wanjian',{},null],['sj_wanjian','sj_wanjian',null,{},null],
 // 不改的技能：逐像素对比
 ['sj_arc','sj_arc',null,{},null],['sj_cross','sj_cross',null,{},null],['sj_moon','sj_moon',null,{},null],['sj_moon_triple','sj_moon_triple',null,{},null],['sj_formation','sj_formation',null,{},null]];
const TIMES=(process.env.TIMES?JSON.parse(process.env.TIMES):[.1,.25,.45,.7,1.1,1.5,1.9,2.2,2.6]);
(async()=>{
const browser=await chromium.launch({headless:true,executablePath:'/Users/zhangnu/Library/Caches/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-mac-arm64/chrome-headless-shell'});const errors=[],report={};
try{for(const [tag,skill,evo,passive,move] of (process.env.SKILLS?ALL.filter(r=>JSON.parse(process.env.SKILLS).includes(r[0])):ALL)){
 const page=await browser.newPage({viewport:{width:VW,height:VH}});page.on('pageerror',e=>errors.push(`${tag}: ${e.message}`));
 await page.goto(`${BASE}/cocos-pilot/build/web-mobile/index.html?ruleset=xianxia&tower=1&smoke=1`);
 await page.waitForFunction(()=>window.__towerTest?.host?.menu&&!window.__towerTest.host.host.assetLoading?.blocked,null,{timeout:120000});
 await page.evaluate(([skill,evo,passive])=>{const h=window.__towerTest.host;h.enterTraining();h.run.pause();const run=h.run,s=run.state,p=s.player,tpl=s.pending[0];
  s.loadout.active={[skill]:10};s.loadout.passive={...passive};s.loadout.evolutions=evo?[evo]:[];s.loadout.evolutionLevels=evo?{[evo]:1}:{};delete s.loadout.trainedSkills;
  s.cooldowns={[skill]:0,...(evo?{[evo]:0}:{})};s.casts=[];s.zones=[];s.effects=[];s.projectiles=[];p.x=0;p.y=0;p.hp=p.maxHp=1e6;p.invulnerableUntil=1e9;p.mana=p.maxMana=1e6;
  p.faceX=1;p.faceY=0;s.enemies=[[160,0],[110,-90],[230,60],[60,120],[-140,40],[300,-20]].map(([x,y],i)=>{const e=run._enemy({...tpl,id:'q'+i,x,y});e.hp=e.maxHp=1e8;e.moveSpeed=0;e.ai.readyAt=e.ai.graceUntil=e.ai.entryUntil=1e9;return e;});
  s.pending=[];s.reserved=[];window.__t0=null;h.draw();},[skill,evo,passive]);
 const step=()=>page.evaluate(move=>{const h=window.__towerTest.host,s=h.run.state;h.run.resume();if(move)h.run.setInput(move[0],move[1]);h.run.advance(1/60);h.run.pause();h.draw();
  if(window.__t0===null&&(s.casts.length||s.zones.some(z=>!z.hostile)||s.projectiles.some(q=>!q.hostile)))window.__t0=s.time;return window.__t0===null?null:s.time-window.__t0},move);
 let i=0;for(let n=0;n<400&&i<TIMES.length;n++){const t=await step();while(t!==null&&i<TIMES.length&&t>=TIMES[i]-1e-6){await page.waitForTimeout(60);await page.screenshot({path:path.join(OUT,`${tag}-${TIMES[i].toFixed(2)}.png`)});i++;}}
 report[tag]=i;await page.close();}
 assert.deepEqual(errors,[]);report.status='PASS';console.log('PASS',JSON.stringify(report));}
catch(e){report.status='FAIL';report.error=String(e);throw e}
finally{fs.writeFileSync(path.join(OUT,'..','report.json'),JSON.stringify({base:BASE,viewport:VIEWPORT,times:TIMES,...report,errors},null,2)+'\n');await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
