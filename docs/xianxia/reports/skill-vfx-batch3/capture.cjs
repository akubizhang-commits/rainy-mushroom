// 2026-12 剑修技能水墨统一 第三批（点睛与收尾：一剑开天朱砂、剑罡爆裂/分光连斩墨白飞溅、剑破虚空裂隙、补拍普攻与蚀骨剑意）：
// 复制自 ../skill-vfx-batch2/capture.cjs，改了 tag 列表与时刻；skill 为 null 时不装主动功法，只靠普攻（basic_swing 也算起点）。
// 蚀骨剑意（sj_mark）是 1 级上限的被动，审计脚本按 2 级装会报 Invalid growth sj_mark rank，这里按 1 级装。
// 真实 web 构建，演武场，按施放后固定时刻截图。
// 用法：OUT=before node docs/xianxia/reports/skill-vfx-batch3/capture.cjs；VIEWPORT=844x390 换视口（缺省 1280x720）；BASE 缺省 8792。
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('/Users/zhangnu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const BASE=process.env.BASE||'http://127.0.0.1:8792';
const VIEWPORT=process.env.VIEWPORT||'1280x720',[VW,VH]=VIEWPORT.split('x').map(Number);
const OUT=path.join(__dirname,process.env.OUT||'before','frames');fs.mkdirSync(OUT,{recursive:true});
// [tag, active skill, evolution, passives, move input]
const ALL=[['evo_tiandi','sj_line','evo_tiandi',{},null],['sj_line','sj_line',null,{},null],['sj_shadow','sj_shadow',null,{},null],['sj_gate','sj_cross',null,{sj_gate:2},null],
 ['basic',null,null,{},null],['sj_mark',null,null,{sj_mark:1},null],
 // 不改的技能：逐像素对比
 ['sj_arc','sj_arc',null,{},null],['sj_cross','sj_cross',null,{},null],['sj_moon','sj_moon',null,{},null],['sj_moon_triple','sj_moon_triple',null,{},null],['sj_formation','sj_formation',null,{},null]];
const TIMES=(process.env.TIMES?JSON.parse(process.env.TIMES):[.1,.25,.35,.45,.55,.7,.9,1.1,1.5,1.9,2.2,2.6]);
(async()=>{
const browser=await chromium.launch({headless:true,executablePath:'/Users/zhangnu/Library/Caches/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-mac-arm64/chrome-headless-shell'});const errors=[],report={};
try{for(const [tag,skill,evo,passive,move,arena] of (process.env.SKILLS?ALL.filter(r=>JSON.parse(process.env.SKILLS).includes(r[0])):ALL)){
 const page=await browser.newPage({viewport:{width:VW,height:VH}});page.on('pageerror',e=>errors.push(`${tag}: ${e.message}`));
 await page.goto(`${BASE}/cocos-pilot/build/web-mobile/index.html?ruleset=xianxia&tower=1&smoke=1`);
 await page.waitForFunction(()=>window.__towerTest?.host?.menu&&!window.__towerTest.host.host.assetLoading?.blocked,null,{timeout:120000});
 await page.evaluate(([skill,evo,passive,arena])=>{const h=window.__towerTest.host;h.enterTraining();h.run.pause();const run=h.run,s=run.state,p=s.player,tpl=s.pending[0];if(arena)s.arenaVersion=arena;
  s.loadout.active=skill?{[skill]:10}:{};s.loadout.passive={...passive};s.loadout.evolutions=evo?[evo]:[];s.loadout.evolutionLevels=evo?{[evo]:1}:{};delete s.loadout.trainedSkills;
  s.cooldowns={...(skill?{[skill]:0}:{}),...(evo?{[evo]:0}:{})};s.casts=[];s.zones=[];s.effects=[];s.projectiles=[];p.x=0;p.y=0;p.hp=p.maxHp=1e6;p.invulnerableUntil=1e9;p.mana=p.maxMana=1e6;
  p.faceX=1;p.faceY=0;s.enemies=[[160,0],[110,-90],[230,60],[60,120],[-140,40],[300,-20]].map(([x,y],i)=>{const e=run._enemy({...tpl,id:'q'+i,x,y});e.hp=e.maxHp=1e8;e.moveSpeed=0;e.ai.readyAt=e.ai.graceUntil=e.ai.entryUntil=1e9;return e;});
  s.pending=[];s.reserved=[];window.__t0=null;h.draw();},[skill,evo,passive,arena]);
 const step=()=>page.evaluate(move=>{const h=window.__towerTest.host,s=h.run.state;h.run.resume();if(move)h.run.setInput(move[0],move[1]);h.run.advance(1/60);h.run.pause();h.draw();
  if(window.__t0===null&&(s.casts.length||s.zones.some(z=>!z.hostile)||s.projectiles.some(q=>!q.hostile)||s.effects.some(e=>e.kind==='basic_swing')))window.__t0=s.time;return window.__t0===null?null:s.time-window.__t0},move);
 let i=0;for(let n=0;n<400&&i<TIMES.length;n++){const t=await step();while(t!==null&&i<TIMES.length&&t>=TIMES[i]-1e-6){await page.waitForTimeout(60);await page.screenshot({path:path.join(OUT,`${tag}-${TIMES[i].toFixed(2)}.png`)});i++;}}
 report[tag]=i;await page.close();}
 assert.deepEqual(errors,[]);report.status='PASS';console.log('PASS',JSON.stringify(report));}
catch(e){report.status='FAIL';report.error=String(e);throw e}
finally{fs.writeFileSync(path.join(OUT,'..','report.json'),JSON.stringify({base:BASE,viewport:VIEWPORT,times:TIMES,...report,errors},null,2)+'\n');await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
