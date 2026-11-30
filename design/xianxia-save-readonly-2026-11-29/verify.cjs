// Load the real preview with a copy of the user's schema-96 save (the one that showed 存档无法读写) and check it
// resets to a writable schema-97 save that survives a reload. Uses a throwaway browser context, not the user's Chrome.
const {chromium}=require('/Users/zhangnu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
const KEY='xianxia.sect-tower.campaign.v1',saved=JSON.parse(fs.readFileSync(__dirname+'/real-save.json'));
const URL='http://127.0.0.1:8767/cocos-pilot/build/web-mobile/index.html?ruleset=xianxia&tower=1';
(async()=>{const b=await chromium.launch({headless:true,executablePath:'/Users/zhangnu/Library/Caches/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-mac-arm64/chrome-headless-shell'});
const ctx=await b.newContext({viewport:{width:1280,height:720}});
await ctx.addInitScript(([k,v])=>{if(!sessionStorage.getItem('seeded')){localStorage.setItem(k,v);sessionStorage.setItem('seeded','1')}},[KEY,saved[KEY]]);
const page=await ctx.newPage();const errs=[];page.on('pageerror',e=>errs.push(e.message));
const read=()=>page.evaluate(k=>{const r=JSON.parse(localStorage.getItem(k));return {schema:r.schema,len:localStorage.getItem(k).length}},KEY);
await page.goto(URL);await page.waitForTimeout(12000);const first=await read();await page.screenshot({path:__dirname+'/after-fix-first.png'});
await page.reload();await page.waitForTimeout(12000);const second=await read();await page.screenshot({path:__dirname+'/after-fix-reload.png'});
console.log(JSON.stringify({seededSchema:JSON.parse(saved[KEY]).schema,first,second,errs}));
assert.equal(first.schema,97);assert.equal(second.schema,97);assert.deepEqual(errs,[]);console.log('PASS');await b.close();})().catch(e=>{console.error(e);process.exitCode=1});
