// Loopback-only Sepolia account selection, unsigned preparation and read-only reconciliation. No signer.
import {createServer} from 'node:http';
import {createHash} from 'node:crypto';
import {ownerPage,ownerStyle} from '../src/preflight/phase5Page';
import {readFileSync,writeFileSync,mkdirSync,existsSync,renameSync} from 'node:fs';
import {resolve} from 'node:path';
import {buildSync} from 'esbuild';
import {CANDIDATE,CHAIN,PROFILE,configure,observeCommonBlock,observeWallet,rpcPair,RpcReadError,type RpcObservation} from '../src/preflight/phase5Sepolia';
import {boundedRead,ReadDeadlineError,NETWORK_READ_TIMEOUT_MS} from '../src/preflight/phase5Request';
import {historicalAgreement,indexSepoliaEvents,observeFees,verifySandboxRoles} from '../src/preflight/phase5Readiness';
import {ledger,schedule,requireRoles,unsignedIntent,simulateIntent,stateSnapshot,prepareOnce,registerHash,invalidate,reconcile,verifyPostconditions,type Roles,type Entry,type Preview,type Artifacts,type WindowDraft} from '../src/preflight/phase5Execution';
export function acceptanceBoundary(method:string,host:string|undefined,origin:string|undefined,path:string,contentType?:string){
  const get=['/','/phase5-client.js','/api/phase5/health','/api/phase5/network','/api/phase5/state','/api/phase5/events'];
  const post=['/api/phase5/roles','/api/phase5/invalidate','/api/phase5/window','/api/phase5/preview','/api/phase5/reconcile','/api/phase5/unknown'];
  if(host!=='127.0.0.1:4337'||origin!==undefined&&origin!=='http://127.0.0.1:4337'||(method==='GET'?!get.includes(path):method!=='POST'||!post.includes(path)||origin!=='http://127.0.0.1:4337'||!/^application\/json(?:;.*)?$/.test(contentType??'')))throw Error('Explicit loopback origin/route/method required');
}
const stringify=(v:unknown)=>JSON.stringify(v,(_,x)=>typeof x==='bigint'?x.toString():x);
export async function startAcceptanceServer(){
  if(process.env.NODE_ENV==='production'||process.env.P510_PROFILE!==PROFILE||process.env.P510_OPT_IN!=='1')throw Error('Explicit development/test profile required');
  const path=process.env.P510_MANIFEST,sha=process.env.P510_MANIFEST_SHA256;if(!path||!sha)throw Error('Pinned manifest required');
  const raw=readFileSync(path,'utf8'),config=configure(raw,{optIn:true,profile:PROFILE,chainId:CHAIN,candidateSHA:CANDIDATE,manifestSHA256:sha,origin:'http://127.0.0.1:4337',maxBlockAgeSeconds:120});
  const pair=rpcPair(config,[config.manifest.network.rpcA,config.manifest.network.rpcB]);
  const artifacts=Object.fromEntries(config.manifest.contracts.map(c=>[c.name,JSON.parse(readFileSync(resolve(import.meta.dirname,`../../contracts/out/${c.name}.sol/${c.name}.json`),'utf8'))])) as Artifacts;
  const abis=Object.fromEntries(Object.entries(artifacts).map(([k,v])=>[k,v.abi]));
  const budget=JSON.parse(readFileSync(resolve(import.meta.dirname,'../../docs/phase5-sepolia-preflight/BUDGET.model.json'),'utf8'));
  const fixtureSession=process.env.NODE_ENV==='test'&&process.env.P510_TEST_SESSION==='1';
  const dir=resolve(import.meta.dirname,fixtureSession?'../../.verification/p5-10-browser-fixture':'../../.verification/p5-10-live-session');mkdirSync(dir,{recursive:true});const journalPath=resolve(dir,`P510-${sha}${fixtureSession?"-"+process.pid:""}.public.json`);
  type Journal={schema:1;manifestSHA256:string;revision:number;roles?:Roles;window?:WindowDraft;entries:Record<string,Entry>;previews:Record<string,Preview>;proposalIDs?:{timed?:bigint;voting?:bigint};receipts?:Record<string,unknown>};
  let journal:Journal={schema:1,manifestSHA256:sha,revision:0,entries:{},previews:{}};
  if(existsSync(journalPath)){
    const raw=readFileSync(journalPath,'utf8');if(raw.length>1000000)throw Error('Journal limit');
    journal=JSON.parse(raw,(_,v)=>{if(v&&typeof v==='object'&&'$bigint' in v){if(Object.keys(v).length!==1||!/^\d+$/.test(v.$bigint))throw Error('Corrupt public journal');return BigInt(v.$bigint);}return v;});
    if(journal.schema!==1||journal.manifestSHA256!==sha||!Number.isSafeInteger(journal.revision)||journal.revision<0||!journal.entries||typeof journal.entries!=='object'||Array.isArray(journal.entries)||!journal.previews||typeof journal.previews!=='object'||Array.isArray(journal.previews))throw Error('Journal identity/shape mismatch');
    for(const [k,e]of Object.entries(journal.entries)){if(!/^([1-9]|1[0-8])$/.test(k)||!e||!['PREPARED','INVALIDATED','SUBMISSION_UNKNOWN','PENDING','REVERTED','RECEIPT_VERIFIED_POSTSTATE_PENDING','VERIFIED'].includes(e.status)||!/^[a-f0-9]{64}$/.test(e.intentDigest)||e.hash!==null&&!/^0x[0-9a-f]{64}$/i.test(e.hash))throw Error('Corrupt journal entry');}
    if(journal.roles)requireRoles(journal.roles,{ownership:true,testOnly:true});
  }
  const save=()=>{const tmp=journalPath+'.tmp-'+process.pid;writeFileSync(tmp,JSON.stringify(journal,(_,v)=>typeof v==='bigint'?{$bigint:v.toString()}:v,2)+'\n',{mode:0o600});renameSync(tmp,journalPath);};
  const invalid=()=>{journal.revision++;journal.entries=invalidate(journal.entries);save();};invalid();
  const client=buildSync({entryPoints:[resolve(import.meta.dirname,'../src/preflight/phase5Client.ts')],bundle:true,write:false,platform:'browser',format:'iife',target:'es2022'}).outputFiles[0].text;
  const html=ownerPage,styleHash=createHash('sha256').update(ownerStyle).digest('base64');
  let busy=false,activeRead:{path:string;startedUTC:string}|null=null,lastNetwork:Record<string,unknown>|null=null;
  const server=createServer(async(req,res)=>{res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Content-Security-Policy',`default-src 'none'; script-src 'self'; style-src 'sha256-${styleHash}'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`);
    const send=(status:number,v:unknown)=>{res.statusCode=status;res.setHeader('Content-Type','application/json');res.end(stringify(v));};
    try{
      acceptanceBoundary(req.method??'',req.headers.host,req.headers.origin,req.url??'',req.headers['content-type']);if(req.headers['sec-fetch-site']==='cross-site')throw Error('Cross-site request denied');
      if(req.url==='/'){invalid();res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html);return;}
      if(req.url==='/phase5-client.js'){res.setHeader('Content-Type','text/javascript; charset=utf-8');res.end(client);return;}
      let body:any={};if(req.method==='POST'){let text='';for await(const chunk of req){text+=chunk;if(text.length>4096)throw Error('Body too large');}body=JSON.parse(text);if(!body||Array.isArray(body)||typeof body!=='object')throw Error('Object required');}
      const status=()=>({fixtureSession,chainId:CHAIN,manifestSHA256:sha,revision:journal.revision,roles:journal.roles??'PENDING',window:journal.window??schedule(),signingAllowed:false,executionAllowed:false,rpcOperation:{busy,active:activeRead,lastNetwork},ownerApproval:null,budget:{preparedSubtotalWei:Object.values(journal.previews).reduce((sum,p)=>sum+p.maxCostWei,0n),preparedSubtotalStatus:'HISTORICAL_PROPOSED_NOT_CURRENT_AUTHORITY',exactCumulativeMaximumWei:null,ownerApprovedCeilingWei:null,completeQuotes:false},ledger:ledger(budget).map(row=>({...row,...(journal.previews[row.sequence]?{from:journal.previews[row.sequence].intent.actor,to:journal.previews[row.sequence].intent.to,nonce:journal.previews[row.sequence].nonce,calldata:journal.previews[row.sequence].intent.data,gasEstimate:journal.previews[row.sequence].gasEstimates,proposedGasLimit:journal.previews[row.sequence].proposedGasLimit,feeSnapshot:journal.previews[row.sequence].fees,maximumCostWei:journal.previews[row.sequence].maxCostWei}:{}),journal:journal.entries[row.sequence]??null,receiptEvidence:journal.receipts?.[row.sequence]??null})),contracts:config.manifest.contracts.map(c=>({name:c.name,address:c.address,status:'NOT_LIVE_VERIFIED'}))});
      if(req.url==='/api/phase5/health'){send(200,status());return;}
      if(req.url==='/api/phase5/invalidate'){if(Object.keys(body).length)throw Error('Unexpected invalidate fields');invalid();send(200,{status:'SESSION_INVALIDATED',revision:journal.revision,signingAllowed:false});return;}
      if(req.url==='/api/phase5/roles'){if(Object.values(journal.entries).some(e=>e.hash!==null||!['PREPARED','INVALIDATED'].includes(e.status)))throw Error('Roles pinned after actual/unknown submission');if(Object.keys(body).some(k=>!['roles','ownership','testOnly'].includes(k))||!body.roles||Object.keys(body.roles).some(k=>!['D','B','V','K'].includes(k)))throw Error('Public role fields only');journal.roles=requireRoles(body.roles,{ownership:body.ownership===true,testOnly:body.testOnly===true});invalid();send(200,{...status(),ownership:'OWNER_ATTESTED_NOT_CRYPTOGRAPHICALLY_PROVEN'});return;}
      if(req.url==='/api/phase5/window'){if(Object.values(journal.entries).some(e=>e.hash!==null||!['PREPARED','INVALIDATED'].includes(e.status)))throw Error('Window pinned after actual/unknown submission');if(Object.keys(body).some(k=>k!=='t0UTC'))throw Error('Window fields only');const window=schedule(body.t0UTC);journal.window=window;invalid();send(200,window);return;}
      if(busy){send(503,{status:'BUSY',reason:'Another read-only operation is running. Wait for it to finish; retry manually only.',active:activeRead,autoRetry:false,signingAllowed:false,executionAllowed:false});return;}busy=true;activeRead={path:req.url!,startedUTC:new Date().toISOString()};const revision=journal.revision;
      try{
        if(req.url==='/api/phase5/network'){
          const started=Date.now(),observations:RpcObservation[]=[],roles={...journal.roles};lastNetwork={status:'PENDING',startedUTC:activeRead.startedUTC,timeoutMs:NETWORK_READ_TIMEOUT_MS};
          try{
            const result=await boundedRead(async signal=>{
              const networkPair=rpcPair(config,[config.manifest.network.rpcA,config.manifest.network.rpcB],undefined,observations,signal);
              const p=await observeCommonBlock(config,networkPair);await historicalAgreement(networkPair,12070535n,'0x60a79b7123c3d7f8d34138ff1b11bbb69fecb14928825dd649cd0d62ff8bc152');const wallets:Record<string,unknown>={};
              for(const [role,address]of Object.entries(roles))wallets[role]=await observeWallet(config,networkPair,p.block,address,undefined);
              const fees=await observeFees(config,networkPair);await historicalAgreement(networkPair,p.block.number,p.block.hash);
              if(revision!==journal.revision)throw Error('Session changed during read');if(Math.floor(Date.now()/1000)-Number(p.block.timestamp)>config.maxBlockAgeSeconds)throw Error('Wallet block stale at completion');
              return {status:'READ_ONLY_OBSERVED',observedUTC:new Date().toISOString(),sessionRevision:revision,roles,network:p,fees,wallets,signingAllowed:false,executionAllowed:false};
            },NETWORK_READ_TIMEOUT_MS);
            lastNetwork={status:'COMPLETED',completedUTC:result.observedUTC,durationMs:Date.now()-started,block:result.network.block.number.toString(),rpcReads:observations.length};send(200,result);
          }catch(error){
            const diagnostic=error instanceof RpcReadError?error.observation:undefined,code=error instanceof ReadDeadlineError||diagnostic?.classification==='TIMEOUT'?'RPC_TIMEOUT':revision!==journal.revision?'SESSION_CHANGED':'RPC_READ_FAILED';
            lastNetwork={status:'FAILED',code,completedUTC:new Date().toISOString(),durationMs:Date.now()-started,...(diagnostic?{diagnostic}:{}),rpcReads:observations.length};
            send(503,{status:'BLOCKED',code,reason:code==='RPC_TIMEOUT'?'Dual-RPC read timed out. No verified result was accepted. Retry manually only.':code==='SESSION_CHANGED'?'Session/roles changed during the read. Result discarded; review roles before a manual retry.':'Dual-RPC verification failed. No verified result was accepted. Check the diagnostic; retry manually only.',diagnostic,timeoutMs:NETWORK_READ_TIMEOUT_MS,autoRetry:false,signingAllowed:false,executionAllowed:false});
          }finally{console.info(stringify({event:'P510_NETWORK_READ',...lastNetwork,observations}));}
          return;
        }
        if(req.url==='/api/phase5/state'){send(200,await stateSnapshot(config,pair,artifacts,journal.roles));return;}
        if(req.url==='/api/phase5/events'){const start=process.env.P510_EVENTS_FROM;if(!start||!/^\d+$/.test(start))throw Error('Explicit event start required');send(200,{...(await indexSepoliaEvents(config,pair,abis,BigInt(start))),roles:await verifySandboxRoles(config,pair,abis)});return;}
        if(!journal.roles)throw Error('Owner public roles PENDING');
        if(!Number.isSafeInteger(body.step)||body.step<1||body.step>18)throw Error('Step1–18 required');const step=body.step;
        if(req.url==='/api/phase5/unknown'){if(Object.keys(body).some(k=>k!=='step'))throw Error('Step only');const e=journal.entries[step];if(!e||e.status!=='PREPARED')throw Error('Prepared step required');journal.entries[step]={...e,status:'SUBMISSION_UNKNOWN'};save();send(200,{status:'SUBMISSION_UNKNOWN',autoRetry:false,signingAllowed:false});return;}
        if(req.url==='/api/phase5/preview'){
          if(Object.keys(body).some(k=>k!=='step'))throw Error('Step only');if(step>1&&journal.entries[step-1]?.status!=='VERIFIED')throw Error('Prior transaction/postconditions not verified');
          const intent=unsignedIntent(config,artifacts,journal.roles,step,revision,journal.window,journal.proposalIDs);prepareOnce(journal.entries,step,intent.digest);
          const preview=await simulateIntent(config,pair,artifacts,intent);if(revision!==journal.revision)throw Error('Session changed during preview');journal.entries=prepareOnce(journal.entries,step,intent.digest);journal.previews[step]=preview;save();send(200,preview);return;
        }
        if(req.url==='/api/phase5/reconcile'){
          if(Object.keys(body).some(k=>!['step','hash'].includes(k)))throw Error('Step/hash only');const preview=journal.previews[step];if(!preview)throw Error('Prepared preview missing');const e=journal.entries[step];if(!e?.hash)journal.entries=registerHash(journal.entries,step,body.hash);else if(e.hash.toLowerCase()!==String(body.hash).toLowerCase())throw Error('Cannot replace known transaction hash');save();
          const receipt=await reconcile(config,pair,artifacts,preview,body.hash);const result=receipt.status==='RECEIPT_VERIFIED_POSTSTATE_PENDING'?await verifyPostconditions(config,pair,artifacts,preview,receipt,journal.roles,journal.window,journal.proposalIDs):receipt;journal.entries[step]={...journal.entries[step],status:result.status};journal.receipts={...journal.receipts,[step]:{receipt,postconditions:result}};if('proposalID' in result&&result.status==='VERIFIED'&&result.proposalID!==undefined)journal.proposalIDs={...journal.proposalIDs,[step===11?'timed':'voting']:result.proposalID};save();send(200,result);return;
        }
        throw Error('No write action is implemented');
      }catch{send(503,{status:'BLOCKED',reason:'Missing verified inputs, changed session, unresolved transaction or failed independent read; no signing/retry performed',signingAllowed:false,executionAllowed:false});}finally{busy=false;activeRead=null;}
    }catch{send(403,{status:'DENIED',signingAllowed:false});}
  });
  server.listen(4337,'127.0.0.1',()=>console.log('Owner readiness: http://127.0.0.1:4337; signing disabled'));
  server.on('error',()=>{console.error('Loopback readiness server unavailable');process.exitCode=1;});for(const signal of ['SIGTERM','SIGINT'] as const)process.once(signal,()=>server.close());return server;
}
if(process.argv[1]&&resolve(process.argv[1])===resolve(import.meta.filename))void startAcceptanceServer().catch(()=>{console.error('Sepolia readiness configuration/journal rejected');process.exitCode=1;});
