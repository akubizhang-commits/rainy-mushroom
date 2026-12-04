// 只下载 Sonniss GDC 包里选中的音效文件（不下整个 zip）：
// 用真实 Chrome 窗口过 Cloudflare 校验，在 downloads.sonniss.com 同源页面里用 HTTP Range 读取 zip 中央目录，
// 再只取选中文件的数据块，在本地解压。选中列表：sel.json（{zipUrl:[[library,filename],...]}）。
// 授权：#GameAudioGDC，可商用、免署名；禁止原样再分发和 AI 训练，所以 sonniss/ 原始文件不进 git。
const fs=require('fs'),path=require('path'),zlib=require('zlib');
const {chromium}=require('/Users/zhangnu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const DIR=__dirname,OUT=path.join(DIR,'sonniss'),SEL=JSON.parse(fs.readFileSync(path.join(DIR,'sel.json'),'utf8'));
const safe=s=>s.replace(/[\/:*?"<>|]/g,'_').trim();
(async()=>{
 // 用普通 Chrome（独立临时配置、远程调试端口）而不是自动化启动，避免人机验证循环；用户在窗口里勾一次验证。
 const {spawn}=require('child_process');
 spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--remote-debugging-port=9333','--user-data-dir=/tmp/sonniss-chrome','--no-first-run','--no-default-browser-check',
  'https://downloads.sonniss.com/Sonniss.com%20-%20GDC%20-%20Game%20Audio%20Bundle%203of5.zip'],{detached:true,stdio:'ignore'}).unref();
 let b;for(let i=0;i<30&&!b;i++){await new Promise(r=>setTimeout(r,1000));b=await chromium.connectOverCDP('http://127.0.0.1:9333').catch(()=>null)}
 const ctx=b.contexts()[0];const p=await ctx.newPage();
 const probe='https://downloads.sonniss.com/Sonniss.com%20-%20GDC%20-%20Game%20Audio%20Bundle%203of5.zip';
 console.log('WAITING: 请在 Chrome 窗口里完成人机验证');
 for(let i=0;;i++){
  if(i>400)throw new Error('timed out waiting for verification');
  await p.goto('https://downloads.sonniss.com/robots.txt',{waitUntil:'domcontentloaded',timeout:20000}).catch(()=>{});
  const st=await p.evaluate(async u=>{try{return (await fetch(u,{headers:{Range:'bytes=0-3'}})).status}catch(e){return 0}},probe).catch(()=>0);
  if(st===206){console.log('verified');break}
  await new Promise(r=>setTimeout(r,3000));
 }
 const range=async(u,s,e)=>{for(let t=0;;t++){try{return await range1(u,s,e)}catch(err){
  if(t>=8)throw err;console.log('retry',t+1,String(err.message).slice(0,80));
  await new Promise(r=>setTimeout(r,3000+t*2000));await p.goto('https://downloads.sonniss.com/robots.txt',{waitUntil:'domcontentloaded',timeout:20000}).catch(()=>{})}}};
 const range1=async(u,s,e)=>{
  const r=await p.evaluate(async({u,s,e})=>{
   const r=await fetch(u,{headers:{Range:`bytes=${s}-${e}`}});const a=new Uint8Array(await r.arrayBuffer());
   let bin='';for(let i=0;i<a.length;i+=0x8000)bin+=String.fromCharCode.apply(null,a.subarray(i,i+0x8000));
   return {status:r.status,cr:r.headers.get('content-range'),b64:btoa(bin)};
  },{u,s,e});
  if(r.status!==206)throw new Error(`${u} range ${s}-${e}: HTTP ${r.status}`);
  return {buf:Buffer.from(r.b64,'base64'),total:Number((r.cr||'').split('/')[1])};
 };
 const big=async(u,s,len)=>{const parts=[];for(let o=0;o<len;o+=8<<20)parts.push((await range(u,s+o,s+Math.min(len,o+(8<<20))-1)).buf);return Buffer.concat(parts)};
 const manifest=[];
 const prev=fs.existsSync(path.join(DIR,'sonniss-manifest.json'))?JSON.parse(fs.readFileSync(path.join(DIR,'sonniss-manifest.json'),'utf8')):[];manifest.push(...prev.filter(m=>m.bytes));
 for(const [u,files] of Object.entries(SEL)){
  if(/GDC2026/.test(u))continue;console.log('zip',u);const total=(await range(u,0,0)).total,tailLen=Math.min(total,1<<20),tail=(await range(u,total-tailLen,total-1)).buf;
  const eocd=tail.lastIndexOf(Buffer.from([0x50,0x4b,0x05,0x06]));if(eocd<0)throw new Error('no EOCD '+u);
  let cdSize=tail.readUInt32LE(eocd+12),cdOff=tail.readUInt32LE(eocd+16);
  if(cdOff===0xffffffff||cdSize===0xffffffff){
   const loc=tail.lastIndexOf(Buffer.from([0x50,0x4b,0x06,0x07]));const z64=Number(tail.readBigUInt64LE(loc+8));
   const rec=(await range(u,z64,z64+55)).buf;cdSize=Number(rec.readBigUInt64LE(40));cdOff=Number(rec.readBigUInt64LE(48));
  }
  const cd=await big(u,cdOff,cdSize),entries=new Map();
  for(let i=0;i+46<=cd.length&&cd.readUInt32LE(i)===0x02014b50;){
   const n=cd.readUInt16LE(i+28),x=cd.readUInt16LE(i+30),c=cd.readUInt16LE(i+32);
   let csize=cd.readUInt32LE(i+20),usize=cd.readUInt32LE(i+24),off=cd.readUInt32LE(i+42);
   const name=cd.slice(i+46,i+46+n).toString((cd.readUInt16LE(i+8)&0x800)?'utf8':'latin1');
   for(let j=i+46+n;j<i+46+n+x;){const id=cd.readUInt16LE(j),sz=cd.readUInt16LE(j+2);let k=j+4;
    if(id===1){if(usize===0xffffffff){usize=Number(cd.readBigUInt64LE(k));k+=8}if(csize===0xffffffff){csize=Number(cd.readBigUInt64LE(k));k+=8}if(off===0xffffffff){off=Number(cd.readBigUInt64LE(k))}}
    j+=4+sz}
   entries.set(path.basename(name),{name,method:cd.readUInt16LE(i+10),csize,usize,off});i+=46+n+x+c;
  }
  for(const [lib,file] of files){
   if(manifest.some(m=>m.file===file&&m.bytes))continue;
   const e=entries.get(file)||[...entries.values()].find(v=>v.name.endsWith(file));
   const dest=path.join(OUT,safe(lib),safe(file));
   if(!e){console.log('NOT FOUND',file);manifest.push({lib,file,zip:u,error:'not found'});continue}
   if(fs.existsSync(dest)&&fs.statSync(dest).size===e.usize){manifest.push({lib,file,zip:u,entry:e.name,bytes:e.usize});continue}
   const h=(await range(u,e.off,e.off+29)).buf,start=e.off+30+h.readUInt16LE(26)+h.readUInt16LE(28);
   const raw=await big(u,start,e.csize),data=e.method===8?zlib.inflateRawSync(raw):raw;
   if(data.length!==e.usize)throw new Error('size mismatch '+file);
   fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,data);
   manifest.push({lib,file,zip:u,entry:e.name,bytes:data.length});fs.writeFileSync(path.join(DIR,'sonniss-manifest.json'),JSON.stringify(manifest,null,1));console.log('ok',lib,'|',file);
  }
 }
 fs.writeFileSync(path.join(DIR,'sonniss-manifest.json'),JSON.stringify(manifest,null,1));
 await p.close();await b.close();console.log('DONE');
})().catch(e=>{console.error(e);process.exitCode=1});
