// 2026 包（第1、2卷）走 Sonniss 官方页面给出的 Google Drive 镜像；Drive 支持 Range，只取选中文件。
const fs=require('fs'),path=require('path'),zlib=require('zlib');
const DIR=__dirname,OUT=path.join(DIR,'sonniss'),SEL=JSON.parse(fs.readFileSync(path.join(DIR,'sel.json'),'utf8'));
const DRIVE={'1':'1ndDWhCoq0NgkrJH6ku5MSA65zinEby9r','2':'1s9GAn7KBS4jr4NlF_ggTYDrXySCg6HXS'};
const safe=s=>s.replace(/[\/:*?"<>|]/g,'_').trim();
(async()=>{
 const manifest=[];
 for(const [u,files] of Object.entries(SEL)){
  const m=u.match(/GDC2026-GameAudioBundle(\d)of5/);if(!m)continue;
  const id=DRIVE[m[1]],page=await (await fetch(`https://drive.usercontent.google.com/download?id=${id}&export=download`)).text();
  const name=(page.match(/GameAudioBundle\dof5\.zip/)||[])[0],uuid=(page.match(/name="uuid" value="([^"]+)"/)||[])[1];
  if(name!==`GameAudioBundle${m[1]}of5.zip`.replace(/^/,'').slice(0)&&!page.includes(`Bundle${m[1]}of5`))throw new Error('drive file mismatch '+id+' '+name);
  const url=`https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t&uuid=${uuid}`;
  const range=async(s,e)=>{const r=await fetch(url,{headers:{Range:`bytes=${s}-${e}`}});if(r.status!==206)throw new Error('HTTP '+r.status);return {buf:Buffer.from(await r.arrayBuffer()),total:Number(r.headers.get('content-range').split('/')[1])}};
  const total=(await range(0,0)).total,tail=(await range(total-(1<<20),total-1)).buf;
  const eocd=tail.lastIndexOf(Buffer.from([0x50,0x4b,0x05,0x06]));let cdSize=tail.readUInt32LE(eocd+12),cdOff=tail.readUInt32LE(eocd+16);
  if(cdOff===0xffffffff||cdSize===0xffffffff){const loc=tail.lastIndexOf(Buffer.from([0x50,0x4b,0x06,0x07]));const z=Number(tail.readBigUInt64LE(loc+8));const rec=(await range(z,z+55)).buf;cdSize=Number(rec.readBigUInt64LE(40));cdOff=Number(rec.readBigUInt64LE(48))}
  const cd=(await range(cdOff,cdOff+cdSize-1)).buf,entries=[];
  for(let i=0;i+46<=cd.length&&cd.readUInt32LE(i)===0x02014b50;){
   const n=cd.readUInt16LE(i+28),x=cd.readUInt16LE(i+30),c=cd.readUInt16LE(i+32);let cs=cd.readUInt32LE(i+20),us=cd.readUInt32LE(i+24),off=cd.readUInt32LE(i+42);
   for(let j=i+46+n;j<i+46+n+x;){const t=cd.readUInt16LE(j),sz=cd.readUInt16LE(j+2);let k=j+4;if(t===1){if(us===0xffffffff){us=Number(cd.readBigUInt64LE(k));k+=8}if(cs===0xffffffff){cs=Number(cd.readBigUInt64LE(k));k+=8}if(off===0xffffffff)off=Number(cd.readBigUInt64LE(k))}j+=4+sz}
   entries.push({name:cd.slice(i+46,i+46+n).toString('utf8'),method:cd.readUInt16LE(i+10),cs,us,off});i+=46+n+x+c}
  for(const [lib,file] of files){
   const e=entries.find(v=>path.basename(v.name)===file);if(!e){console.log('NOT FOUND',file);continue}
   const h=(await range(e.off,e.off+29)).buf,st=e.off+30+h.readUInt16LE(26)+h.readUInt16LE(28);
   const raw=(await range(st,st+e.cs-1)).buf,data=e.method===8?zlib.inflateRawSync(raw):raw;if(data.length!==e.us)throw new Error('size '+file);
   const dest=path.join(OUT,safe(lib),safe(file));fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,data);
   manifest.push({lib,file,source:'drive mirror part '+m[1],entry:e.name,bytes:data.length});console.log('ok',lib,'|',file);
  }
 }
 fs.writeFileSync(path.join(DIR,'sonniss-manifest.json'),JSON.stringify(manifest,null,1));
})().catch(e=>{console.error(e);process.exitCode=1});
