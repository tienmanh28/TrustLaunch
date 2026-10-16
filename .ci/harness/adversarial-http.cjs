const {start,valid}=require('./http-lib.cjs'),assert=require('node:assert/strict'),http=require('node:http'),{writeFileSync,readFileSync}=require('node:fs'),{join}=require('node:path');
function upload(s,body){let responseResolve;const result=new Promise(resolve=>responseResolve=resolve);const req=http.request({hostname:'127.0.0.1',port:s.port,path:'/api/metadata',method:'POST',headers:{expect:'100-continue','content-type':'application/json','content-length':body.length},agent:false},res=>{let raw='';res.on('data',d=>raw+=d);res.on('end',()=>responseResolve({status:res.statusCode,raw,complete:true}));res.on('aborted',()=>responseResolve({aborted:true,status:res.statusCode,raw}));});const continued=new Promise(resolve=>req.once('continue',resolve));req.on('error',e=>responseResolve({error:e.message}));req.setTimeout(5000,()=>req.destroy(new Error('upload timeout')));req.flushHeaders();return {req,result,continued};}
(async()=>{const results=[];
 for(const mode of ['DELETE','WAL']){
  const s=await start(mode,false,true),cases=[];let finished=false;
  try{
   for(const fault of ['error-serializer','logger-throws','logger-and-serializer','error-writeHead']){
    writeFileSync(s.trace,'');s.setFault(fault);s.update('{bad');const r=await s.request();
    if(fault==='logger-throws'){assert.equal(r.status,500);assert.deepEqual(JSON.parse(r.raw),{error:'Internal server error'});}else assert(!r.complete,'fallback serializer/transport failure must abort, never finish empty 200');
    const events=readFileSync(s.trace,'utf8').trim().split('\n').filter(Boolean).map(JSON.parse);assert(events.length<=2,'no error handling loop');assert(events.filter(e=>e.event==='headers-committed').length<=1);
    s.setFault('none');s.update(valid);assert.equal((await s.request()).status,200);cases.push({case:fault,response:r,events,recovery:200});
   }
   for(const stage of ['cursor','count','page']){s.setFault('locked-'+stage);const r=await s.request();assert.equal(r.status,503);assert.deepEqual(Object.keys(JSON.parse(r.raw)),['error']);s.setFault('none');assert.equal((await s.request()).status,200);cases.push({case:'native-SQLITE_LOCKED-delivery',stage,status:r.status});}
   s.setFault('locked-shared');writeFileSync(s.trace,'');const extended=await s.request();assert.equal(extended.status,503);const native=readFileSync(s.trace,'utf8').trim().split('\n').map(JSON.parse).find(e=>e.event==='native-extended-lock');assert.equal(native.code,'SQLITE_LOCKED_SHAREDCACHE');assert.equal(native.errno,262);s.setFault('none');assert.equal((await s.request()).status,200);cases.push({case:'native-extended-lock-delivery',engine:native,status:503,recovery:200});
   s.setFault('iterator-reject');const asyncFailure=await s.request('/api/metadata','POST',Buffer.from(s.prepared.bytes));assert.equal(asyncFailure.status,500);s.setFault('none');assert.equal((await s.request()).status,200);cases.push({case:'rejected-iterator-Promise',status:500});
   s.setFault('after-headers');writeFileSync(s.trace,'');const after=await s.request(`/api/metadata/${s.prepared.hash}.json`);assert(!after.complete);const trace=readFileSync(s.trace,'utf8').trim().split('\n').map(JSON.parse);assert.equal(trace.filter(e=>e.event==='headers-committed').length,1);s.setFault('none');assert.equal((await s.request()).status,200);cases.push({case:'after-headers',response:after,events:trace,recovery:200});
   s.setFault('abort-upload');const body=Buffer.from(s.prepared.bytes),u=upload(s,body);await u.continued;u.req.write(body.subarray(0,10));await s.waitFor('REVIEW_BODY_READ');u.req.destroy();const aborted=await u.result;await s.waitFor('REVIEW_REQUEST_CLOSED');s.setFault('none');assert.equal((await s.request()).status,200);cases.push({case:'client-abort-mid-upload',client:aborted,recovery:200});
   assert.equal(s.child.exitCode,null);assert(!s.output().includes('REVIEW_SECRET_'));finished=true;
  }finally{const exit=await s.stop();results.push({mode,cases,exit,childOutput:s.output()});if(finished)assert.deepEqual(exit,{code:0,signal:null,forced:false});}
 }
 // A separate child holds a genuine active upload across SIGTERM. The preload
 // only acknowledges body read and signal receipt, without delaying the handler.
 for(const mode of ['DELETE','WAL']){
  const s=await start(mode,false,true),body=Buffer.from(s.prepared.bytes);let result;
  try{
   s.setFault('active-shutdown');const u=upload(s,body);await u.continued;u.req.write(body.subarray(0,10));await s.waitFor('REVIEW_BODY_READ');s.child.kill('SIGTERM');await s.waitFor('REVIEW_SIGTERM_SEEN');assert.equal(s.child.exitCode,null);u.req.end(body.subarray(10));const r=await u.result;assert.equal(r.status,201);assert.equal(JSON.parse(r.raw).hash,s.prepared.hash);result={mode,case:'shutdown-active-upload',response:r};
  }finally{const exit=await s.stop(false);results.push({...result,exit,childOutput:s.output()});assert.deepEqual(exit,{code:0,signal:null,forced:false});}
 }
 writeFileSync(join(__dirname,'adversarial-http-results.json'),JSON.stringify({sourceUnchanged:true,instrumentation:'Review-only native dependency faults and body/signal notification barriers; actual server and HTTP transports.',results},null,2));console.log(JSON.stringify(results,null,2));
})().catch(e=>{console.error(e);process.exitCode=1;});
