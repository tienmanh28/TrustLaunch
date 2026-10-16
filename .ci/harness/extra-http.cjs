const {start}=require('./http-lib.cjs'),assert=require('node:assert/strict'),http=require('node:http'),{writeFileSync,readFileSync}=require('node:fs'),{join}=require('node:path');
function partialUpload(s,clientTimeout=false){let finish;const result=new Promise(resolve=>finish=resolve);const req=http.request({hostname:'127.0.0.1',port:s.port,path:'/api/metadata',method:'POST',headers:{expect:'100-continue','content-type':'application/json','content-length':s.prepared.bytes.length},agent:false},res=>{let raw='';res.on('data',d=>raw+=d);res.on('end',()=>finish({complete:true,status:res.statusCode,raw}));res.on('aborted',()=>finish({aborted:true,status:res.statusCode,raw}));});req.on('error',e=>finish({error:e.message,code:e.code}));req.setTimeout(clientTimeout?100:2000,()=>req.destroy(new Error(clientTimeout?'CLIENT_REQUEST_TIMEOUT':'unexpected failure bound')));req.once('continue',()=>req.write(Buffer.from(s.prepared.bytes).subarray(0,10)));req.flushHeaders();return {req,result};}
(async()=>{const results=[];
 for(const mode of ['DELETE','WAL']){
  const s=await start(mode,false,true),cases=[];
  try{
   s.setFault('none');assert.equal((await s.request()).status,200);
   writeFileSync(s.trace,'');s.setFault('rollback-at-page');const r=await s.request();assert.equal(r.status,500);assert.deepEqual(JSON.parse(r.raw),{error:'Internal server error'});
   const trace=readFileSync(s.trace,'utf8').trim().split('\n').map(JSON.parse);assert.equal(trace.filter(x=>x.event==='native-rollback').length,1);assert.deepEqual(trace.filter(x=>x.event==='headers'),[{event:'headers',status:500,inTransaction:false}]);s.setFault('none');assert.equal((await s.request()).status,200);cases.push({case:'native-rollback-before-commit',response:r,trace,recovery:200});
   for(const kind of ['server-idle-timeout','client-timeout']){
    s.setFault(kind);writeFileSync(s.trace,'');const u=partialUpload(s,kind==='client-timeout');await s.waitFor('EXTRA_BODY_READ:'+kind);const response=await u.result;assert(!response.complete);await s.waitFor('EXTRA_REQUEST_CLOSED:'+kind);const trace=readFileSync(s.trace,'utf8').trim().split('\n').filter(Boolean).map(JSON.parse);
    if(kind==='server-idle-timeout')assert(trace.some(x=>x.event==='server-idle-timeout'));else assert.equal(response.error,'CLIENT_REQUEST_TIMEOUT');
    assert(trace.filter(x=>x.event==='headers').length<=1);s.setFault('none');assert.equal((await s.request()).status,200);cases.push({case:kind,response,trace,recovery:200,configuration:'Review-only 100ms idle/client deadline; no deployed deadline claim'});
   }
   assert(!/REVIEW_SECRET|SyntaxError:|SQLiteError:|uncaught/i.test(s.output()));
  }finally{const exit=await s.stop();results.push({mode,cases,exit,childOutput:s.output()});writeFileSync(join(__dirname,'extra-http-results.json'),JSON.stringify({results},null,2));assert.deepEqual(exit,{code:0,signal:null,forced:false});}
 }
 console.log(JSON.stringify({status:'PASS_EXTRA_NATIVE_FAILURE_TIMEOUTS',results},null,2));
})().catch(e=>{console.error(e);process.exitCode=1;});
