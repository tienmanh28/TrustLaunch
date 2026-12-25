// Fix 02C real HTTP acceptance. Only disposable local SQLite/metadata fixtures.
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
const errorBody={error:'Internal server error'};
// These modules load their texts first, so they are imported, not required.
let IndexStore, prepareProjectMetadata;
(async()=>{({IndexStore} = await import('../src/indexer/store.ts')); ({prepareProjectMetadata} = await import('../src/blockchain/registry.ts'));
 const results=[];
 for(const mode of ['DELETE','WAL'])for(const initialBlock of [0,1]){
  const s=await start(mode,initialBlock),cases=[];let locked=false;
  const body=r=>{assert.equal(r.complete,true,JSON.stringify(r));assert.match(r.headers['content-type'],/^application\/json/);return JSON.parse(r.raw);};
  const record=(name,r,status,expected)=>{assert.equal(r.status,status,JSON.stringify(r));const b=body(r);if(expected)assert.deepEqual(b,expected);assert.equal(s.child.exitCode,null);assert.equal(s.child.signalCode,null);cases.push({case:name,status:r.status,body:b,processAlive:true});return b;};
  const healthy=async(block=1)=>{const r=await s.request();const b=record('valid-after-error',r,200);assert.equal(b.indexedBlock,String(block));assert.equal(b.total,1);assert.deepEqual(b.projects.map(p=>p.block_number),[initialBlock]);};
  try{
   await healthy(initialBlock);
   if(initialBlock===0){
    // Keep genuine genesis data while testing both supported scalar encodings.
    for(const block of ['0',0]){s.update(JSON.stringify({block,hash}));await healthy(0);}
    s.store.applyPage([],1n,hash);await healthy(1);
   }else{
    const invalid=[[],[1],'',' ',false,true,null,-1,'-1',1.5,'1.5','NaN','Infinity',9007199254740992,'9007199254740992',{},'+1','0x1','0b1','0o1',' 1','1 ','1e0'];
    const rawCases=[...invalid.map(block=>JSON.stringify({block,hash})),'{bad','{"block":NaN}','{"block":Infinity}','null','[]','false','{}',JSON.stringify({hash}),JSON.stringify({block:'1'}),JSON.stringify({block:'1',hash:'0x12'}),JSON.stringify({block:'1',hash,extra:1})];
    for(const raw of rawCases){
     s.update(raw);
     for(const route of ['projects',`activity?projectId=${project}`,`reviewer-history?reviewer=${'0x'+'4'.repeat(40)}`]){
      record('corrupted-stored-cursor '+raw+' '+route,await s.request('/api/indexer/'+route),500,errorBody);
      assert.deepEqual(s.db.query("SELECT value FROM index_meta WHERE key='cursor'").get(),{value:raw});
     }
     // Separate writer repair must succeed after rollback; no restart/reset.
     s.update(valid);await healthy();
    }
    for(const block of ['1',1,'0001','12345678',12345678,'9007199254740991',9007199254740991]){
     s.update(JSON.stringify({block,hash}));const r=await s.request();record('valid-historical '+JSON.stringify(block),r,200);assert.equal(body(r).indexedBlock,BigInt(block).toString());
    }
    s.update(valid);
    for(const path of ['?start=[]','?start=','?start=false','?start=null','?start=-1','?start=1.5','?start=NaN','?start=Infinity','?start=9007199254740992','?limit=0'])record('malformed-client-page '+path,await s.request('/api/indexer/projects'+path),400,{error:'Invalid page'});
    // The API defines start/limit, no cursor token. Preserve unknown-query semantics.
    record('undefined-client-cursor-param-ignored',await s.request('/api/indexer/projects?cursor=%FF'),200);
    for(let i=0;i<40;i++)record('repeated-malformed-utf8',await s.request('/api/metadata','POST',Buffer.from([255,254])),400,{error:'The encoded data was not valid for encoding utf-8'});
    for(const bytes of ['{bad','null','{}','[]','false','1'])record('malformed-client-metadata '+bytes,await s.request('/api/metadata','POST',bytes),400);
    const upload=await s.request('/api/metadata','POST',Buffer.from(s.prepared.bytes));record('valid-utf8-upload',upload,201,{hash:s.prepared.hash,path:`/api/metadata/${s.prepared.hash}.json`});
    const saved=join(s.metadata,s.prepared.hash+'.json');
    // Same request bytes, but existing server file is corrupted: internal, no code.
    writeFileSync(saved,'{}');record('persisted-metadata-corruption-post',await s.request('/api/metadata','POST',Buffer.from(s.prepared.bytes)),500,errorBody);
    record('persisted-metadata-mismatch-get',await s.request(`/api/metadata/${s.prepared.hash}.json`),404,{error:'Metadata not found or hash mismatch'});
    writeFileSync(saved,s.prepared.bytes);record('valid-upload-after-storage-repair',await s.request('/api/metadata','POST',Buffer.from(s.prepared.bytes)),201);
    s.db.exec('ALTER TABLE projects RENAME TO projects_saved');record('internal-select-exception',await s.request(),500,errorBody);s.db.exec('ALTER TABLE projects_saved RENAME TO projects');await healthy();
    s.update(JSON.stringify({block:[],hash}));for(let i=0;i<40;i++)record('repeated-corruption',await s.request(),500,errorBody);
    const batch=await Promise.all(Array.from({length:24},(_,i)=>s.request(i%2?`/api/metadata/${s.prepared.hash}.json`:'/api/indexer/projects')));batch.forEach((r,i)=>{if(i%2){assert.equal(r.status,200);assert.equal(r.raw,Buffer.from(s.prepared.bytes).toString());}else record('concurrent-corruption',r,500,errorBody);});
    s.update(valid);await healthy();
    s.db.exec('BEGIN EXCLUSIVE');locked=true;const busy=await s.request();record('native-exclusive-lock',busy,mode==='DELETE'?503:200);if(mode==='DELETE')assert.deepEqual(body(busy),{error:'Indexer database is busy; retry the read request.'});s.db.exec('ROLLBACK');locked=false;await healthy();
   }
   assert(!/uncaught|SyntaxError:|SQLiteError:|\bat .*\.ts:/i.test(s.output()));
  }finally{
   if(locked)s.db.exec('ROLLBACK');const exit=await s.stop();results.push({mode,initialBlock,fixture:s.folder,cases,exit,childOutput:s.output()});
   if(process.env.FIX02C_EVIDENCE_OUTPUT)writeFileSync(process.env.FIX02C_EVIDENCE_OUTPUT,JSON.stringify({results},null,2));
   assert.deepEqual(exit,{code:0,signal:null,forced:false});
  }
 }
 console.log(JSON.stringify({status:'PASS_FIX02C_REAL_HTTP',results},null,2));
})().catch(e=>{console.error(e);process.exitCode=1;});
