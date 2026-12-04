const {chromium}=require('/Users/zhangnu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs');const KEY='xianxia.sect-tower.campaign.v1';
(async()=>{const b=await chromium.launch({headless:true,executablePath:'/Users/zhangnu/Library/Caches/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-mac-arm64/chrome-headless-shell'});
for(const src of [8767]){const saved=JSON.parse(fs.readFileSync(`${__dirname}/save-${src}.json`));
const ctx=await b.newContext({viewport:{width:1280,height:720}});
await ctx.addInitScript(([k,v])=>{if(!sessionStorage.getItem('seeded')){localStorage.setItem(k,v);sessionStorage.setItem('seeded','1')}},[KEY,saved[KEY]]);
const page=await ctx.newPage();const errs=[];page.on('pageerror',e=>errs.push(e.message));
const read=()=>page.evaluate(k=>{const v=localStorage.getItem(k);const r=JSON.parse(v);return {schema:r.schema,len:v.length,raw:v}},KEY);
const URL='http://127.0.0.1:8768/cocos-pilot/build/web-mobile/index.html?ruleset=xianxia&tower=1';
const ready=()=>page.waitForTimeout(12000);
await page.goto(URL);await ready();await page.waitForTimeout(1500);const first=await read();await page.screenshot({path:`${__dirname}/shots/from${src}-first.png`});
// write once (enter and leave training is in-memory; use a real persisted action)
await page.reload();await ready();await page.waitForTimeout(1500);const second=await read();await page.screenshot({path:`${__dirname}/shots/from${src}-reload.png`});
console.log(JSON.stringify({seededFrom:src,seededSchema:JSON.parse(saved[KEY]).schema,first:{schema:first.schema,len:first.len},second:{schema:second.schema,len:second.len},changed:(()=>{const a=JSON.parse(JSON.parse(first.raw).data),c=JSON.parse(JSON.parse(second.raw).data);return Object.keys(c).filter(k=>JSON.stringify(a[k])!==JSON.stringify(c[k])).map(k=>k+":"+JSON.stringify(a[k])+"->"+JSON.stringify(c[k]))})(),errs}));await ctx.close();}
await b.close();})().catch(e=>{console.error(e);process.exitCode=1});
