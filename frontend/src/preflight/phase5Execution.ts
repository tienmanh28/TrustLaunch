/** Unsigned Sepolia preparation and reconciliation only. No signer/broadcast transport exists. */
import {decodeEventLog,decodeFunctionResult,encodeDeployData,encodeFunctionData,isAddress,keccak256,toHex,zeroAddress,type Abi,type Address,type Hex} from 'viem';
import {digest,observeCommonBlock,observeWallet,verifyContractEvidence,walletChecklist,type Config,type Rpc} from './phase5Sepolia';
import {historicalAgreement,observeFees,verifySandboxRoles} from './phase5Readiness';
import {assertActualEnvelope} from './phase5Signing';
export const UNIT=10n**18n;
export type Artifacts=Record<string,{abi:Abi;bytecode:{object:Hex}}>;
export type Roles=Record<'D'|'B'|'V',Address>&{K?:Address};
export type WindowDraft=ReturnType<typeof schedule>;
export function schedule(t0UTC?:string,nowSeconds=Math.floor(Date.now()/1000)){
  if(!t0UTC)return {status:'PENDING_OWNER_WINDOW',t0:null,points:null,signingAllowed:false as const};
  if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(t0UTC))throw Error('Exact UTC seconds required');
  const t0=Date.parse(t0UTC)/1000;if(!Number.isSafeInteger(t0)||new Date(t0*1000).toISOString().replace('.000Z','Z')!==t0UTC||t0<nowSeconds+900)throw Error('Future feasible window requires at least15min lead');
  const offsets={anchor:0,fundCutoff:10800,start:14400,cliff:18000,end:28800,reconciliation:32400};
  const points=Object.fromEntries(Object.entries(offsets).map(([key,offset])=>{const unix=t0+offset;return [key,{unix,UTC:new Date(unix*1000).toISOString().replace('.000Z','Z'),ICT:new Date((unix+25200)*1000).toISOString().replace('.000Z','+07:00')}];}));
  if(points.start.unix-points.fundCutoff.unix<3600)throw Error('Insufficient funding buffer');
  return {status:'PROPOSED_REQUIRES_OWNER_WINDOW_APPROVAL',t0,points,signingAllowed:false as const};
}
export function requireRoles(input:Record<string,string|undefined|null>,attest:{ownership:boolean;testOnly:boolean}):Roles{
  const result=walletChecklist(input);if(result.status==='PENDING'||!attest.ownership||!attest.testOnly)throw Error('Public roles/Owner ownership and test-only confirmations required');
  return Object.freeze({D:input.D!,B:input.B!,V:input.V!,...(input.K?{K:input.K}:{})}) as Roles;
}
export const STEPS=[
 ['deploy-project-token','D','ProjectToken','constructor','Transfer','totalSupply=10000CLM; holderD'],
 ['deploy-vesting','D','ProjectVestingVault','constructor','','immutable asset/B/allocation1000/schedule'],
 ['approve-allocation','D','ProjectToken','approve','Approval','allowance exactly1000CLM'],
 ['fund-vesting','D','ProjectVestingVault','fund','Funded','funded=true; exact vault balance1000; allowance consumed'],
 ['deploy-votes','D','GovernanceVotesFixture','constructor','Transfer','TESTVOTE1000; D600/V400'],
 ['deploy-voting-governor','D','ProtocolGovernor','constructor','','voting-only delay1/period20/threshold1/quorum4%'],
 ['deploy-atomic-bootstrap','D','SandboxGovernanceBootstrap','constructor','SandboxGovernanceReady','atomic3 children; role handover; config20'],
 ['delegate-D','D','GovernanceVotesFixture','delegate','DelegateChanged','D delegated600'],
 ['delegate-V','V','GovernanceVotesFixture','delegate','DelegateChanged','V delegated400'],
 ['claim-partial','V','ProjectVestingVault','claim','Claimed','after cliff: tokens onlyB; released/balances reconcile'],
 ['propose-timed','D','TimelockedProtocolGovernor','propose','ProposalCreated','verified proposal ID/snapshot/exact payload'],
 ['vote-timed-for','D','TimelockedProtocolGovernor','castVote','VoteCast','For600 at valid snapshot'],
 ['vote-timed-against','V','TimelockedProtocolGovernor','castVote','VoteCast','Against400; quorum40'],
 ['queue-timed','V','TimelockedProtocolGovernor','queue','ProposalQueued','Succeeded->Queued; actual ETA'],
 ['execute-timed','V','TimelockedProtocolGovernor','execute','ProposalExecuted','after ETA; config30; no financial authority'],
 ['propose-voting-only','D','ProtocolGovernor','propose','ProposalCreated','non-executable signal proposal'],
 ['vote-voting-only','D','ProtocolGovernor','castVote','VoteCast','voting-only For600; no execution rights'],
 ['claim-final','V','ProjectVestingVault','claim','Claimed','after end: B total1000CLM; released1000'],
] as const;
export function ledger(budget:any){return STEPS.map(([id,actor,contract,fn,event,transition],i)=>({sequence:i+1,id,actor,chainId:11155111,contract,function:fn,from:null,to:null,nonce:null,valueWei:'0',calldata:null,gasEstimate:null,proposedGasLimit:null,feeSnapshot:null,maximumCostWei:null,ownerApprovedCeilingWei:null,planningReference:budget.transactionRows.find((r:any)=>r.id===id)??null,expectedStateTransition:transition,requiredReceiptEvidence:['dual RPC success receipt','exact hash/from/to/input/nonce/value','canonical block/hash','scoped logs and decoded args','runtime/immutables for deployment','pinned post-state assertions',...(event?[event]:[])],status:'PENDING_INPUTS',transactionHash:null,receipt:null,signingAllowed:false}));}
export function assertFixture(m:any){
  const f=m.fixtures;if(f?.projectToken?.name!=='P510 Test Project'||f.projectToken.symbol!=='CLM'||f.projectToken.initialSupplyRaw!==String(10000n*UNIT)||f.vesting?.allocationRaw!==String(1000n*UNIT)||JSON.stringify(f.voting?.balancesRaw)!==JSON.stringify([String(600n*UNIT),String(400n*UNIT)])||f.governors?.votingDelayBlocks!=='1'||f.governors.votingPeriodBlocks!=='20'||f.governors.proposalThresholdRaw!==String(UNIT)||f.governors.quorumNumerator!=='4'||f.timelock?.minDelaySeconds!=='3600'||f.sandbox?.proposedValue!=='30'||f.sandbox.initialValue!=='20')throw Error('Approved sandbox fixture mismatch');
}
export type Intent={step:number;id:string;chainId:11155111;actor:Address;contract:string;to:Address|null;data:Hex;value:0n;manifestSHA256:string;revision:number;expectedEvent:string;dependencies:string[];digest:string};
export function unsignedIntent(c:Config,a:Artifacts,roles:Roles,step:number,revision:number,window?:WindowDraft,proposalIDs:{timed?:bigint;voting?:bigint}={}):Intent{
  if(!Number.isSafeInteger(step)||step<1||step>18||!Number.isSafeInteger(revision)||revision<0)throw Error('Invalid step/session revision');requireRoles(roles,{ownership:true,testOnly:true});assertFixture(c.manifest);
  const [id,role,name,fn,event]=STEPS[step-1],actor=roles[role];const deps:string[]=[];
  const address=(name:string)=>{const x=c.manifest.contracts.find(x=>x.name===name);if(!x?.address)throw Error('Verified live address PENDING: '+name);deps.push(name);return x.address;};
  const artifact=a[name];if(!artifact||digest(JSON.stringify(artifact.abi))!==c.manifest.contracts.find(x=>x.name===name)?.abiSHA256)throw Error('ABI mismatch');
  let args:readonly unknown[]=[],to:Address|null=null;
  if(id==='deploy-project-token')args=['P510 Test Project','CLM',10000n*UNIT,roles.D];
  else if(id==='deploy-vesting'){if(!window?.points)throw Error('Exact proposed window PENDING');args=[address('ProjectToken'),roles.B,1000n*UNIT,BigInt(window.points.start.unix),BigInt(window.points.cliff.unix),BigInt(window.points.end.unix)];}
  else if(id==='deploy-votes')args=[[roles.D,roles.V],[600n*UNIT,400n*UNIT]];
  else if(id==='deploy-voting-governor'||id==='deploy-atomic-bootstrap')args=[address('GovernanceVotesFixture'),1,20,UNIT,4,...(id==='deploy-atomic-bootstrap'?[3600]:[])];
  else {to=address(name);
    if(id==='approve-allocation')args=[address('ProjectVestingVault'),1000n*UNIT];
    else if(fn==='delegate')args=[actor];
    else if(fn==='propose'||fn==='queue'||fn==='execute'){
      const target=address('SandboxGovernanceConfig'),calldata=encodeFunctionData({abi:a.SandboxGovernanceConfig.abi,functionName:'setDisplayPageSize',args:[30n]}),description=`P510 sandbox ${name} ${c.manifestSHA256}`;
      args=[[target],[0n],[calldata],fn==='propose'?description:keccak256(toHex(description))];
    }else if(fn==='castVote'){const proposal=name==='ProtocolGovernor'?proposalIDs.voting:proposalIDs.timed;if(proposal===undefined||proposal<0n||proposal>=2n**256n)throw Error('Verified proposal ID PENDING');args=[proposal,id==='vote-timed-against'?0:1];}
  }
  if(fn==='constructor'&&keccak256(artifact.bytecode.object)!==(c.manifest.contracts.find(x=>x.name===name) as any)?.creationBytecodeKeccak256)throw Error('Creation bytecode mismatch');
  const data=fn==='constructor'?encodeDeployData({abi:artifact.abi,bytecode:artifact.bytecode.object,args}):encodeFunctionData({abi:artifact.abi,functionName:fn,args});
  const intent={step,id,chainId:11155111 as const,actor,contract:name,to,data,value:0n as const,manifestSHA256:c.manifestSHA256,revision,expectedEvent:event,dependencies:[...new Set(deps)]};
  return {...intent,digest:digest(JSON.stringify(intent,(_,v)=>typeof v==='bigint'?v.toString():v))};
}
export async function verifiedRead(c:Config,pair:readonly Rpc[],a:Artifacts,name:string,fn:string,args:readonly unknown[]=[],point?:Awaited<ReturnType<typeof observeCommonBlock>>){
  const p=point??await observeCommonBlock(c,pair),contract=c.manifest.contracts.find(x=>x.name===name) as (Config['manifest']['contracts'][number]&{expectedImmutableWords?:Hex[]|null})|undefined;
  if(!contract?.address||!Array.isArray(contract.expectedImmutableWords))throw Error('Verified deployed binding PENDING');
  const code=await Promise.all(pair.map(r=>r.read('eth_getCode',[contract.address,toHex(p.block.number)])));if(code[0]!==code[1])throw Error('Code disagreement');verifyContractEvidence(a[name]?.abi,code[0],contract,contract.expectedImmutableWords);
  const data=encodeFunctionData({abi:a[name].abi,functionName:fn,args}),results=await Promise.all(pair.map(r=>r.read('eth_call',[{to:contract.address,data},toHex(p.block.number)])));if(results[0]!==results[1])throw Error('Read state disagreement');await historicalAgreement(pair,p.block.number,p.block.hash);
  return {asOf:p.block,value:decodeFunctionResult({abi:a[name].abi,functionName:fn,data:results[0]}),finalized:false,signingAllowed:false as const};
}
export async function stateSnapshot(c:Config,pair:readonly Rpc[],a:Artifacts,roles?:Roles){
  const p=await observeCommonBlock(c,pair),reads:Record<string,unknown>={};
  const list:[string,string,readonly unknown[]][]=[['ProjectToken','totalSupply',[]],['ProjectToken','balanceOf',roles?[roles.B]:[]],['ProjectVestingVault','beneficiary',[]],['ProjectVestingVault','funded',[]],['ProjectVestingVault','allocation',[]],['ProjectVestingVault','released',[]],['ProjectVestingVault','releasable',[]],['ProtocolGovernor','votingDelay',[]],['ProtocolGovernor','votingPeriod',[]],['TimelockedProtocolGovernor','proposalThreshold',[]],['TimelockController','getMinDelay',[]],['SandboxGovernanceConfig','displayPageSize',[]]];
  for(const [name,fn,args]of list){if(fn==='balanceOf'&&!roles){reads[name+'.'+fn]={status:'PENDING_WALLET'};continue;}if(!c.manifest.contracts.find(x=>x.name===name)?.address){reads[name+'.'+fn]={status:'PENDING_DEPLOYMENT'};continue;}reads[name+'.'+fn]=await verifiedRead(c,pair,a,name,fn,args,p);}
  return {chainId:c.chainId,manifestSHA256:c.manifestSHA256,asOf:p.block,reads,finalized:false,signingAllowed:false};
}
export type Preview=Awaited<ReturnType<typeof simulateIntent>>;
export async function simulateIntent(c:Config,pair:readonly Rpc[],a:Artifacts,intent:Intent){
  if(intent.manifestSHA256!==c.manifestSHA256||intent.chainId!==c.chainId)throw Error('Wrong intent manifest/chain');
  const {digest:boundDigest,...content}=intent;
  if(boundDigest!==digest(JSON.stringify(content,(_,v)=>typeof v==='bigint'?v.toString():v))||intent.value!==0n||intent.id!==STEPS[intent.step-1]?.[0]||intent.contract!==STEPS[intent.step-1]?.[2])throw Error('Intent identity/calldata changed');

  const point=await observeCommonBlock(c,pair),wallet=await observeWallet(c,pair,point.block,intent.actor,undefined);if(!('latest' in wallet))throw Error('Wallet observation unavailable');
  for(const name of intent.dependencies)await verifiedRead(c,pair,a,name,name==='ProjectVestingVault'?'beneficiary':name==='SandboxGovernanceConfig'?'displayPageSize':name==='ProtocolGovernor'||name==='TimelockedProtocolGovernor'?'votingDelay':name==='SandboxGovernanceBootstrap'?'governor':name==='TimelockController'?'getMinDelay':'totalSupply',[],point);
  const pinnedNonces=await Promise.all(pair.map(r=>r.read('eth_getTransactionCount',[intent.actor,toHex(point.block.number)])));if(pinnedNonces.some(n=>BigInt(n)!==wallet.latest))throw Error('Pinned/latest nonce disagreement');
  const payload={from:intent.actor,...(intent.to?{to:intent.to}:{}),data:intent.data,value:'0x0',nonce:toHex(wallet.latest)};
  const results=await Promise.all(pair.map(r=>r.read('eth_call',[payload,toHex(point.block.number)])));if(results[0]!==results[1])throw Error('Simulation disagreement');
  const estimates=await Promise.all(pair.map(r=>r.read('eth_estimateGas',[payload,toHex(point.block.number)])));
  if(estimates.some(x=>typeof x!=='string'||!/^0x[0-9a-f]+$/i.test(x)||BigInt(x)<=0n))throw Error('Invalid gas estimate');const gas=estimates.map(x=>BigInt(x));if((gas[0]>gas[1]?gas[0]-gas[1]:gas[1]-gas[0])*100n>(gas[0]>gas[1]?gas[0]:gas[1])*5n)throw Error('Material gas estimate disagreement');
  const gasLimit=((gas[0]>gas[1]?gas[0]:gas[1])*12000n+9999n)/10000n;
  const headers=await Promise.all(pair.map(r=>r.read('eth_getBlockByNumber',[toHex(point.block.number),false])));if(headers.some(b=>b.hash?.toLowerCase()!==point.block.hash||!/^0x[0-9a-f]+$/i.test(b.gasLimit)||gasLimit>BigInt(b.gasLimit))||BigInt(headers[0].gasLimit)!==BigInt(headers[1].gasLimit))throw Error('Block gas limit exceeded');
  const fees=await observeFees(c,pair),maxCostWei=gasLimit*fees.planningMaxFeeWei;if(wallet.balance<maxCostWei)throw Error('Insufficient test ETH for proposed gas');
  const again=await observeWallet(c,pair,point.block,intent.actor,undefined);if(!('latest' in again)||again.latest!==wallet.latest)throw Error('Nonce changed during preview');await historicalAgreement(pair,point.block.number,point.block.hash);
  let immutableWords:Hex[]|null=null;if(!intent.to){const contract=c.manifest.contracts.find(x=>x.name===intent.contract)!;immutableWords=contract.normalizedRuntime.immutableGroups.map(g=>('0x'+String(results[0]).slice(2+g[0].start*2,2+(g[0].start+32)*2)) as Hex);verifyContractEvidence(a[intent.contract].abi,results[0],contract,immutableWords);}
  return {status:'SIMULATED_UNSIGNED_NOT_APPROVED',intent,nonce:wallet.latest,asOf:point.block,gasEstimates:gas,proposedGasLimit:gasLimit,fees,maxCostWei,immutableWords,requiredApproval:'Final manifest/window and per-tx/wallet/cumulative ceilings; separate transaction approval',ownerApproved:false,signingAllowed:false as const};
}
export type Entry={status:'PREPARED'|'INVALIDATED'|'SUBMISSION_UNKNOWN'|'PENDING'|'REVERTED'|'RECEIPT_VERIFIED_POSTSTATE_PENDING'|'VERIFIED';intentDigest:string;hash:Hex|null};
export function prepareOnce(entries:Record<string,Entry>,step:number,intentDigest:string):Record<string,Entry>{if(entries[step]&&entries[step].status!=='INVALIDATED')throw Error('Duplicate/unknown/reverted step requires explicit reconciliation; no replay');return {...entries,[step]:{status:'PREPARED' as const,intentDigest,hash:null}};}
export function registerHash(entries:Record<string,Entry>,step:number,hash:Hex):Record<string,Entry>{if(!/^0x[0-9a-f]{64}$/i.test(hash))throw Error('Invalid transaction hash');const e=entries[step];if(!e||!(e.status==='PREPARED'||e.status==='INVALIDATED'&&e.hash===null||e.status==='SUBMISSION_UNKNOWN'&&e.hash===null)||Object.values(entries).some(x=>x.hash?.toLowerCase()===hash.toLowerCase()))throw Error('Unknown/duplicate transaction registration denied');return {...entries,[step]:{...e,status:'SUBMISSION_UNKNOWN' as const,hash}};}
export function invalidate(entries:Record<string,Entry>):Record<string,Entry>{return Object.fromEntries(Object.entries(entries).map(([k,e])=>[k,e.status==='PREPARED'?{...e,status:'INVALIDATED' as const}:e]));}
export async function reconcile(c:Config,pair:readonly Rpc[],a:Artifacts,preview:Preview,hash:Hex){
  if(!/^0x[0-9a-f]{64}$/i.test(hash)||preview.intent.manifestSHA256!==c.manifestSHA256)throw Error('Wrong hash/manifest');const point=await observeCommonBlock(c,pair);
  const txs=await Promise.all(pair.map(r=>r.read('eth_getTransactionByHash',[hash]))),receipts=await Promise.all(pair.map(r=>r.read('eth_getTransactionReceipt',[hash])));
  if(txs.some(x=>x===null)||receipts.some(x=>x===null))return {status:'SUBMISSION_UNKNOWN' as const,hash,autoRetry:false,signingAllowed:false};
  const same=(x:any[])=>digest(JSON.stringify(x[0]))===digest(JSON.stringify(x[1]));if(!same(txs)||!same(receipts))throw Error('Transaction/receipt disagreement');
  const t=txs[0],r=receipts[0],i=preview.intent,eq=(x:any,y:any)=>typeof x==='string'&&typeof y==='string'&&x.toLowerCase()===y.toLowerCase();
  if(!eq(t.hash,hash)||!eq(r.transactionHash,hash)||!eq(t.from,i.actor)||!eq(r.from,i.actor)||!eq(t.input,i.data)||BigInt(t.nonce)!==preview.nonce||BigInt(t.value)!==0n||BigInt(t.chainId)!==11155111n||(i.to?!eq(t.to,i.to)||!eq(r.to,i.to):t.to!==null||r.to!==null)||!eq(t.blockHash,r.blockHash)||t.blockNumber!==r.blockNumber)throw Error('Receipt transaction identity mismatch');
  assertActualEnvelope(preview,t);
  const block=BigInt(r.blockNumber);if(block>point.block.number||!/^0x[0-9a-f]{64}$/i.test(r.blockHash))throw Error('Unmined/unverified receipt');await historicalAgreement(pair,block,r.blockHash);
  if(r.status==='0x0')return {status:'REVERTED' as const,hash,autoRetry:false,signingAllowed:false};if(r.status!=='0x1')throw Error('Unknown receipt status');
  if(BigInt(r.gasUsed)>preview.proposedGasLimit||BigInt(r.effectiveGasPrice)>preview.fees.planningMaxFeeWei||BigInt(r.gasUsed)*BigInt(r.effectiveGasPrice)>preview.maxCostWei)throw Error('Receipt fee bound exceeded');
  const address=i.to??r.contractAddress;if(!isAddress(address)||address===zeroAddress)throw Error('Deployment receipt address missing');
  const logs=[];for(const log of r.logs??[]){if(log.removed||!eq(log.transactionHash,hash)||!eq(log.blockHash,r.blockHash)||log.blockNumber!==r.blockNumber)throw Error('Foreign/removed receipt log');if(eq(log.address,address)){const e=decodeEventLog({abi:a[i.contract].abi,data:log.data,topics:log.topics,strict:true});logs.push(e);}}
  if(i.expectedEvent&&!logs.some(e=>e.eventName===i.expectedEvent))throw Error('Expected scoped event missing');
  if(!i.to){const code=await Promise.all(pair.map(p=>p.read('eth_getCode',[address,toHex(block)])));if(code[0]!==code[1]||!preview.immutableWords)throw Error('Deployment code/witness mismatch');verifyContractEvidence(a[i.contract].abi,code[0],c.manifest.contracts.find(x=>x.name===i.contract)!,preview.immutableWords);}
  await historicalAgreement(pair,block,r.blockHash);
  return {status:'RECEIPT_VERIFIED_POSTSTATE_PENDING' as const,hash,block,blockHash:r.blockHash,address,logs,actualGasWei:BigInt(r.gasUsed)*BigInt(r.effectiveGasPrice),confirmations:point.block.number-block,finalized:false,remaining:'Exact getter/balance/log-argument/role matrix/UI/API postconditions and reviewed deployment bindings required before dependent write',autoRetry:false,signingAllowed:false};
}

/** Post-state verification is distinct from receipt success; incomplete bindings never promote the ledger. */
export async function verifyPostconditions(c:Config,pair:readonly Rpc[],a:Artifacts,preview:Preview,receipt:Awaited<ReturnType<typeof reconcile>>,roles:Roles,window?:WindowDraft,ids:{timed?:bigint;voting?:bigint}={}){
  if(receipt.status!=='RECEIPT_VERIFIED_POSTSTATE_PENDING'||!('block' in receipt))throw Error('Canonical successful receipt proof required');
  const point=await observeCommonBlock(c,pair),headers=await Promise.all(pair.map(r=>r.read('eth_getBlockByNumber',[toHex(receipt.block),false])));if(headers.some(b=>b.hash?.toLowerCase()!==receipt.blockHash.toLowerCase()))throw Error('Post-state receipt fork');
  const at={...point,block:{number:receipt.block,hash:receipt.blockHash as Hex,parentHash:headers[0].parentHash as Hex,timestamp:BigInt(headers[0].timestamp)}};
  const i=preview.intent,descriptors=c.manifest.contracts.map(x=>!i.to&&x.name===i.contract?{...x,address:receipt.address,expectedImmutableWords:preview.immutableWords}:x);
  if(c.manifest.contracts.find(x=>x.name===i.contract)?.address&&c.manifest.contracts.find(x=>x.name===i.contract)!.address!.toLowerCase()!==receipt.address.toLowerCase())throw Error('Unexpected deployed binding');
  // Receipt-derived temporary read binding only. Does not mutate/approve the final manifest.
  const readsConfig={...c,manifest:{...c.manifest,contracts:descriptors}},evidence:Record<string,unknown>={};
  const read=async(name:string,fn:string,args:readonly unknown[]=[])=>{const r=await verifiedRead(readsConfig,pair,a,name,fn,args,at);evidence[name+'.'+fn]=r.value;return r.value;};
  const same=(actual:unknown,expected:unknown)=>typeof actual==='string'&&typeof expected==='string'?actual.toLowerCase()===expected.toLowerCase():actual===expected;
  const must=async(name:string,fn:string,args:readonly unknown[],expected:unknown)=>{if(!same(await read(name,fn,args),expected))throw Error('Post-state mismatch: '+name+'.'+fn);};
  const address=(name:string)=>{const x=descriptors.find(x=>x.name===name)?.address;if(!x)throw Error('Reviewed dependency binding PENDING');return x;};
  let proposalID:bigint|undefined;
  try{
    if('execution'in preview&&window?.points&&(at.block.timestamp<BigInt(window.points.anchor.unix)||at.block.timestamp>=BigInt(window.points.reconciliation.unix)||i.step<=4&&at.block.timestamp>=BigInt(window.points.fundCutoff.unix)))throw Error('Receipt outside the approved execution/funding window');
    if(i.id==='deploy-project-token'){const mint=receipt.logs.find(x=>x.eventName==='Transfer')?.args as any;if(!mint||!same(mint.from,zeroAddress)||!same(mint.to,roles.D)||mint.value!==10000n*UNIT)throw Error('Exact scoped initial mint missing');await must('ProjectToken','name',[],'P510 Test Project');await must('ProjectToken','symbol',[],'CLM');await must('ProjectToken','decimals',[],18);await must('ProjectToken','totalSupply',[],10000n*UNIT);await must('ProjectToken','balanceOf',[roles.D],10000n*UNIT);}
    else if(i.id==='deploy-votes'){await must('GovernanceVotesFixture','totalSupply',[],1000n*UNIT);await must('GovernanceVotesFixture','balanceOf',[roles.D],600n*UNIT);await must('GovernanceVotesFixture','balanceOf',[roles.V],400n*UNIT);}
    else if(i.id==='deploy-vesting'){if(!window?.points)throw Error('Exact window PENDING');for(const [fn,v]of [['asset',address('ProjectToken')],['beneficiary',roles.B],['allocation',1000n*UNIT],['start',BigInt(window.points.start.unix)],['cliff',BigInt(window.points.cliff.unix)],['end',BigInt(window.points.end.unix)]])await must('ProjectVestingVault',fn as string,[],v);}
    else if(i.id==='approve-allocation')await must('ProjectToken','allowance',[roles.D,address('ProjectVestingVault')],1000n*UNIT);
    else if(i.id==='fund-vesting'){await must('ProjectVestingVault','funded',[],true);await must('ProjectVestingVault','fundedAllocation',[],1000n*UNIT);await must('ProjectToken','allowance',[roles.D,address('ProjectVestingVault')],0n);await must('ProjectToken','balanceOf',[address('ProjectVestingVault')],1000n*UNIT);}
    else if(i.id==='deploy-voting-governor'){for(const [fn,v]of [['token',address('GovernanceVotesFixture')],['votingDelay',1n],['votingPeriod',20n],['proposalThreshold',UNIT],['quorumNumerator',4n]])await must('ProtocolGovernor',fn as string,[],v);}
    else if(i.id==='deploy-atomic-bootstrap'){for(const [fn,name]of [['timelock','TimelockController'],['config','SandboxGovernanceConfig'],['governor','TimelockedProtocolGovernor']])await must('SandboxGovernanceBootstrap',fn,[],address(name));evidence.roles=await verifySandboxRoles(readsConfig,pair,Object.fromEntries(Object.entries(a).map(([k,v])=>[k,v.abi])));evidence.roleHistory=await verifyRoleHistory(readsConfig,pair,a);await must('SandboxGovernanceConfig','displayPageSize',[],20n);}
    else if(i.id==='delegate-D'||i.id==='delegate-V'){await must('GovernanceVotesFixture','delegates',[i.actor],i.actor);await must('GovernanceVotesFixture','getVotes',[i.actor],i.id==='delegate-D'?600n*UNIT:400n*UNIT);}
    else if(i.id==='claim-partial'||i.id==='claim-final'){
      if(!window?.points)throw Error('Exact window PENDING');const event=receipt.logs.find(x=>x.eventName==='Claimed'),args=event?.args as any;if(!args||!same(args.beneficiary,roles.B)||args.amount<=0n)throw Error('Claim beneficiary/amount mismatch');
      const t=at.block.timestamp,s=BigInt(window.points.start.unix),cliff=BigInt(window.points.cliff.unix),end=BigInt(window.points.end.unix);if(t<cliff||i.id==='claim-final'&&t<end||i.id==='claim-partial'&&t>=end)throw Error('Claim timing mismatch');const vested=t>=end?1000n*UNIT:1000n*UNIT*(t-s)/(end-s);
      if(args.totalReleased!==vested||!same(args.caller,i.actor))throw Error('Claim accounting/caller mismatch');await must('ProjectVestingVault','released',[],vested);await must('ProjectVestingVault','beneficiary',[],roles.B);await must('ProjectToken','balanceOf',[address('ProjectVestingVault')],1000n*UNIT-vested);await must('ProjectToken','balanceOf',[roles.B],vested);
    }else if(i.id.startsWith('propose-')){
      const event=receipt.logs.find(x=>x.eventName==='ProposalCreated'),args=event?.args as any;if(!args||typeof args.proposalId!=='bigint'||!same(args.proposer,roles.D)||args.targets?.length!==1||!same(args.targets[0],address('SandboxGovernanceConfig'))||args.values?.length!==1||args.values[0]!==0n||args.calldatas?.length!==1||!same(args.calldatas[0],encodeFunctionData({abi:a.SandboxGovernanceConfig.abi,functionName:'setDisplayPageSize',args:[30n]}))||args.description!==`P510 sandbox ${i.contract} ${c.manifestSHA256}`)throw Error('Proposal payload/identity mismatch');
      proposalID=args.proposalId;const snapshot=await read(i.contract,'proposalSnapshot',[proposalID]),deadline=await read(i.contract,'proposalDeadline',[proposalID]);if(snapshot!==receipt.block+1n||deadline!==(snapshot as bigint)+20n)throw Error('Proposal snapshot/deadline mismatch');
    }else if(i.id.startsWith('vote-')){
      const id=i.contract==='ProtocolGovernor'?ids.voting:ids.timed;if(id===undefined)throw Error('Canonical proposal ID PENDING');const event=receipt.logs.find(x=>x.eventName==='VoteCast'),args=event?.args as any;if(!args||args.proposalId!==id||!same(args.voter,i.actor)||args.weight!==(i.id==='vote-timed-against'?400n:600n)*UNIT||args.support!==(i.id==='vote-timed-against'?0:1))throw Error('Vote evidence mismatch');
      const totals=await read(i.contract,'proposalVotes',[id]) as readonly bigint[];if(totals[1]!==600n*UNIT||totals[0]!==(i.id==='vote-timed-against'?400n*UNIT:0n)||totals[2]!==0n)throw Error('Vote totals mismatch');
    }else if(i.id==='queue-timed'||i.id==='execute-timed'){
      if(ids.timed===undefined)throw Error('Canonical proposal ID PENDING');await must('TimelockedProtocolGovernor','state',[ids.timed],i.id==='queue-timed'?5:7);
      if(i.id==='queue-timed')await must('TimelockedProtocolGovernor','proposalEta',[ids.timed],at.block.timestamp+3600n);else {await must('SandboxGovernanceConfig','displayPageSize',[],30n);evidence.roles=await verifySandboxRoles(readsConfig,pair,Object.fromEntries(Object.entries(a).map(([k,v])=>[k,v.abi])));evidence.roleHistory=await verifyRoleHistory(readsConfig,pair,a);}
    }else throw Error('Unimplemented post-state policy');
    await historicalAgreement(pair,receipt.block,receipt.blockHash as Hex);
    return {status:'VERIFIED' as const,scope:'THIS_TRANSACTION_CANONICAL_POSTSTATE_ONLY_NOT_FULL_SEPOLIA_ACCEPTANCE',hash:receipt.hash,asOf:at.block,evidence,proposalID,signingAllowed:false as const};
  }catch{return {status:'RECEIPT_VERIFIED_POSTSTATE_PENDING' as const,hash:receipt.hash,asOf:at.block,evidence,reason:'Exact assertions/bindings/child-role history not fully verified; dependent writes blocked',signingAllowed:false as const};}
}

export async function verifyRoleHistory(c:Config,pair:readonly Rpc[],a:Artifacts){
  const descriptor=c.manifest.contracts.find(x=>x.name==='TimelockController') as any,governor=c.manifest.contracts.find(x=>x.name==='TimelockedProtocolGovernor')?.address;
  if(!descriptor?.address||!descriptor.deploymentBlock||!/^0x[0-9a-f]{64}$/i.test(descriptor.creationTransactionHash??'')||!governor)throw Error('Canonical atomic role creation binding PENDING');
  const point=await observeCommonBlock(c,pair),from=BigInt(descriptor.deploymentBlock);if(from>point.block.number)throw Error('Future role deployment block');
  await verifiedRead(c,pair,a,'TimelockController','DEFAULT_ADMIN_ROLE',[],point);
  const abi=a.TimelockController.abi,granted=keccak256(toHex('RoleGranted(bytes32,address,address)')),revoked=keccak256(toHex('RoleRevoked(bytes32,address,address)')),sets=new Map<string,Set<string>>();let count=0;
  for(let start=from;start<=point.block.number;start+=2000n){const end=start+1999n>point.block.number?point.block.number:start+1999n;
    const both=await Promise.all(pair.map(r=>r.read('eth_getLogs',[{address:descriptor.address,fromBlock:toHex(start),toBlock:toHex(end),topics:[[granted,revoked]]}])));
    if(!Array.isArray(both[0])||both[0].length>1000||digest(JSON.stringify(both[0]))!==digest(JSON.stringify(both[1])))throw Error('Role history disagreement/limit');
    let previous=-1n;for(const log of both[0]){const n=BigInt(log.blockNumber),order=n*2n**64n+BigInt(log.transactionIndex)*2n**32n+BigInt(log.logIndex);
      if(log.removed||log.address?.toLowerCase()!==descriptor.address.toLowerCase()||n<start||n>end||order<=previous||log.transactionHash?.toLowerCase()!==descriptor.creationTransactionHash.toLowerCase())throw Error('Unexpected/foreign/post-bootstrap role mutation');previous=order;
      await historicalAgreement(pair,n,log.blockHash);const decoded=decodeEventLog({abi,topics:log.topics,data:log.data,strict:true}),args=decoded.args as any;if(!args||!isAddress(args.account))throw Error('Invalid role event');const role=String(args.role).toLowerCase(),members=sets.get(role)??new Set<string>();
      if(decoded.eventName==='RoleGranted')members.add(args.account.toLowerCase());else if(decoded.eventName==='RoleRevoked')members.delete(args.account.toLowerCase());else throw Error('Unexpected role event');sets.set(role,members);count++;
    }
  }
  const expected=new Map([[`0x${'0'.repeat(64)}`,descriptor.address.toLowerCase()],...['PROPOSER_ROLE','EXECUTOR_ROLE','CANCELLER_ROLE'].map(role=>[keccak256(toHex(role)),governor.toLowerCase()] as [string,string])]);
  if(count!==6||sets.size!==4)throw Error('Incomplete/unexpected atomic role history');for(const [role,holder]of expected)if(sets.get(role)?.size!==1||!sets.get(role)?.has(holder))throw Error('Unexpected remaining role member');
  await historicalAgreement(pair,point.block.number,point.block.hash);return {status:'VERIFIED_FULL_ROLE_EVENT_HISTORY',fromBlock:from,asOf:point.block,eventCount:count,unknownMembers:false,signingAllowed:false};
}
