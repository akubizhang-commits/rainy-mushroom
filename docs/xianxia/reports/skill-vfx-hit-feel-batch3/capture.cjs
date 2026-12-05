// 2026-12-05 打击感精修第三批：复制自 ../skill-vfx-hit-feel-batch2/capture.cjs。新增 NOSTOP=1：页面里把 hitImpact.frozen 换成恒 false，
// 拍出“没有顿帧”的同一构建作对照（其余代码与第二批相同）。
// 第一批原注释：打击感精修第一批 after 截图：复制自 ../skill-vfx-hit-feel-audit/capture.cjs，未改逻辑（before 用审计的 frames-*）。
// 原注释：2026-12 技能效果与打击感精修 审计：真实 web 构建，演武场，每个技能单独施放。
// 复制自 ../skill-vfx-batch3/capture.cjs，扩展为两遍：
//  第一遍（不截图）逐帧记录命中时间线：每次正伤害命中的时刻（revealAt/startedAt）、段数、档位、
//   怪物定格（hitImpact.holds）、镜头偏移（相机相对人物的位移，含一剑开天/万剑归宗/剑罡爆裂自带震动）、
//   受击位移（hitArt.bodies）、命中闪光节点数、伤害数字标签数、实际播放的音效（包装 AudioSource）。
//  每帧在运行状态下绘制（挥剑音效只在 playing 时播放），绘制后再暂停。
//  第二遍按固定时刻截图，并额外截命中瞬间：首个命中的前 2 帧、当帧、+2 帧、+6 帧，末击当帧和 +2 帧。
// 只读：不改任何游戏状态以外的东西；命中数据写到 <OUT>/timeline/<tag>.json。
// 用法：OUT=frames-1280x720 node capture.cjs；VIEWPORT=844x390 OUT=frames-844x390；BASE 缺省 http://127.0.0.1:8795；SKILLS='["sj_arc"]' 只拍部分。
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('/Users/zhangnu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const BASE=process.env.BASE||'http://127.0.0.1:8795';
const VIEWPORT=process.env.VIEWPORT||'1280x720',[VW,VH]=VIEWPORT.split('x').map(Number);
const OUT=path.join(__dirname,process.env.OUT||`frames-${VIEWPORT}`);fs.mkdirSync(path.join(OUT,'timeline'),{recursive:true});
// [tag, active skill, evolution, passives, move input, extra cooldowns]
// 进阶 tag 把母技能冷却设为很大，只看进阶本身（进阶不替换母技能）。周天剑域是周天剑阵的升级形态，不另设冷却。
// 时间线缺省记录到施放后 9 秒（剑阵持续 8 秒以上，能拍到末击）；MAXT 可改。
const BIG=1e9;
const ALL=[['basic',null,null,{},null],['sj_mark',null,null,{sj_mark:1},null],
 ['sj_arc','sj_arc',null,{},null],['sj_moon','sj_moon',null,{},null],['sj_moon_triple','sj_moon_triple',null,{},null],['sj_cross','sj_cross',null,{},null],
 ['sj_line','sj_line',null,{},null],['evo_tiandi','sj_line','evo_tiandi',{},null,{sj_line:BIG}],['sj_gate','sj_cross',null,{sj_gate:2},null],
 ['sj_yujian','sj_yujian',null,{},null],['sj_yujian_flight','sj_yujian',null,{sj_flight:1},[-1,0]],['sj_shadow','sj_shadow',null,{},null],
 ['sj_jinghong','sj_jinghong',null,{},null],['evo_wanjian','sj_yujian','evo_wanjian',{},null,{sj_yujian:BIG}],
 ['sj_wanjian','sj_wanjian',null,{},null],['evo_wuwo','sj_wanjian','evo_wuwo',{},null],['sj_qinglian','sj_qinglian',null,{},null],
 ['sj_sancai','sj_sancai',null,{},null],['sj_formation','sj_formation',null,{},null],['evo_sixiang','sj_formation','evo_sixiang',{},null,{sj_formation:BIG}]];
const TIMES=(process.env.TIMES?JSON.parse(process.env.TIMES):[.1,.25,.4,.55,.7,.9,1.2,1.6,2.2,2.8]);
const DT=1/60,MAXT=+(process.env.MAXT||9);
const ROWS=process.env.SKILLS?ALL.filter(r=>JSON.parse(process.env.SKILLS).includes(r[0])):ALL;
async function open(browser,tag,[,skill,evo,passive,,extra]){
 const page=await browser.newPage({viewport:{width:VW,height:VH}});
 await page.goto(`${BASE}/cocos-pilot/build/web-mobile/index.html?ruleset=xianxia&tower=1&smoke=1`);
 await page.waitForFunction(()=>window.__towerTest?.host?.menu&&!window.__towerTest.host.host.assetLoading?.blocked,null,{timeout:120000});
 await page.evaluate(([skill,evo,passive,extra,nostop])=>{const h=window.__towerTest.host;h.enterTraining();h.run.pause();const run=h.run,s=run.state,p=s.player,tpl=s.pending[0];
  s.loadout.active=skill?{[skill]:10}:{};s.loadout.passive={...passive};s.loadout.evolutions=evo?[evo]:[];s.loadout.evolutionLevels=evo?{[evo]:1}:{};delete s.loadout.trainedSkills;
  s.cooldowns={...(skill?{[skill]:0}:{}),...(evo?{[evo]:0}:{}),...(extra||{})};s.casts=[];s.zones=[];s.effects=[];s.projectiles=[];p.x=0;p.y=0;p.hp=p.maxHp=1e6;p.invulnerableUntil=1e9;p.mana=p.maxMana=1e6;
  p.faceX=1;p.faceY=0;s.enemies=[[160,0],[110,-90],[230,60],[60,120],[-140,40],[300,-20]].map(([x,y],i)=>{const e=run._enemy({...tpl,id:'q'+i,x,y});e.hp=e.maxHp=1e8;e.moveSpeed=0;e.ai.readyAt=e.ai.graceUntil=e.ai.entryUntil=1e9;return e;});
  if(nostop)h.hitImpact.frozen=()=>false;
  // 顿帧：真实游戏里顿帧期间 phase 是 playing，update() 调 draw() 会直接返回。截图时模拟是暂停的，
  // 引擎每帧 update() 仍会以 paused 状态重画，盖掉顿住的画面；所以上一步被顿住时，截图等待期间也不重画。
  if(!h.__drawHeld){const d0=h.draw.bind(h);h.draw=function(){if(!window.__holdDraw)d0()};h.__drawHeld=1}window.__holdDraw=false;s.pending=[];s.reserved=[];window.__t0=null;window.__seen=new Set();window.__sounds=[];h.draw();
  // 包装 AudioSource：记录每次实际播放的音效（名字与模拟时刻）。
  const src=h.hitImpact.source;if(src&&!window.__audioPatched){const P=Object.getPrototypeOf(src);window.__audioPatched=1;
   const one=P.playOneShot,play=P.play;
   P.playOneShot=function(clip,v){window.__sounds.push({t:window.__towerTest.host.run.state.time,name:clip?.name,v:+(+v).toFixed(3),how:'oneShot'});return one.call(this,clip,v)};
   P.play=function(){window.__sounds.push({t:window.__towerTest.host.run.state.time,name:this.clip?.name,v:+(+this.volume).toFixed(3),how:'play'});return play.call(this)};}
 },[skill,evo,passive,extra,!!process.env.NOSTOP]);
 // 命中闪光贴图、音效是首次绘制时异步加载的；等加载完再开始，免得首个命中缺闪光。
 await page.waitForTimeout(1500);
 return page;
}
const step=(page,move)=>page.evaluate(([move,DT])=>{const h=window.__towerTest.host,s=h.run.state,p=s.player;h.run.resume();if(move)h.run.setInput(move[0],move[1]);h.run.advance(DT);const frozen=!!h.hitImpact.frozen?.(s);window.__holdDraw=false;h.draw();h.run.pause();window.__holdDraw=frozen;
 if(window.__t0===null&&(s.casts.length||s.zones.some(z=>!z.hostile)||s.projectiles.some(q=>!q.hostile)||s.effects.some(e=>e.kind==='basic_swing')))window.__t0=s.time;
 const t0=window.__t0,rel=v=>t0===null||!Number.isFinite(v)?null:+(v-t0).toFixed(4);
 const hits=[];for(const e of s.effects||[]){if(e?.kind!=='hit'||e.hostile||!(e.damage>0)||!e.id||window.__seen.has(e.id))continue;window.__seen.add(e.id);
  const m=e.impact??e.shadowImpact??{};hits.push({id:e.id,skill:m.skill??e.source,source:e.source,target:e.targetId,dmg:+e.damage.toFixed(1),crit:!!e.critical,
   pulse:m.pulseIndex,count:m.pulseCount,role:m.role,at:rel(e.revealAt??e.startedAt),started:rel(e.startedAt),reveal:rel(e.revealAt)})}
 const hi=h.hitImpact,art=h.hitArt,camX=h.camera.x-p.x,camY=h.camera.y-(p.y+(h.landscape?12:40));
 let body=0;for(const b of art.bodies.values())body=Math.max(body,Math.hypot(b.x,b.y));
 const holds=[...hi.holds.entries()].filter(([,v])=>s.time<v.until).map(([k])=>k);
 const flashes=(art.pool||[]).filter(a=>a.node?.active).length;
 const labels=(h.damageNumbers.pool||[]).filter(a=>a.node?.active).length;
 const sounds=window.__sounds.splice(0).map(x=>({...x,t:rel(x.t)}));
 const act=s.actions?.current;
 return {t:t0===null?null:+(s.time-t0).toFixed(4),hits,trauma:+hi.trauma.toFixed(3),cam:+Math.hypot(camX,camY).toFixed(2),body:+body.toFixed(2),
  poses:art.poses.map(q=>q.tier[0]+(q.terminal?'!':'')).join(''),frozen,holds:holds.length,flashes,labels,sounds,
  action:act?{skill:act.skill,startedAt:rel(act.startedAt),releaseAt:rel(act.releaseAt)}:null}},[move,DT]);
(async()=>{
const browser=await chromium.launch({headless:true,executablePath:'/Users/zhangnu/Library/Caches/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-mac-arm64/chrome-headless-shell'});const errors=[],report={};
try{for(const row of ROWS){const [tag,,,,move]=row;
 // 第一遍：时间线
 let page=await open(browser,tag,row);page.on('pageerror',e=>errors.push(`${tag}: ${e.message}`));
 const frames=[];for(let n=0;n<600;n++){const f=await step(page,move);if(f.t===null)continue;frames.push(f);if(f.t>=MAXT)break;}
 await page.close();
 // 命中瞬间截图以本技能命中为准；普攻会自动穿插，只有普攻/蚀骨剑意两个 tag 才看普攻命中。
 const all=frames.flatMap(f=>f.hits),own=all.filter(x=>x.skill!=='basic_attack'),hits=own.length&&!['basic','sj_mark'].includes(tag)?own:all,onsets=[...new Set(hits.map(x=>x.at).filter(Number.isFinite))].sort((a,b)=>a-b);
 const last=hits.filter(x=>x.pulse&&x.pulse===x.count&&x.count>1).map(x=>x.at).sort((a,b)=>b-a)[0];
 const shots=new Map(TIMES.map(t=>[t,`${t.toFixed(2)}`]));
 const snap=t=>Math.round(t/DT)*DT;
 if(onsets.length){const a=onsets[0];for(const [d,l] of [[-2,'hit1-m2f'],[0,'hit1-0f'],[2,'hit1-p2f'],[6,'hit1-p6f']])shots.set(+(a+d*DT).toFixed(4),l);}
 if(Number.isFinite(last)&&last!==onsets[0])for(const [d,l] of [[0,'last-0f'],[2,'last-p2f']])shots.set(+(last+d*DT).toFixed(4),l);
 fs.writeFileSync(path.join(OUT,'timeline',`${tag}.json`),JSON.stringify({tag,viewport:VIEWPORT,onsets,lastOnset:last??null,shots:Object.fromEntries([...shots].map(([t,l])=>[l,t])),frames},null,1)+'\n');
 // 第二遍：截图（与第一遍同一确定性模拟；顺带核对首个命中时刻一致）
 page=await open(browser,tag,row);page.on('pageerror',e=>errors.push(`${tag}: ${e.message}`));
 const want=[...shots.keys()].filter(t=>t>=0).sort((a,b)=>a-b);let i=0,firstHit=null;
 for(let n=0;n<600&&i<want.length;n++){const f=await step(page,move);if(f.t===null)continue;{const own=f.hits.filter(x=>hits.some(y=>y.id===x.id));if(firstHit===null&&own.length)firstHit=Math.min(...own.map(x=>x.at));}
  while(i<want.length&&f.t>=want[i]-1e-6){await page.waitForTimeout(60);await page.screenshot({path:path.join(OUT,`${tag}-${shots.get(want[i])}.png`)});i++;}}
 await page.close();
 report[tag]={shots:i,hits:hits.length,allHits:all.length,onsets:onsets.length,firstHit:onsets[0]??null,repeatFirstHit:firstHit,deterministic:onsets.length?Math.abs(firstHit-onsets[0])<1e-3:true};
 console.log(tag,JSON.stringify(report[tag]));}
 assert.deepEqual(errors,[]);report.status='PASS';console.log('PASS');}
catch(e){report.status='FAIL';report.error=String(e);throw e}
finally{fs.writeFileSync(path.join(OUT,'report.json'),JSON.stringify({base:BASE,viewport:VIEWPORT,times:TIMES,...report,errors},null,2)+'\n');await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
