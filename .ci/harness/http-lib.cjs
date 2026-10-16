const {Database}=require('bun:sqlite'),{spawn}=require('node:child_process'),{join}=require('node:path'),{mkdtempSync,mkdirSync,writeFileSync,readFileSync,readdirSync,renameSync}=require('node:fs'),http=require('node:http'),net=require('node:net');
const {IndexStore}=require('./verification-workspace/frontend/src/indexer/store.ts');
const {prepareProjectMetadata}=require('./verification-workspace/frontend/src/blockchain/registry.ts');
const {encodeAbiParameters,encodeEventTopics,parseAbiItem}=require('./verification-workspace/frontend/node_modules/viem');
const registry='0x'+'1'.repeat(40),hash='0x'+'2'.repeat(64),project='0x'+'3'.repeat(64),creator='0x'+'4'.repeat(40),escrow='0x'+'5'.repeat(40),valid=JSON.stringify({block:'1',hash});
async function freePort(){const s=net.createServer();await new Promise((resolve,reject)=>{s.once('error',reject);s.listen(0,'127.0.0.1',resolve);});const port=s.address().port;await new Promise(resolve=>s.close(resolve));return port;}
function resource(pid){try{return {fds:readdirSync(`/proc/${pid}/fd`).length,rss:readFileSync(`/proc/${pid}/status`,'utf8').match(/^VmRSS:\s+(.*)$/m)?.[1]};}catch{return {unavailable:true};}}
async function start(mode,baseline=false,preload=false,initialBlock=1){
 const folder=mkdtempSync(join(__dirname,'http-fixture-')),path=join(folder,'index.sqlite'),metadata=join(folder,'metadata'),control=join(folder,'control.json'),trace=join(folder,'trace.jsonl');mkdirSync(metadata);writeFileSync(control,'{}');writeFileSync(trace,'');
 const db=new Database(path,{create:true});db.exec(`PRAGMA journal_mode=${mode};PRAGMA busy_timeout=0`);const store=new IndexStore(db,31337,registry);
 const event=parseAbiItem('event ProjectCreated(bytes32 indexed projectId,address indexed creator,address indexed escrow,bytes32 slugHash,bytes32 metadataHash,string metadataURI)');
 store.applyPage([{address:registry,blockNumber:BigInt(initialBlock),blockHash:hash,transactionHash:'0x'+'6'.repeat(64),logIndex:0,topics:encodeEventTopics({abi:[event],eventName:'ProjectCreated',args:{projectId:project,creator,escrow}}),data:encodeAbiParameters([{type:'bytes32'},{type:'bytes32'},{type:'string'}],[hash,hash,'https://example.test/project.json'])}],BigInt(initialBlock),hash);
 const prepared=prepareProjectMetadata({version:1,title:'Independent fixture',description:'HTTP boundary',milestones:[{criteria:'Check'}]});writeFileSync(join(metadata,prepared.hash+'.json'),prepared.bytes);
 const port=await freePort(),cwd=join(__dirname,process.env.FIX02D_BASELINE==='1'?'baseline-workspace':'verification-workspace','frontend'),env={...process.env,INDEX_CHAIN_ID:'31337',INDEX_REGISTRY_ADDRESS:registry,INDEX_DB_PATH:path,INDEX_API_PORT:String(port),INDEX_REVIEWER_HISTORY:'0',METADATA_DIR:metadata,REVIEW_CONTROL:control,REVIEW_TRACE:trace};
 const args=preload?['--preload',join(__dirname,process.env.REVIEW_EXTRA_PRELOAD==='1'?'extra-preload.cjs':'adversarial-preload.cjs'),'scripts/serve-indexer.ts']:['scripts/serve-indexer.ts'];
 const child=spawn('bun',args,{cwd,env,stdio:'pipe'});let output='',forced=false;const waiters=[];
 const exited=new Promise(resolve=>child.once('exit',(code,signal)=>resolve({code,signal})));
 child.stdout.on('data',b=>{output+=b;for(const waiter of [...waiters])if(output.includes(waiter.marker)){clearTimeout(waiter.timer);waiter.resolve();waiters.splice(waiters.indexOf(waiter),1);}});child.stderr.on('data',b=>output+=b);
 const waitFor=(marker)=>new Promise((resolve,reject)=>{if(output.includes(marker))return resolve();const waiter={marker,resolve,timer:setTimeout(()=>reject(new Error('Marker timeout '+marker+' '+output)),5000)};waiters.push(waiter);child.once('error',reject);});
 await waitFor(`listening on 127.0.0.1:${port}`);
 const request=(path='/api/indexer/projects',method='GET',body)=>new Promise(resolve=>{
  const headers=body===undefined?{}:{'content-type':'application/json','content-length':Buffer.byteLength(body)};
  const req=http.request({hostname:'127.0.0.1',port,path,method,headers,agent:false},res=>{let raw='';res.on('data',d=>raw+=d);res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,raw,complete:true}));res.on('aborted',()=>resolve({status:res.statusCode,raw,aborted:true}));res.on('error',e=>resolve({status:res.statusCode,raw,error:e.message}));});req.setTimeout(4000,()=>req.destroy(new Error('request timeout')));req.on('error',e=>resolve({error:e.message}));req.end(body);
 });
 return {folder,path,metadata,control,trace,db,store,prepared,child,port,baseline,request,waitFor,exited,output:()=>output,resource:()=>resource(child.pid),setFault:mode=>{writeFileSync(control+'.next',JSON.stringify({mode}));renameSync(control+'.next',control);},update:value=>db.query("UPDATE index_meta SET value=? WHERE key='cursor'").run(value),async stop(sendSignal=true){if(sendSignal&&child.exitCode===null&&child.signalCode===null)child.kill('SIGTERM');let timer;const result=await Promise.race([exited,new Promise(resolve=>{timer=setTimeout(()=>resolve({timeout:true}),5000);})]);clearTimeout(timer);if(result.timeout){forced=true;child.kill('SIGKILL');await exited;}db.close();return {...result,forced};}};
}
module.exports={start,registry,hash,project,valid};
