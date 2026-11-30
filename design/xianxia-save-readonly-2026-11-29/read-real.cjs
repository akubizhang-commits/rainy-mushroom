// Read only this game's save key from a copy of the user's Chrome localStorage (no page script runs: about:blank-like static page).
const {chromium}=require('/Users/zhangnu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs');
(async()=>{const ctx=await chromium.launchPersistentContext(__dirname+'/profile-copy',{headless:true,executablePath:'/Users/zhangnu/Library/Caches/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-mac-arm64/chrome-headless-shell'});
const page=await ctx.newPage();await page.route('**/*',r=>r.fulfill({status:200,contentType:'text/html',body:'<html></html>'}));await page.goto('http://127.0.0.1:8767/x');
const out=await page.evaluate(()=>{const o={};for(const k of Object.keys(localStorage))if(k.startsWith('xianxia'))o[k]=localStorage.getItem(k);return o});
fs.writeFileSync(__dirname+'/real-save.json',JSON.stringify(out,null,1));console.log(Object.entries(out).map(([k,v])=>{let s;try{s=JSON.parse(v).schema}catch{};return k+' len='+v.length+' schema='+s}).join('\n'));
await ctx.close();})();
