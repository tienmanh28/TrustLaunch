/** Separate Sepolia observation adapter. Never imports local-only indexer, wallet clients or write gateways. */
import {decodeEventLog,decodeFunctionResult,encodeFunctionData,isAddress,toHex,zeroAddress,type Abi,type Hex} from 'viem';
import {digest,observeCommonBlock,verifyContractEvidence,type Config,type Rpc} from './phase5Sepolia';
/** Cross-provider agreement over explicit consensus fields only: provider key order and extras (e.g. blockTimestamp, blobGasUsed) are ignored; hex is compared case-insensitively. */
const TX_FIELDS=['hash','from','to','input','nonce','value','gas','type','chainId','maxFeePerGas','maxPriorityFeePerGas','blockHash','blockNumber','transactionIndex','r','s','v','yParity'],RECEIPT_FIELDS=['transactionHash','status','blockHash','blockNumber','transactionIndex','gasUsed','cumulativeGasUsed','effectiveGasPrice','contractAddress','logsBloom','from','to','type'],LOG_FIELDS=['address','topics','data','logIndex','blockHash','blockNumber','transactionHash','transactionIndex','removed'];
const field=(x:unknown):unknown=>x===undefined||x===null?null:typeof x==='string'?x.toLowerCase():Array.isArray(x)?x.map(field):x;
const pick=(x:any,keys:readonly string[]):any=>x&&typeof x==='object'&&!Array.isArray(x)?keys.map(k=>[k,field(x[k])]):x;
export const canonicalLogs=(x:any)=>Array.isArray(x)?x.map(l=>pick(l,LOG_FIELDS)):x;
export const canonicalTransaction=(t:any)=>pick(t,['0x0','0x1'].includes(String(t?.type).toLowerCase())?[...TX_FIELDS,'gasPrice']:TX_FIELDS);
export const canonicalReceipt=(r:any)=>r&&typeof r==='object'&&!Array.isArray(r)?[...pick(r,RECEIPT_FIELDS),['logs',canonicalLogs(r.logs)]]:r;
export function sameAcrossProviders(both:readonly unknown[],canonical:(x:any)=>unknown){return both.length===2&&digest(JSON.stringify(canonical(both[0])))===digest(JSON.stringify(canonical(both[1])));}
export function assertLoopbackRequest(method:string,host:string|undefined,origin:string|undefined,path:string){
  if(host!=='127.0.0.1:4337'||origin!==undefined&&origin!=='http://127.0.0.1:4337')throw Error('Loopback origin/host required');
  if(method!=='GET'||!['/','/api/phase5/health','/api/phase5/events'].includes(path))throw Error('Read-only known route required');
}
export function enforceBudget(rows:readonly {gasLimit:bigint;maxFee:bigint;value:bigint;gasCeiling:bigint;feeCeiling:bigint}[],totalCeiling:bigint|undefined,reserveBps=11000n){
  if(!rows.length||totalCeiling===undefined||totalCeiling<=0n||reserveBps<10000n)throw Error('Approved budget required');
  let total=0n;for(const r of rows){if(r.gasLimit<=0n||r.maxFee<=0n||r.value!==0n||r.gasLimit>r.gasCeiling||r.maxFee>r.feeCeiling)throw Error('Transaction ceiling exceeded');total+=r.gasLimit*r.maxFee;}
  const worstCaseWei=(total*reserveBps+9999n)/10000n;if(worstCaseWei>totalCeiling)throw Error('Total ceiling exceeded');return {worstCaseWei,signingAllowed:false as const};
}
export async function historicalAgreement(pair:readonly Rpc[],number:bigint,expected:Hex){
  const blocks=await Promise.all(pair.map(r=>r.read('eth_getBlockByNumber',[toHex(number),false])));
  if(blocks.length!==2||blocks.some(b=>b?.number!==toHex(number)||b?.hash?.toLowerCase()!==expected.toLowerCase()))throw Error('Historical block disagreement');
  return {number,hash:expected,verified:true};
}
export async function observeFees(c:Config,pair:readonly Rpc[]){
  const point=await observeCommonBlock(c,pair);
  const fees=await Promise.all(pair.map(async r=>{const b=await r.read('eth_getBlockByNumber',[toHex(point.block.number),false]);const tip=await r.read('eth_maxPriorityFeePerGas',[]);
    if(b?.hash?.toLowerCase()!==point.block.hash||!/^0x[0-9a-f]+$/i.test(b.baseFeePerGas)||!/^0x[0-9a-f]+$/i.test(tip))throw Error('Unverified live fee observation');return {provider:r.id,baseFeeWei:BigInt(b.baseFeePerGas),prioritySuggestionWei:BigInt(tip)};}));
  if(fees[0].baseFeeWei!==fees[1].baseFeeWei)throw Error('Fee base disagreement');
  const history=await Promise.all(pair.map(r=>r.read('eth_feeHistory',['0x1',toHex(point.block.number),[50]])));
  for(const h of history)if(!h||BigInt(h.oldestBlock)!==point.block.number||!Array.isArray(h.baseFeePerGas)||h.baseFeePerGas.length!==2||BigInt(h.baseFeePerGas[0])!==fees[0].baseFeeWei||!Array.isArray(h.gasUsedRatio)||h.gasUsedRatio.length!==1||!Number.isFinite(h.gasUsedRatio[0])||h.gasUsedRatio[0]<0||h.gasUsedRatio[0]>1)throw Error('Fee history mismatch');

  await historicalAgreement(pair,point.block.number,point.block.hash);
  return {point,fees,feeHistory:history,planningMaxFeeWei:2n*fees[0].baseFeeWei+fees.reduce((a,b)=>a>b.prioritySuggestionWei?a:b.prioritySuggestionWei,0n),ownerApproved:false,exactPayloadEstimates:'PENDING',signingAllowed:false as const};
}
export async function indexSepoliaEvents(c:Config,pair:readonly Rpc[],abis:Record<string,Abi>,from:bigint){
  const contracts=c.manifest.contracts as readonly (Config['manifest']['contracts'][number]&{expectedImmutableWords?:Hex[]|null;deploymentBlock?:string|null})[];
  if(contracts.some(x=>!x.address||!x.deploymentBlock||!Array.isArray(x.expectedImmutableWords)))throw Error('Verified deployment addresses/blocks/immutable witnesses PENDING');
  const point=await observeCommonBlock(c,pair);
  if(from<0n||from>point.block.number||point.block.number-from>2000n)throw Error('Explicit bounded event window required');
  const events:unknown[]=[];
  for(const contract of contracts){const effectiveFrom=from>BigInt(contract.deploymentBlock!)?from:BigInt(contract.deploymentBlock!);if(effectiveFrom>point.block.number)throw Error('Future deployment block');
    const code=await Promise.all(pair.map(r=>r.read('eth_getCode',[contract.address,toHex(point.block.number)])));
    if(code[0]!==code[1])throw Error('Code disagreement');verifyContractEvidence(abis[contract.name],code[0],contract,contract.expectedImmutableWords!);
    const logs=await Promise.all(pair.map(r=>r.read('eth_getLogs',[{address:contract.address,fromBlock:toHex(effectiveFrom),toBlock:toHex(point.block.number)}])));
    if(!Array.isArray(logs[0])||logs[0].length>1000||!sameAcrossProviders(logs,canonicalLogs))throw Error('Event disagreement/limit');
    const identities=new Set<string>();
    for(const log of logs[0]){if(log.removed||log.address?.toLowerCase()!==contract.address!.toLowerCase()||!/^0x[0-9a-f]{64}$/i.test(log.transactionHash)||!/^0x[0-9a-f]{64}$/i.test(log.blockHash)||!/^0x[0-9a-f]+$/i.test(log.logIndex)||!/^0x[0-9a-f]+$/i.test(log.blockNumber))throw Error('Foreign/unmined event');
      const n=BigInt(log.blockNumber);if(n<effectiveFrom||n>point.block.number)throw Error('Event outside window');await historicalAgreement(pair,n,log.blockHash);
      const key=log.transactionHash+':'+log.logIndex;if(identities.has(key))throw Error('Duplicate event');identities.add(key);
      const decoded=decodeEventLog({abi:abis[contract.name],data:log.data,topics:log.topics,strict:true});events.push({contract:contract.name,blockNumber:n,transactionHash:log.transactionHash,logIndex:log.logIndex,eventName:decoded.eventName,args:decoded.args});}
  }
  await historicalAgreement(pair,point.block.number,point.block.hash);
  return {chainId:c.chainId,namespace:`sepolia/${c.chainId}/${c.manifestSHA256}`,asOf:point.block,finalized:false,events,projection:'bounded canonical decoded events; no persisted proposal-state claims',signingAllowed:false as const};
}

/** Privilege reconciliation only. This never grants roles or constructs a write. */
export async function verifySandboxRoles(c:Config,pair:readonly Rpc[],abis:Record<string,Abi>){
  const draft=c.manifest as Config['manifest']&{wallets:Record<string,{address:string|null}>};
  const byName=(name:string)=>{const x=draft.contracts.find(x=>x.name===name);if(!x?.address)throw Error('Deployment assignments PENDING');return x.address;};
  const timed=byName('TimelockedProtocolGovernor'),timelock=byName('TimelockController'),sandbox=byName('SandboxGovernanceConfig'),boot=byName('SandboxGovernanceBootstrap');
  const actors=['D','B','V'].map(k=>draft.wallets?.[k]?.address);if(draft.wallets?.K?.address)actors.push(draft.wallets.K.address);if(actors.some(a=>!a||!isAddress(a)||a===zeroAddress))throw Error('Wallet roles PENDING');
  const point=await observeCommonBlock(c,pair);
  const call=async(name:string,fn:string,args:readonly unknown[]=[])=>{const abi=abis[name];if(!Array.isArray(abi)||digest(JSON.stringify(abi))!==draft.contracts.find(x=>x.name===name)?.abiSHA256)throw Error('ABI mismatch');
    const data=encodeFunctionData({abi,functionName:fn,args}),result=await Promise.all(pair.map(r=>r.read('eth_call',[{to:byName(name),data},toHex(point.block.number)])));
    if(result[0]!==result[1])throw Error('Role/getter disagreement');return decodeFunctionResult({abi,functionName:fn,data:result[0]});};
  const eq=(a:unknown,b:string)=>typeof a==='string'&&a.toLowerCase()===b.toLowerCase();
  for(const [contract,fn,expected]of [['SandboxGovernanceBootstrap','governor',timed],['SandboxGovernanceBootstrap','timelock',timelock],['SandboxGovernanceBootstrap','config',sandbox],['TimelockedProtocolGovernor','timelock',timelock],['TimelockedProtocolGovernor','sandbox',sandbox],['SandboxGovernanceConfig','timelock',timelock]])if(!eq(await call(contract,fn),expected))throw Error('Bootstrap immutable/getter binding mismatch');
  if(await call('TimelockController','getMinDelay')!==3600n)throw Error('Timelock delay mismatch');
  for(const role of ['PROPOSER_ROLE','EXECUTOR_ROLE','CANCELLER_ROLE','DEFAULT_ADMIN_ROLE']){const id=await call('TimelockController',role),holder=role==='DEFAULT_ADMIN_ROLE'?timelock:timed;
    if(await call('TimelockController','hasRole',[id,holder])!==true)throw Error('Intended role missing');
    for(const account of [...actors,boot,zeroAddress,...(role==='DEFAULT_ADMIN_ROLE'?[timed]:[])])if(await call('TimelockController','hasRole',[id,account])!==false)throw Error('Unexpected role holder');}
  await historicalAgreement(pair,point.block.number,point.block.hash);
  return {asOf:point.block,roles:'VERIFIED_KNOWN_ACTORS_AT_PINNED_BLOCK',roleHistory:'Full role-event history still required to exclude unknown actors',signingAllowed:false as const};
}
