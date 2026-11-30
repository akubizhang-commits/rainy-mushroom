// 2026-11-14 青莲剑阵 option 2 look check: a friendly qinglian zone is placed on the paused training run and drawn at
// several ages (entry, round flash, mid round, fade). Screenshots only; storage must stay unchanged.
// Headless training has no floor texture, so drawTowerArena paints an opaque fallback over the 青莲 layer (index 1);
// for the shots only, the layer is moved just above that fallback, as it reads over the floor art in the real game.
const fs=require('node:fs'),path=require('node:path'),{createServer}=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('/Users/zhangnu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const ROOT=path.resolve(__dirname,'../..'),OUT=path.join(__dirname,'game-review');fs.mkdirSync(OUT,{recursive:true});
(async()=>{const server=createServer((req,res)=>{const f=path.resolve(ROOT,'.'+new URL(req.url,'http://localhost').pathname);if(!f.startsWith(ROOT+path.sep)){res.writeHead(403).end();return;}fs.readFile(f,(e,b)=>{if(e){res.writeHead(404).end();return;}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.json':'application/json','.png':'image/png','.css':'text/css','.wasm':'application/wasm'})[path.extname(f)]||'application/octet-stream');res.end(b)})});await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({headless:true,executablePath:'/Users/zhangnu/Library/Caches/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-mac-arm64/chrome-headless-shell'});const errors=[];
try{for(const viewport of [{width:1280,height:720},{width:844,height:390}]){const page=await browser.newPage({viewport});page.on('pageerror',e=>errors.push(e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/cocos-pilot/build/web-mobile/index.html?ruleset=xianxia&tower=1&smoke=1`);
await page.waitForFunction(()=>window.__towerTest?.host?.menu&&!window.__towerTest.host.host.assetLoading?.blocked,null,{timeout:120000});const storage=await page.evaluate(()=>JSON.stringify(localStorage));
await page.evaluate(()=>{const h=window.__towerTest.host;h.enterTraining();h.run.pause();const s=h.run.state;s.time=10;s.enemies=[];s.pending=[];s.effects=[];s.player.x=0;s.player.y=0;s.zones=[{id:'ql-review',kind:'qinglian',x:0,y:0,startedAt:10,expiresAt:14,hostile:false}];h.camera={x:0,y:0};const L=h.qinglianLayer;L.setSiblingIndex(L.parent.children.indexOf(h.world.node));h.draw();});
await page.waitForFunction(()=>{const h=window.__towerTest.host;h.run.state.time=11.5;h.draw();return h.qinglianArt?.frame&&h.qinglianArt.bindings.size===1},null,{timeout:60000});
for(const age of [.2,1,1.5,2.6,3.8]){await page.evaluate(a=>{const h=window.__towerTest.host;h.run.state.time=10+a;h.draw();},age);await page.waitForTimeout(120);await page.screenshot({path:path.join(OUT,`qinglian-${viewport.width}-${age}.png`)});}
assert.equal(await page.evaluate(()=>JSON.stringify(localStorage)),storage);await page.close();}
assert.deepEqual(errors,[]);console.log('PASS shots');}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1});
