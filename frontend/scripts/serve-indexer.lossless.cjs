// Fix 02D real HTTP lossless cursor acceptance. Only disposable local SQLite/metadata fixtures.
const {Database}=require('bun:sqlite'),{spawn}=require('node:child_process'),{join}=require('node:path'),{mkdtempSync,mkdirSync,writeFileSync}=require('node:fs'),http=require('node:http'),net=require('node:net');
const {encodeAbiParameters,encodeEventTopics,parseAbiItem}=require('viem');
const registry='0x'+'1'.repeat(40),hash='0x'+'2'.repeat(64),project='0x'+'3'.repeat(64),creator='0x'+'4'.repeat(40),escrow='0x'+'5'.repeat(40),valid=JSON.stringify({block:'1',hash});
async function freePort(){const s=net.createServer();await new Promise((resolve,reject)=>{s.once('error',reject);s.listen(0,'127.0.0.1',resolve);});const port=s.address().port;await new Promise(resolve=>s.close(resolve));return port;}
async function start(mode,initialBlock=1){
 const folder=mkdtempSync(join(require('node:os').tmpdir(),'fix02c-http-')),path=join(folder,'index.sqlite'),metadata=join(folder,'metadata');mkdirSync(metadata);
 const db=new Database(path,{create:true});db.exec(`PRAGMA journal_mode=${mode};PRAGMA busy_timeout=0`);const store=new IndexStore(db,31337,registry);
 const event=parseAbiItem('event ProjectCreated(bytes32 indexed projectId,address indexed creator,address indexed escrow,bytes32 slugHash,bytes32 metadataHash,string metadataURI)');
 store.applyPage([{address:registry,blockNumber:BigInt(initialBlock),blockHash:hash,transactionHash:'0x'+'6'.repeat(64),logIndex:0,topics:encodeEventTopics({abi:[event],eventName:'ProjectCreated',args:{projectId:project,creator,escrow}}),data:encodeAbiParameters([{type:'bytes32'},{type:'bytes32'},{type:'string'}],[hash,hash,'https://example.test/project.json'])}],BigInt(initialBlock),hash);
 const prepared=prepareProjectMetadata({version:1,title:'Independent fixture',description:'HTTP boundary',milestones:[{criteria:'Check'}]});writeFileSync(join(metadata,prepared.hash+'.json'),prepared.bytes);
 const port=await freePort(),cwd=join(__dirname,'..'),env={...process.env,INDEX_CHAIN_ID:'31337',INDEX_REGISTRY_ADDRESS:registry,INDEX_DB_PATH:path,INDEX_API_PORT:String(port),INDEX_REVIEWER_HISTORY:'0',METADATA_DIR:metadata};
 const args=['scripts/serve-indexer.ts'];
 const child=spawn('bun',args,{cwd,env,stdio:'pipe'});let output='',forced=false;const waiters=[];
 const exited=new Promise(resolve=>child.once('exit',(code,signal)=>resolve({code,signal})));
 child.stdout.on('data',b=>{output+=b;for(const waiter of [...waiters])if(output.includes(waiter.marker)){clearTimeout(waiter.timer);waiter.resolve();waiters.splice(waiters.indexOf(waiter),1);}});child.stderr.on('data',b=>output+=b);
 const waitFor=(marker)=>new Promise((resolve,reject)=>{if(output.includes(marker))return resolve();const waiter={marker,resolve,timer:setTimeout(()=>reject(new Error('Marker timeout '+marker+' '+output)),5000)};waiters.push(waiter);child.once('error',reject);});
 await waitFor(`listening on 127.0.0.1:${port}`);
 const request=(path='/api/indexer/projects',method='GET',body)=>new Promise(resolve=>{
  const headers=body===undefined?{}:{'content-type':'application/json','content-length':Buffer.byteLength(body)};
  const req=http.request({hostname:'127.0.0.1',port,path,method,headers,agent:false},res=>{let raw='';res.on('data',d=>raw+=d);res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,raw,complete:true}));res.on('aborted',()=>resolve({status:res.statusCode,raw,aborted:true}));res.on('error',e=>resolve({status:res.statusCode,raw,error:e.message}));});req.setTimeout(4000,()=>req.destroy(new Error('request timeout')));req.on('error',e=>resolve({error:e.message}));req.end(body);
 });
 return {folder,metadata,db,store,prepared,child,request,output:()=>output,update:value=>db.query("UPDATE index_meta SET value=? WHERE key='cursor'").run(value),async stop(sendSignal=true){if(sendSignal&&child.exitCode===null&&child.signalCode===null)child.kill('SIGTERM');let timer;const result=await Promise.race([exited,new Promise(resolve=>{timer=setTimeout(()=>resolve({timeout:true}),5000);})]);clearTimeout(timer);if(result.timeout){forced=true;child.kill('SIGKILL');await exited;}db.close();return {...result,forced};}};
}

const assert=require('node:assert/strict');
// These modules load their texts first, so they are imported, not required.
let IndexStore, prepareProjectMetadata, cursorCases;
(async()=>{({IndexStore} = await import('../src/indexer/store.ts')); ({prepareProjectMetadata} = await import('../src/blockchain/registry.ts')); ({cursorCases} = await import('../src/indexer/storedCursor.test-support.ts'));
 const results=[];
 for(const mode of ['DELETE','WAL'])for(const initialBlock of [0,1]){
  const s=await start(mode,initialBlock),cases=[];
  const check=(r,status)=>{assert.equal(r.complete,true,JSON.stringify(r));assert.equal(r.status,status,JSON.stringify(r));assert.match(r.headers['content-type'],/^application\/json/);assert.equal(r.headers['cache-control'],'no-store');assert.equal(s.child.exitCode,null);assert.equal(s.child.signalCode,null);return JSON.parse(r.raw);};
  const restore=async()=>{s.update(JSON.stringify({block:String(initialBlock),hash}));const b=check(await s.request(),200);assert.equal(b.indexedBlock,String(initialBlock));assert.equal(b.total,1);assert.deepEqual(b.projects.map(p=>p.block_number),[initialBlock]);};
  try{
   await restore();
   for(const fixture of cursorCases){
    if(initialBlock===0 ? fixture.block !== '0' : fixture.block === '0')continue;
    s.update(fixture.raw);
    if(fixture.block===undefined){
     for(const route of ['/api/indexer/projects',`/api/indexer/activity?projectId=${project}`,`/api/indexer/reviewer-history?reviewer=${creator}`]){
      const r=await s.request(route),body=check(r,500);assert.deepEqual(body,{error:'Internal server error'});cases.push({case:fixture.name,raw:fixture.raw,route,status:r.status,body,processAlive:true});
     }
    }else{
     const r=await s.request(),body=check(r,200);assert.equal(body.indexedBlock,fixture.block);assert.equal(body.total,1);assert.deepEqual(body.projects.map(p=>p.block_number),[initialBlock]);cases.push({case:fixture.name,raw:fixture.raw,status:r.status,body,processAlive:true});
    }
    assert.deepEqual(s.db.query("SELECT value FROM index_meta WHERE key='cursor'").get(),{value:fixture.raw});
    await restore(); // Independent connection repair + next HTTP request, no restart.
   }
   if(initialBlock===1){
    s.update(`{"block":1e-400,"hash":"${hash}"}`);
    for(let i=0;i<40;i++)check(await s.request(),500);
    const mixed=await Promise.all(Array.from({length:32},(_,i)=>s.request(i%2?`/api/metadata/${s.prepared.hash}.json`:'/api/indexer/projects')));mixed.forEach((r,i)=>{if(i%2){assert.equal(r.status,200);assert.equal(r.raw,Buffer.from(s.prepared.bytes).toString());}else check(r,500);});
    await restore();assert.deepEqual(s.db.query('PRAGMA quick_check').get(),{quick_check:'ok'});
   }
   assert(!/uncaught|SyntaxError:|SQLiteError:|\bat .*\.ts:/i.test(s.output()));
  }finally{
   const exit=await s.stop();results.push({mode,initialBlock,cases,exit,childOutput:s.output(),fixture:s.folder});
   if(process.env.FIX02D_EVIDENCE_OUTPUT)writeFileSync(process.env.FIX02D_EVIDENCE_OUTPUT,JSON.stringify({results},null,2));
   assert.deepEqual(exit,{code:0,signal:null,forced:false});
  }
 }
 console.log(JSON.stringify({status:'PASS_FIX02D_REAL_HTTP_LOSSLESS',results},null,2));
})().catch(e=>{console.error(e);process.exitCode=1;});
