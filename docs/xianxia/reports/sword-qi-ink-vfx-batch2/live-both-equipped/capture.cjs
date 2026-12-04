const {chromium}=require('/Users/zhangnu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const port=process.env.PORT||'8768';
(async()=>{const b=await chromium.launch({headless:true,executablePath:'/Users/zhangnu/Library/Caches/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-mac-arm64/chrome-headless-shell'});
const page=await b.newPage({viewport:{width:1280,height:720}});const errs=[];page.on('pageerror',e=>errs.push(e.message));page.on('response',r=>{if(r.status()>=400)errs.push(r.status()+' '+r.url())});
await page.goto(`http://127.0.0.1:${port}/cocos-pilot/build/web-mobile/index.html?ruleset=xianxia&tower=1&smoke=1`);
await page.waitForFunction(()=>window.__towerTest?.host?.menu&&!window.__towerTest.host.host.assetLoading?.blocked,null,{timeout:120000});
await page.evaluate(()=>{const h=window.__towerTest.host,st=JSON.parse(JSON.stringify(h.store.state));st.skills={sj_line:10};st.evolutionRanks={...st.evolutionRanks,evo_tiandi:1};h.store._state=st;h.enterTraining();
 window.__seen={};window.__shot=[];setInterval(()=>{const s=h.run?.state;if(!s)return;for(const e of s.effects){if(['line','tiandi','tiandi_windup'].includes(e.kind)&&!window.__seen[e.id]){window.__seen[e.id]=e.kind;window.__shot.push(e.kind)}}window.__t=s.time;window.__phase=s.phase;window.__cd=JSON.stringify(s.cooldowns);window.__la=JSON.stringify(s.loadout.active)+JSON.stringify(s.loadout.evolutions)},16)});
const shots={};for(let k=0;k<400;k++){await page.waitForTimeout(100);const q=await page.evaluate(()=>window.__shot.splice(0));for(const kind of q){if((shots[kind]||0)<2){shots[kind]=(shots[kind]||0)+1;await page.waitForTimeout(kind==='tiandi_windup'?150:120);await page.screenshot({path:`/tmp/rt/${port}-${kind}-${shots[kind]}.png`});}}
 if((shots.line||0)>=1&&(shots.tiandi||0)>=2)break}
console.log(JSON.stringify(await page.evaluate(()=>({seen:Object.values(window.__seen).reduce((a,k)=>(a[k]=(a[k]||0)+1,a),{}),t:window.__t,phase:window.__phase,cd:window.__cd,la:window.__la}))),JSON.stringify(shots),JSON.stringify(errs));await b.close();})();
