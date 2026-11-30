// Reproduce "存档无法读写" on the real preview (no smoke switch, so the real localStorage adapter is used).
const {chromium}=require('/Users/zhangnu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const URL=process.argv[2]||'http://127.0.0.1:8767/cocos-pilot/build/web-mobile/index.html?ruleset=xianxia&tower=1';
(async()=>{const b=await chromium.launch({headless:true,executablePath:'/Users/zhangnu/Library/Caches/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-mac-arm64/chrome-headless-shell'});
const ctx=await b.newContext({viewport:{width:1280,height:720}});const page=await ctx.newPage();const errs=[];page.on('pageerror',e=>errs.push(e.message));page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')errs.push(m.text().slice(0,200))});
const probe=async tag=>{await page.waitForTimeout(12000);await page.screenshot({path:__dirname+`/${tag}.png`});
 console.log(tag,JSON.stringify(await page.evaluate(()=>Object.fromEntries(Object.keys(localStorage).map(k=>{const v=localStorage.getItem(k);let s=null;try{s=JSON.parse(v).schema}catch{};return [k,{len:v.length,schema:s}]})))))};
await page.goto(URL);await probe('first');await page.reload();await probe('reload');console.log('errors',errs.slice(0,8));await b.close();})();
