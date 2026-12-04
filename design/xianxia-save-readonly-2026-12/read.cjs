const {chromium}=require('/Users/zhangnu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs');
(async()=>{const ctx=await chromium.launchPersistentContext(__dirname+'/profile',{headless:true,executablePath:'/Users/zhangnu/Library/Caches/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-mac-arm64/chrome-headless-shell'});
const page=await ctx.newPage();await page.route('**/*',r=>r.fulfill({status:200,contentType:'text/html',body:'<html></html>'}));
for(const port of [8767,8768]){await page.goto(`http://127.0.0.1:${port}/x`);
const out=await page.evaluate(()=>{const o={};for(const k of Object.keys(localStorage))if(k.startsWith('xianxia'))o[k]=localStorage.getItem(k);return o});
fs.writeFileSync(__dirname+`/save-${port}.json`,JSON.stringify(out));console.log(port,Object.entries(out).map(([k,v])=>{let s;try{s=JSON.parse(v).schema}catch{};return k+' len='+v.length+' schema='+s}).join(' | '));}
await ctx.close();})();
