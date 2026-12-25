import {mkdirSync,readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
const origin='https://trustlaunch.pages.dev', out='../docs/evidence/phase3-high2/';
mkdirSync(out,{recursive:true});
const paths=['index.html','historical/sepolia-v1.json',...readdirSync('dist/assets').filter(x=>/\.(js|css)$/.test(x)).map(x=>'assets/'+x)];
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const results=await Promise.all(paths.map(async path=>{
 const response=await fetch(origin+'/'+(path==='index.html'?'':path),{headers:{'Cache-Control':'no-cache'},signal:AbortSignal.timeout(20000)});
 if(!response.ok)throw Error(path+' HTTP '+response.status);
 const bytes=Buffer.from(await response.arrayBuffer()); const local=readFileSync('dist/'+path);
 if(!bytes.equals(local))throw Error('Public/local mismatch: '+path);
 if(path==='index.html')writeFileSync(out+'production.html',bytes);
 return {path,status:response.status,sha256:digest(bytes),cacheControl:response.headers.get('cache-control'),cfCacheStatus:response.headers.get('cf-cache-status')};
}));
writeFileSync(out+'public-assets.json',JSON.stringify({status:'PASS',origin,observedAtUTC:new Date().toISOString(),results},null,2)+'\n');
console.log('PASS: '+results.length+' public HTML/JS/CSS/snapshot files exactly match validated build');
