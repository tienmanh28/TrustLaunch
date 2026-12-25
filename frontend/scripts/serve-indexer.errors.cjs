// Real HTTP/process regression; all databases and metadata are disposable fixtures.
const {Database}=require('bun:sqlite');
const {spawn}=require('node:child_process');
const {mkdtempSync,mkdirSync,writeFileSync,readFileSync,renameSync,readdirSync}=require('node:fs');
const {tmpdir}=require('node:os'),{join,resolve}=require('node:path');
const http=require('node:http'),net=require('node:net'),assert=require('node:assert/strict');
const registry='0x'+'1'.repeat(40),hash='0x'+'2'.repeat(64),valid=JSON.stringify({block:'1',hash});
const expectedError={error:'Internal server error'};
async function port(){const s=net.createServer();await new Promise((resolve,reject)=>{s.once('error',reject);s.listen(0,'127.0.0.1',resolve);});const n=s.address().port;await new Promise(resolve=>s.close(resolve));return n;}
function resource(pid){try{return {fds:readdirSync(`/proc/${pid}/fd`).length,rss:readFileSync(`/proc/${pid}/status`,'utf8').match(/^VmRSS:\s+(.*)$/m)?.[1]};}catch{return {unavailable:true};}}
async function run(mode,injection=false){
 const folder=mkdtempSync(join(tmpdir(),'trustlaunch-fix02b-http-')),path=join(folder,'db.sqlite'),metadataDir=join(folder,'metadata');mkdirSync(metadataDir);
 const prepared=prepareProjectMetadata({version:1,title:'Local test',description:'Boundary regression',milestones:[{criteria:'Test'}]});
 writeFileSync(join(metadataDir,prepared.hash+'.json'),prepared.bytes);
 const control=join(folder,'fault.json'),trace=join(folder,'trace.jsonl');writeFileSync(control,'{}');writeFileSync(trace,'');
 const db=new Database(path,{create:true});db.exec(`PRAGMA journal_mode=${mode};PRAGMA busy_timeout=0`);const store=new IndexStore(db,31337,registry);store.applyPage([],1n,hash);
 const p=await port(),cwd=process.env.FIX02B_TEST_ROOT?resolve(process.env.FIX02B_TEST_ROOT):resolve(__dirname,'..');
 const env={...process.env,INDEX_CHAIN_ID:'31337',INDEX_REGISTRY_ADDRESS:registry,INDEX_DB_PATH:path,INDEX_API_PORT:String(p),INDEX_REVIEWER_HISTORY:'0',METADATA_DIR:metadataDir,FIX02B_FAULT_FILE:control,FIX02B_TRACE_FILE:trace};
 const args=injection?['--preload',join(__dirname,'serve-indexer.errors.preload.cjs'),'scripts/serve-indexer.ts']:['scripts/serve-indexer.ts'];
 const child=spawn('bun',args,{cwd,env,stdio:'pipe'});let output='',requests=0,completed=false,locked=false;
 const observations=[];const exited=new Promise(resolve=>child.once('exit',(code,signal)=>resolve({code,signal})));
 const ready=new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('startup timeout '+output)),10000);child.once('error',reject);child.once('exit',code=>{clearTimeout(timer);reject(new Error('early exit '+code+' '+output));});child.stdout.on('data',d=>{output+=d;if(output.includes(`listening on 127.0.0.1:${p}`)){clearTimeout(timer);resolve();}});child.stderr.on('data',d=>output+=d);});
 const request=(path='/api/indexer/projects',method='GET',body)=>new Promise((resolve,reject)=>{
  const headers=body===undefined?{}:{'content-type':'application/json','content-length':Buffer.byteLength(body)};
  const req=http.request({hostname:'127.0.0.1',port:p,path,method,headers,agent:false},res=>{let raw='';res.on('data',b=>raw+=b);res.on('end',()=>{requests++;resolve({status:res.statusCode,headers:res.headers,raw});});res.on('aborted',()=>resolve({aborted:true,status:res.statusCode,raw}));res.on('error',e=>resolve({error:e.message,status:res.statusCode,raw}));});req.setTimeout(5000,()=>req.destroy(new Error('request timeout')));req.on('error',e=>resolve({error:e.message}));req.end(body);
 });
 const checkError=(r,status=500)=>{assert.equal(r.status,status,JSON.stringify(r));assert(!r.error&&!r.aborted);assert.match(r.headers['content-type'],/^application\/json/);assert.equal(r.headers['cache-control'],'no-store');const body=JSON.parse(r.raw);assert.deepEqual(Object.keys(body),['error']);if(status===500)assert.deepEqual(body,expectedError);return body;};
 const checkValid=r=>{assert.equal(r.status,200,JSON.stringify(r));assert.deepEqual(JSON.parse(r.raw),{schemaVersion:1,chainId:31337,registry,indexedBlock:'1',total:0,projects:[]});assert.equal(child.exitCode,null);assert.equal(child.signalCode,null);};
 const update=value=>db.query("UPDATE index_meta SET value=? WHERE key='cursor'").run(value);
 let result;
 try {
  await ready;checkValid(await request());const before=resource(child.pid);
  if(!injection){
   const malformed=[['invalid-json','{broken'],['truncated','{"block":'],['unsupported-format','"unsupported"'],['invalid-encoding',new Uint8Array([0xff,0xfe])],['missing-block',JSON.stringify({hash})],['missing-hash','{"block":"1"}'],['negative-block',JSON.stringify({block:'-1',hash})],['nonhex-hash',JSON.stringify({block:'1',hash:'0x'+'g'.repeat(64)})],['short-hash',JSON.stringify({block:'1',hash:'0x12'})]];
   for(const [name,value] of malformed){update(value);const r=await request();checkError(r);update(valid);checkValid(await request());observations.push({case:name,status:r.status,recovery:200,processAlive:true});}
   for(const path of ['/api/indexer/projects?limit=0','/api/indexer/projects?start=-1','/api/indexer/activity?projectId=0x12','/api/indexer/reviewer-history?reviewer=no'])checkError(await request(path),400);
   checkError(await request('/api/metadata','POST','{broken'),400);
   const upload=await request('/api/metadata','POST',Buffer.from(prepared.bytes));assert.equal(upload.status,201);assert.deepEqual(JSON.parse(upload.raw),{hash:prepared.hash,path:`/api/metadata/${prepared.hash}.json`});
   assert.equal((await request(`/api/metadata/${hash}.json`)).status,404);
   // Real rejected fs Promise, not an injected handler: turn the local metadata
   // directory into a regular file, preserving every fixture via rename.
   renameSync(metadataDir,metadataDir+'.saved');writeFileSync(metadataDir,'not a directory');
   checkError(await request(`/api/metadata/${prepared.hash}.json`));checkError(await request('/api/metadata','POST',Buffer.from(prepared.bytes)));
   renameSync(metadataDir,metadataDir+'.sentinel');renameSync(metadataDir+'.saved',metadataDir);
   assert.equal((await request(`/api/metadata/${prepared.hash}.json`)).raw,Buffer.from(prepared.bytes).toString());checkValid(await request());
   observations.push({case:'real-async-filesystem-rejections',statuses:[500,500],recovery:200});
   const batch=await Promise.all(Array.from({length:16},(_,i)=>request(i%2?'/api/indexer/projects?limit=0':'/api/indexer/projects')));
   batch.forEach((r,i)=>i%2?checkError(r,400):checkValid(r));
   update('{broken');const mixed=await Promise.all(Array.from({length:12},(_,i)=>request(i%2?`/api/metadata/${prepared.hash}.json`:'/api/indexer/projects')));
   mixed.forEach((r,i)=>{if(i%2){assert.equal(r.status,200);assert.equal(r.raw,Buffer.from(prepared.bytes).toString());}else checkError(r);});
   for(let i=0;i<100;i++)checkError(await request());
   // A successful write after all failed reads proves no persistent read lock.
   update(valid);checkValid(await request());
   db.exec('BEGIN EXCLUSIVE');locked=true;
   const r=await request();if(mode==='DELETE')checkError(r,503);else checkValid(r);
   db.exec('ROLLBACK');locked=false;checkValid(await request());
   observations.push({case:'concurrent-valid-invalid',requests:28},{case:'sequential-errors',requests:100},{case:'real-native-busy',status:r.status});
  }else{
   for(const kind of ['locked','shared'])for(const stage of ['cursor','count','page']){
    writeFileSync(control,JSON.stringify({kind,stage}));checkError(await request(),503);writeFileSync(control,'{}');checkValid(await request());observations.push({case:'native-error-injection',kind,stage,status:503,recovery:200});
   }
   writeFileSync(control,JSON.stringify({kind:'after-headers'}));const r=await request(`/api/metadata/${prepared.hash}.json`);assert(r.error||r.aborted,'started response must terminate its connection');writeFileSync(control,'{}');
   const events=readFileSync(trace,'utf8').trim().split('\n').map(JSON.parse);assert.equal(events.filter(e=>e.event==='headers').length,1);assert.equal(events.filter(e=>e.event==='end-failure').length,1);checkValid(await request());observations.push({case:'after-headers-transport-failure',connectionTerminated:true,headerWrites:1,recovery:200});
  }
  const after=resource(child.pid);if(before.fds&&after.fds)assert(after.fds<=before.fds+12,JSON.stringify({before,after}));
  const errors=output.split('\n').filter(s=>s.includes('Indexer request failed'));assert(errors.every(s=>s==='Indexer request failed'));
  assert(!/uncaught|SyntaxError:|SQLiteError:|secret cursor/i.test(output));
  result={mode,injection,fixture:folder,requests,observations,resources:{before,after},productionPerformanceClaim:false};completed=true;
 }catch(error){result={mode,injection,fixture:folder,requests,observations,error:error.message};throw error;}
 finally{
  if(locked)db.exec('ROLLBACK');
  if(child.exitCode===null&&child.signalCode===null)child.kill('SIGTERM');
  let timer;const exit=await Promise.race([exited,new Promise(resolve=>{timer=setTimeout(()=>resolve({timeout:true}),5000);})]);clearTimeout(timer);
  if(exit.timeout)child.kill('SIGKILL');
  db.close();if(result){result.exit=exit;result.childOutput=output;}
  if(process.env.FIX02B_EVIDENCE_OUTPUT)writeFileSync(process.env.FIX02B_EVIDENCE_OUTPUT+`.${mode}.${injection?'injection':'plain'}.json`,JSON.stringify(result,null,2));
  if(completed){assert.equal(exit.code,0,'SIGTERM must close server/DB cleanly');assert.equal(exit.signal,null);}
 }
 return result;
}
// These modules load their texts first, so they are imported, not required.
let IndexStore, prepareProjectMetadata;
(async()=>{({IndexStore} = await import('../src/indexer/store.ts')); ({prepareProjectMetadata} = await import('../src/blockchain/registry.ts'));const results=[];for(const mode of ['DELETE','WAL']){results.push(await run(mode));results.push(await run(mode,true));}console.log(JSON.stringify({status:'PASS_REAL_HTTP_PROCESS_RECOVERY',network:'loopback only',results},null,2));})().catch(error=>{console.error(error);process.exitCode=1;});
