const {chromium}=require('/Users/zhangnu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const PAIRS=[['sj_line','evo_tiandi'],['sj_formation','evo_sixiang'],['sj_yujian','evo_wanjian']];
(async()=>{const b=await chromium.launch({headless:true,executablePath:'/Users/zhangnu/Library/Caches/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-mac-arm64/chrome-headless-shell'});
for(const [parent,evo] of PAIRS){const page=await b.newPage({viewport:{width:1280,height:720}});const errs=[];page.on('pageerror',e=>errs.push(e.message));
await page.goto(`http://127.0.0.1:8768/cocos-pilot/build/web-mobile/index.html?ruleset=xianxia&tower=1&smoke=1`);
await page.waitForFunction(()=>window.__towerTest?.host?.menu&&!window.__towerTest.host.host.assetLoading?.blocked,null,{timeout:120000});
await page.evaluate(([parent,evo])=>{const h=window.__towerTest.host,st=JSON.parse(JSON.stringify(h.store.state));st.xp=14400;st.skills={[parent]:10};st.evolutionRanks={...st.evolutionRanks,[evo]:1};h.store._state=st;h.enterTraining();
 window.__n={};window.__q=[];const seen=new Set();setInterval(()=>{const s=h.run?.state;if(!s)return;for(const c of s.casts){const k='cast:'+(c.formId||c.skill)+'@'+c.startedAt.toFixed(2);if(!seen.has(k)){seen.add(k);const f=c.formId||c.skill;window.__n[f]=(window.__n[f]||0)+1;window.__q.push(f)}}
 for(const z of s.zones){if(z.hostile)continue;const k='zone:'+z.id;if(!seen.has(k)){seen.add(k);window.__n['zone:'+z.formId]=(window.__n['zone:'+z.formId]||0)+1}}window.__la=JSON.stringify(s.loadout.active)+JSON.stringify(s.loadout.evolutions)},16)},[parent,evo]);
const shots={};const t0=Date.now();while(Date.now()-t0<25000){await page.waitForTimeout(100);const q=await page.evaluate(()=>window.__q.splice(0));for(const f of q)if(f===evo&&!shots[f]){shots[f]=1;await page.waitForTimeout(evo==='evo_sixiang'?1200:evo==='evo_wanjian'?900:500);await page.screenshot({path:`/tmp/rt3/${evo}.png`})}
 const n=await page.evaluate(()=>window.__n);if((n[parent]||0)>=1&&(n[evo]||0)>=2)break}
console.log(parent,evo,JSON.stringify(await page.evaluate(()=>({n:window.__n,la:window.__la}))),JSON.stringify(errs));await page.close();}await b.close();})();
