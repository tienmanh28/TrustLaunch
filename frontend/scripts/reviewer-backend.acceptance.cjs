// Disposable local RPC and SQLite only. No public endpoint, signer or deployment.
const assert=require('node:assert/strict'),{Database}=require('bun:sqlite'),{spawn}=require('node:child_process'),http=require('node:http'),net=require('node:net');
const {mkdtempSync,mkdirSync,readFileSync,writeFileSync,cpSync,renameSync,existsSync}=require('node:fs'),{join,resolve}=require('node:path'),{tmpdir}=require('node:os');
const root=resolve(__dirname,'..'),pin=require('../src/blockchain/reviewerHistoryPin.json'),deployment=require('../src/blockchain/phase3Deployment.json');
const {encodeAbiParameters,decodeFunctionData,toFunctionSelector}=require('viem');
const evidence=process.env.ENG004_EVIDENCE_OUTPUT,folder=mkdtempSync(join(process.env.ENG004_FIXTURE_ROOT||tmpdir(),'eng004-packaging-')),sentinel='ENG004_FAKE_CREDENTIAL_SENTINEL',results=[],methods=[];
const block=deployment.reviewCoordinator.blockNumber,hash=n=>'0x'+BigInt(n).toString(16).padStart(64,'0');
function header(n){return {number:'0x'+BigInt(n).toString(16),hash:hash(n),parentHash:hash(BigInt(n)-1n),timestamp:'0x6b000000',gasLimit:'0x1c9c380',gasUsed:'0x0',difficulty:'0x0',totalDifficulty:'0x0',size:'0x100',extraData:'0x',miner:'0x'+'0'.repeat(40),nonce:'0x0000000000000000',logsBloom:'0x'+'0'.repeat(512),receiptsRoot:hash(1),stateRoot:hash(2),transactionsRoot:hash(3),mixHash:hash(4),baseFeePerGas:'0x1',transactions:[],uncles:[]};}
async function port(){const s=net.createServer();await new Promise((ok,no)=>{s.once('error',no);s.listen(0,'127.0.0.1',ok);});const p=s.address().port;await new Promise(ok=>s.close(ok));return p;}
const encode=(type,value)=>encodeAbiParameters([{type}],[value]);
async function rpc(){
 const control={fail:false,hold:false,held:null,onHeld:null,head:block},server=http.createServer(async(req,res)=>{let bytes='';for await(const b of req)bytes+=b;const q=JSON.parse(bytes);methods.push(q.method);
 try{
  if(control.fail)throw new Error(sentinel);
  let result;
  switch(q.method){
   case 'eth_chainId':result='0xaa36a7';break;
   case 'eth_getCode':result='0x60006000';break;
   case 'eth_getBlockNumber':result='0x'+control.head.toString(16);break;
   case 'eth_getBlockByNumber':if(control.hold&&q.params[0]==='finalized'){control.hold=false;await new Promise(ok=>{control.held=ok;control.onHeld?.();});}result=header(q.params[0]==='finalized'||q.params[0]==='latest'?control.head:BigInt(q.params[0]));break;
   case 'eth_getLogs':result=[];break;
   case 'eth_call':{
    const call=q.params[0],to=call.to.toLowerCase(),abi=to===pin.identity.registry.toLowerCase()?projectRegistryAbi:to===pin.identity.coordinator.toLowerCase()?coordinatorAbi:reviewerStakingAbi;
    const f=decodeFunctionData({abi,data:call.data}).functionName;
    const values={fundingToken:pin.identity.token,policyHash:pin.identity.policyHash,REWARD_PER_REVIEW:BigInt(pin.identity.rewardPerReview),registry:pin.identity.registry,token:pin.identity.token,staking:pin.identity.staking,coordinator:pin.identity.coordinator};
    assert(f in values);result=encode(f==='policyHash'?'bytes32':f==='REWARD_PER_REVIEW'?'uint256':'address',values[f]);break;
   }
   default:throw new Error('Non-allowlisted RPC method');
  }
  res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify({jsonrpc:'2.0',id:q.id,result}));
 }catch{res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify({jsonrpc:'2.0',id:q.id,error:{code:-32000,message:sentinel}}));}
 });
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));return {control,url:`http://fake:${sentinel}@127.0.0.1:${server.address().port}/?credential=${sentinel}`,async close(){control.held?.();server.closeAllConnections();await new Promise(ok=>server.close(ok));}};
}
function env(db,p,url,extra={}){return {PATH:process.env.PATH,NODE_ENV:'test',INDEX_REVIEWER_HISTORY:'1',INDEX_CHAIN_ID:'11155111',INDEX_REGISTRY_ADDRESS:pin.identity.registry,INDEX_DEPLOYMENT_BLOCK:String(deployment.registry.blockNumber),INDEX_DB_PATH:db,INDEX_RPC_URL:url,INDEX_API_PORT:String(p),INDEX_POLL_INTERVAL_MS:'1000',...extra};}
function child(script,environment,cwd=root,args=[],preload){
 const c=spawn('bun',[...(preload?['--preload',preload]:[]),script,...args],{cwd,env:environment,stdio:['ignore','pipe','pipe']});let output='';const waiters=[];
 const done=new Promise(ok=>c.once('exit',(code,signal)=>{for(const w of waiters.splice(0)){clearTimeout(w.timer);w.no(new Error('Child exited before marker'));}ok({code,signal});}));
 for(const stream of [c.stdout,c.stderr])stream.on('data',b=>{output+=b;for(const w of [...waiters])if(output.slice(w.after).includes(w.marker)){clearTimeout(w.timer);waiters.splice(waiters.indexOf(w),1);w.ok();}});
 const wait=(marker,after=0)=>new Promise((ok,no)=>{if(output.slice(after).includes(marker))return ok();if(c.exitCode!==null||c.signalCode!==null)return no(new Error('Child already exited'));const w={marker,after,ok,no,timer:setTimeout(()=>no(new Error('Marker timeout')),5000)};waiters.push(w);});
 return {c,done,wait,output:()=>output,async finish(signal){if(signal)c.kill(signal);let timer;const exit=await Promise.race([done,new Promise(ok=>{timer=setTimeout(()=>ok({timeout:true}),6000);})]);clearTimeout(timer);if(exit.timeout){c.kill('SIGKILL');await done;}assert(!output.includes(sentinel),'Credential leaked into child output');return {...exit,forced:!!exit.timeout};}};
}
async function one(script,environment,expected=0,cwd=root,args=[]){const c=child(script,environment,cwd,args),exit=await c.finish();assert.deepEqual(exit,{code:expected,signal:null,forced:false},c.output());return {exit,output:c.output()};}
async function get(p,path='/api/indexer/projects'){const r=await fetch(`http://127.0.0.1:${p}${path}`,{signal:AbortSignal.timeout(3000)});return {status:r.status,body:await r.json()};}
// These modules load their texts first, so they are imported, not required.
let projectRegistryAbi, coordinatorAbi, reviewerStakingAbi, IndexStore;
(async()=>{({projectRegistryAbi} = await import('../src/blockchain/registry.ts')); ({coordinatorAbi} = await import('../src/blockchain/coordinatorAbi.ts')); ({reviewerStakingAbi} = await import('../src/blockchain/reviewerAbi.ts')); ({IndexStore} = await import('../src/indexer/store.ts'));
const fixture=await rpc();try{
 const fresh=join(folder,'created-by-indexer.sqlite');assert(!existsSync(fresh));results.push({case:'indexer creates absent SQLite file',...await one('scripts/reindex-registry.ts',env(fresh,await port(),fixture.url))});assert(existsSync(fresh));
 for(const mode of ['DELETE','WAL']){
  fixture.control.head=block;
  const here=join(folder,mode);mkdirSync(here);const db=join(here,'reviewer.sqlite'),p=await port(),settings=env(db,p,fixture.url);
  assert(!existsSync(db));const before=new Database(db,{create:true});before.exec(`PRAGMA journal_mode=${mode}`);before.close();
  // Initialization by actual reindex script; empty fixtures contain no application events.
  results.push({mode,case:'indexer initializes reviewer DB',...await one('scripts/reindex-registry.ts',settings)});
  const sql=new Database(db);assert.equal(sql.query("SELECT value FROM index_meta WHERE key='cursor'").get().value,JSON.stringify({block:String(block),hash:hash(block)}));assert.equal(sql.query('PRAGMA quick_check').get().quick_check,'ok');
  const api=child('scripts/serve-indexer.ts',settings);try{
   await api.wait(`listening on 127.0.0.1:${p}`);const response=await get(p,`/api/indexer/reviewer-history?reviewer=${pin.identity.coordinator}`);assert.equal(response.status,200);assert.equal(response.body.indexedBlock,String(block));assert.deepEqual(response.body.identity,pin.identity);assert.equal(response.body.total,0);
   if(mode==='DELETE'){await one('scripts/serve-indexer.ts',settings,1);assert.equal((await get(p)).status,200);}
   results.push({mode,case:'API/readiness',response,health:await one('scripts/reviewer-backend-health.ts',settings),liveness:await one('scripts/reviewer-backend-health.ts',settings,0,root,['--live'])});
   sql.query("UPDATE index_meta SET value=? WHERE key='cursor'").run(`{"block":1e-400,"hash":"${hash(block)}"}`);
   assert.deepEqual(await get(p),{status:500,body:{error:'Internal server error'}});await one('scripts/reviewer-backend-health.ts',settings,1);
   sql.query("UPDATE index_meta SET value=? WHERE key='cursor'").run(JSON.stringify({block:String(block),hash:hash(block)}));assert.equal((await get(p)).status,200);await one('scripts/reviewer-backend-health.ts',settings);
   sql.exec('BEGIN EXCLUSIVE');try{const locked=await get(p);assert.equal(locked.status,mode==='DELETE'?503:200);await one('scripts/reviewer-backend-health.ts',settings,mode==='DELETE'?1:0);results.push({mode,case:'lock/readiness classification',status:locked.status});}finally{sql.exec('ROLLBACK');}assert.equal((await get(p)).status,200);
   results.push({mode,case:'corruption/recovery without restart',processAlive:api.c.exitCode===null});
  }finally{const exit=await api.finish('SIGTERM');assert.deepEqual(exit,{code:0,signal:null,forced:false});results.push({mode,case:'API clean shutdown',exit,output:api.output()});}
  sql.exec('BEGIN EXCLUSIVE; ROLLBACK');sql.close();
  const watch=child('scripts/reindex-registry.ts',settings,root,['--watch']);try{
   await watch.wait('"indexedBlock"');const after=watch.output().length;fixture.control.fail=true;await watch.wait('Indexer poll failed; retrying',after);const check=new Database(db);const retained=JSON.parse(check.query("SELECT value FROM index_meta WHERE key='cursor'").get().value);check.close();assert.equal(retained.block,String(block));
   fixture.control.fail=false;fixture.control.head=block+1;await watch.wait('\"indexedBlock\":\"'+String(block+1)+'\"',after);assert.equal(watch.c.exitCode,null);
  }finally{fixture.control.fail=false;const exit=await watch.finish('SIGTERM');assert.deepEqual(exit,{code:0,signal:null,forced:false});results.push({mode,case:'watch transient RPC failure/idle shutdown',exit,output:watch.output()});}
  // In-flight RPC shutdown uses notification-only preload, no altered application values.
  const preload=join(here,'signal-notify.cjs');writeFileSync(preload,"process.on('SIGTERM',()=>process.stdout.write('ENG004_SIGNAL_ACK\\n'));\n");
  const active=child('scripts/reindex-registry.ts',settings,root,['--watch'],preload);try{
   await active.wait('"indexedBlock"');const held=new Promise(ok=>fixture.control.onHeld=ok);fixture.control.hold=true;await Promise.race([held,new Promise((_,no)=>setTimeout(()=>no(new Error('RPC hold timeout')),4000))]);active.c.kill('SIGTERM');await active.wait('ENG004_SIGNAL_ACK');fixture.control.held();fixture.control.held=null;
   const exit=await active.finish();assert.deepEqual(exit,{code:0,signal:null,forced:false});results.push({mode,case:'in-flight watch graceful shutdown',exit,output:active.output()});
  }finally{fixture.control.hold=false;fixture.control.held?.();if(active.c.exitCode===null)await active.finish('SIGTERM');}
  const reopened=new Database(db);reopened.exec('BEGIN EXCLUSIVE; ROLLBACK');assert.equal(reopened.query('PRAGMA quick_check').get().quick_check,'ok');reopened.close();
  await one('scripts/reindex-registry.ts',settings); // Restart/reopen same namespace.
 }
 // Missing/invalid environment fails before serving; no inherited production env.
 const db=join(folder,'DELETE/reviewer.sqlite'),p=await port(),base=env(db,p,fixture.url);
 for(const [name,change] of [['missing chain',{INDEX_CHAIN_ID:''}],['invalid chain',{INDEX_CHAIN_ID:'not-a-chain'}],['wrong Registry',{INDEX_REGISTRY_ADDRESS:'0x'+'1'.repeat(40)}],['invalid DB path',{INDEX_DB_PATH:join(folder,'missing-parent/no.sqlite')}],['invalid port',{INDEX_API_PORT:'NaN'}]]){
  const script=name==='invalid port'?'scripts/serve-indexer.ts':'scripts/reindex-registry.ts';results.push({case:name,...await one(script,{...base,...change},1)});
 }
 for(const portInput of ['0x2253','8.787e3',' 8787 ','8787.0','0','65536','-1'])results.push({case:'API rejects non-decimal or out-of-range port',portInput,...await one('scripts/serve-indexer.ts',{...base,INDEX_API_PORT:portInput},1)});
 for(const script of ['scripts/reindex-registry.ts','scripts/serve-indexer.ts'])results.push({case:'missing all configuration',script,...await one(script,{PATH:process.env.PATH},1)});
 for(const [name,extra] of [['missing RPC',{INDEX_RPC_URL:''}],['invalid RPC scheme',{INDEX_RPC_URL:`file:///${sentinel}`}],['wrong deployment block',{INDEX_DEPLOYMENT_BLOCK:'1'}]])results.push({case:name,...await one('scripts/reindex-registry.ts',{...base,...extra},1)});
 results.push({case:'missing API database',...await one('scripts/serve-indexer.ts',{...base,INDEX_DB_PATH:join(folder,'absent.sqlite')},1)});
 fixture.control.fail=true;results.push({case:'RPC startup failure is redacted',...await one('scripts/reindex-registry.ts',base,1)});fixture.control.fail=false;await one('scripts/reindex-registry.ts',base);
 const untouched=join(folder,'uninitialized.sqlite'),u=new Database(untouched,{create:true});u.close();
 results.push({case:'wrong reviewer chain fails before SQLite initialization',...await one('scripts/serve-indexer.ts',{...base,INDEX_CHAIN_ID:'31337',INDEX_DB_PATH:untouched},1)});const retained=new Database(untouched);assert.equal(retained.query("SELECT COUNT(*) AS count FROM sqlite_master WHERE type='table'").get().count,0);retained.close();
 // Empty initialized reviewer namespace is live but not indexed/ready.
 const empty=join(folder,'empty.sqlite'),emptyDb=new Database(empty,{create:true});new IndexStore(emptyDb,11155111,pin.identity.registry,pin.identity);emptyDb.close();
 const a=child('scripts/serve-indexer.ts',{...base,INDEX_DB_PATH:empty});try{await a.wait(`listening on 127.0.0.1:${p}`);await one('scripts/reviewer-backend-health.ts',base,1);await one('scripts/reviewer-backend-health.ts',base,0,root,['--live']);results.push({case:'liveness separate from unindexed readiness'});}finally{assert.deepEqual(await a.finish('SIGTERM'),{code:0,signal:null,forced:false});}
 // All source mutation below is in a disposable relocated package copy only.
 const relocatedProject=join(folder,'relocated-package'),relocated=join(relocatedProject,'frontend');mkdirSync(relocatedProject);cpSync(resolve(root,'../contracts/deployments'),join(relocatedProject,'contracts/deployments'),{recursive:true});cpSync(root,relocated,{recursive:true,filter:source=>!['node_modules','dist','var','.phase3-fix-evidence'].includes(require('node:path').basename(source))});require('node:fs').symlinkSync(join(root,'node_modules'),join(relocated,'node_modules'),'dir');
 const manifest=join(relocated,'src/blockchain/phase3Deployment.json'),backup=manifest+'.preserved';renameSync(manifest,backup);
 for(const script of ['scripts/reindex-registry.ts','scripts/serve-indexer.ts'])results.push({case:'missing packaged deployment manifest',script,...await one(script,base,1,relocated)});
 renameSync(backup,manifest);const original=readFileSync(manifest);writeFileSync(manifest,`{"bad":"${sentinel}"`);
 for(const script of ['scripts/reindex-registry.ts','scripts/serve-indexer.ts'])results.push({case:'invalid packaged manifest JSON',script,...await one(script,base,1,relocated)});
 writeFileSync(manifest,original);const wrong=JSON.parse(original);wrong.registry.address='0x'+'1'.repeat(40);writeFileSync(manifest,JSON.stringify(wrong));
 for(const script of ['scripts/reindex-registry.ts','scripts/serve-indexer.ts'])results.push({case:'wrong packaged manifest namespace',script,...await one(script,base,1,relocated)});
 writeFileSync(manifest,original);results.push({case:'relocated indexer recovers after manifest restore',...await one('scripts/reindex-registry.ts',base,0,relocated)});
 const wrongDb=join(folder,'wrong-namespace.sqlite'),w=new Database(wrongDb,{create:true});new IndexStore(w,11155111,pin.identity.registry,{...pin.identity,policyHash:'0x'+'1'.repeat(64)});w.close();
 for(const script of ['scripts/reindex-registry.ts','scripts/serve-indexer.ts'])results.push({case:'mismatched persisted reviewer identity',script,...await one(script,{...base,INDEX_DB_PATH:wrongDb},1)});
 assert(methods.every(m=>['eth_chainId','eth_getCode','eth_call','eth_getBlockByNumber','eth_getBlockNumber','eth_getLogs'].includes(m)));
 console.log(JSON.stringify({status:'PASS_ENG004_PACKAGING',cases:results.length,rpcMethods:[...new Set(methods)],readOnlyRpcCalls:methods.length,fixture:folder}));
}finally{await fixture.close();if(evidence)writeFileSync(evidence,JSON.stringify({results,methods,fixture:folder},null,2));}
})().catch(e=>{console.error(e);process.exitCode=1;});
