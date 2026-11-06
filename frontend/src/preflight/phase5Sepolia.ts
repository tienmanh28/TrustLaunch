import {isAddress,keccak256,sha256,toHex,zeroAddress,type Address,type Hex} from 'viem';
import {boundedRead,ReadDeadlineError,RPC_READ_TIMEOUT_MS} from './phase5Request';

export const CANDIDATE='39781ebcc048ac84c2a64f0494ed6f9a993406d6';
export const CHAIN=11155111;
export const PROFILE='phase5-sepolia-readiness';
export const PROPOSED_RPC=Object.freeze([
  Object.freeze({id:'publicnode',operator:'Allnodes / PublicNode',url:'https://ethereum-sepolia-rpc.publicnode.com/'}),
  Object.freeze({id:'tenderly',operator:'Tenderly',url:'https://sepolia.gateway.tenderly.co/'}),
] as const);
export const digest=(text:string)=>sha256(toHex(text)).slice(2);
export type RuntimeProfile={bytes:number;immutableGroups:readonly (readonly {start:number;length:number}[])[];keccak256:Hex};
export type ContractDraft={name:string;address:Address|null;abiSHA256:string;normalizedRuntime:RuntimeProfile};
export type RpcSource={id:string;url:string};
export type Manifest={status:string;executionAllowed:boolean;ownerApproval:unknown;sourceSHA:string;network:{chainId:number;rpcA:RpcSource;rpcB:RpcSource};testOrigin:{proposed:string};contracts:ContractDraft[]};
export type Config=Readonly<{profile:typeof PROFILE;chainId:typeof CHAIN;manifestSHA256:string;manifest:Manifest;origin:string;maxBlockAgeSeconds:number;signingAllowed:false}>;
export function configure(raw:string|undefined,input:{optIn:boolean;profile:string;chainId:number;candidateSHA:string;manifestSHA256:string;origin:string;maxBlockAgeSeconds:number}):Config {
  if(!input.optIn||input.profile!==PROFILE||input.chainId!==CHAIN||input.candidateSHA!==CANDIDATE)throw Error('Explicit Sepolia readiness opt-in/candidate/chain required');
  if(!raw||!/^[a-f0-9]{64}$/.test(input.manifestSHA256)||digest(raw)!==input.manifestSHA256)throw Error('Missing or mismatched exact manifest');
  const m=JSON.parse(raw) as Manifest;
  if(m.sourceSHA!==CANDIDATE||m.network?.chainId!==CHAIN||m.status!=='PROPOSED_NOT_EXECUTABLE'||m.executionAllowed!==false||m.ownerApproval!==null)throw Error('Only proposed non-executable manifest supported');
  const selected=[m.network.rpcA,m.network.rpcB];
  if(selected.some((s,i)=>!s||s.id!==PROPOSED_RPC[i].id||s.url!==PROPOSED_RPC[i].url))throw Error('Manifest RPC selection outside reviewed proposal');
  if(input.origin!=='http://127.0.0.1:4337'||m.testOrigin?.proposed!==input.origin)throw Error('Wrong test origin');
  if(!Number.isSafeInteger(input.maxBlockAgeSeconds)||input.maxBlockAgeSeconds<1||input.maxBlockAgeSeconds>300)throw Error('Explicit bounded block freshness required');
  const expected=['ProjectToken','ProjectVestingVault','GovernanceVotesFixture','ProtocolGovernor','SandboxGovernanceBootstrap','TimelockController','SandboxGovernanceConfig','TimelockedProtocolGovernor'];
  if(!Array.isArray(m.contracts)||m.contracts.length!==8||new Set(m.contracts.map(c=>c.name)).size!==8||expected.some(n=>!m.contracts.some(c=>c.name===n)))throw Error('Incomplete contract identity');
  const addresses=new Set<string>();
  for(const c of m.contracts){if(!/^[a-f0-9]{64}$/.test(c.abiSHA256)||!/^0x[a-f0-9]{64}$/.test(c.normalizedRuntime?.keccak256))throw Error('ABI/runtime fingerprint missing');validateRanges(c.normalizedRuntime);
    if(c.address!==null){if(!isAddress(c.address)||c.address===zeroAddress||addresses.has(c.address.toLowerCase()))throw Error('Invalid/duplicate deployment address');addresses.add(c.address.toLowerCase());}}
  // Freeze the parsed snapshot. No caller can mutate its bound manifest after validation.
  const freeze=(v:any):any=>{if(v&&typeof v==='object'){Object.values(v).forEach(freeze);Object.freeze(v);}return v;};
  return Object.freeze({profile:PROFILE,chainId:CHAIN,manifestSHA256:input.manifestSHA256,manifest:freeze(m),origin:input.origin,maxBlockAgeSeconds:input.maxBlockAgeSeconds,signingAllowed:false});
}
function validateRanges(p:RuntimeProfile){
  if(!Number.isSafeInteger(p.bytes)||p.bytes<1||!Array.isArray(p.immutableGroups))throw Error('Invalid runtime profile');
  const occupied=new Set<number>();for(const group of p.immutableGroups){if(!Array.isArray(group)||group.length===0)throw Error('Invalid immutable group');for(const r of group){
    if(!Number.isSafeInteger(r.start)||r.start<0||r.length!==32||r.start+r.length>p.bytes)throw Error('Invalid immutable range');
    for(let i=r.start;i<r.start+r.length;++i){if(occupied.has(i))throw Error('Overlapping immutable range');occupied.add(i);}}}
}
export function verifyContractEvidence(abi:unknown,code:Hex|undefined,contract:ContractDraft,expectedImmutableWords:readonly Hex[]){
  if(!Array.isArray(abi)||digest(JSON.stringify(abi))!==contract.abiSHA256)throw Error('ABI mismatch');
  const p=contract.normalizedRuntime;validateRanges(p);
  if(!code||!/^0x(?:[a-fA-F0-9]{2})+$/.test(code)||code.length!==2+p.bytes*2)throw Error('Runtime size/code mismatch');
  if(expectedImmutableWords.length!==p.immutableGroups.length||expectedImmutableWords.some(w=>!/^0x[a-fA-F0-9]{64}$/.test(w)))throw Error('Reviewed immutable binding witnesses required');
  let normalized=code.slice(2).toLowerCase();
  p.immutableGroups.forEach((group,i)=>{for(const r of group){const word=code.slice(2+r.start*2,2+(r.start+r.length)*2).toLowerCase();if(word!==expectedImmutableWords[i].slice(2).toLowerCase())throw Error('Immutable binding mismatch');normalized=normalized.slice(0,r.start*2)+'0'.repeat(r.length*2)+normalized.slice((r.start+r.length)*2);}});
  if(keccak256(`0x${normalized}`)!==p.keccak256)throw Error('Runtime template mismatch');
  return {ABI:true,runtime:true,signingAllowed:false as const};
}
export function verifyWalletContext(c:Config,expected:Address,session:{account?:Address;chainId?:number}){
  if(!isAddress(expected)||expected===zeroAddress||!session.account||!isAddress(session.account)||session.account.toLowerCase()!==expected.toLowerCase()||session.chainId!==c.chainId)throw Error('Wrong wallet/account/chain');
  return {account:session.account,chainId:c.chainId,signingAllowed:false as const};
}
export function walletChecklist(assignments:Record<string,string|null|undefined>){
  const roles=['D','B','V','K'],known=new Set<string>();
  const entries=roles.map(role=>{const address=assignments[role];if(!address)return {role,address:null,status:'PENDING' as const};
    if(!isAddress(address)||address===zeroAddress)throw Error('Invalid test wallet address');
    if(known.has(address.toLowerCase()))throw Error('Test wallet role separation violated');known.add(address.toLowerCase());
    return {role,address,status:'FORMAT_VERIFIED' as const};});
  return {status:entries.slice(0,3).some(e=>e.address===null)?'PENDING':'ADDRESS_FORMAT_AND_SEPARATION_VERIFIED',roles:entries,
    optionalKeeper:'K may remain unassigned; V is the proposed permissionless keeper',chainId:CHAIN,walletSessionChain:'PENDING',testETHBudget:'PENDING',noRealFinancialAssetsAttestation:'PENDING_OWNER_ATTESTATION',signingAllowed:false as const};
}
export const READ_METHODS:readonly string[]=Object.freeze(['eth_chainId','eth_blockNumber','eth_getBlockByNumber','eth_getCode','eth_getBalance','eth_getTransactionCount','eth_getTransactionByHash','eth_getTransactionReceipt','eth_getLogs','eth_call','eth_feeHistory','eth_maxPriorityFeePerGas','eth_estimateGas']);
export type Rpc={id:string;read:(method:string,params:readonly unknown[])=>Promise<any>};
export type RpcObservation={provider:string;method:string;httpStatus?:number;rpcErrorCode?:number;classification:string;latencyMs:number;observedUTC:string};
export class RpcReadError extends Error {
  constructor(readonly observation:RpcObservation){super('RPC '+observation.provider+' unavailable; no retry/fallback');}
}
function selectedPair(c:Config,rpcs:readonly {id:string}[]){
  if(rpcs.length!==2||rpcs.some((r,i)=>r.id!==[c.manifest.network.rpcA,c.manifest.network.rpcB][i].id))throw Error('RPC pair differs from pinned manifest');
}
export function rpcPair(c:Config,sources:readonly RpcSource[],fetcher:typeof fetch=(...args)=>globalThis.fetch(...args),observations:RpcObservation[]=[],parentSignal?:AbortSignal):readonly Rpc[]{
  if(c.profile!==PROFILE||c.chainId!==CHAIN||c.signingAllowed!==false||sources.length!==2||new Set(sources.map(s=>s.id)).size!==2)throw Error('Two explicit distinct RPC providers required');
  selectedPair(c,sources);
  let requestId=0;
  return Object.freeze(sources.map(s=>{
    const approved=PROPOSED_RPC.find(p=>p.id===s.id);if(!approved||new URL(s.url).href!==approved.url)throw Error('RPC URL outside explicit public proposals');
    return Object.freeze({id:s.id,async read(method:string,params:readonly unknown[]){
      if(!READ_METHODS.includes(method))throw Error('Read-only RPC method denied');
      const id=++requestId,start=performance.now();let httpStatus:number|undefined,rpcErrorCode:number|undefined,classification='NETWORK_CONNECTIVITY';
      const observe=()=>({provider:s.id,method,httpStatus,rpcErrorCode,classification,latencyMs:Math.round((performance.now()-start)*10)/10,observedUTC:new Date().toISOString()});
      try{const result=await boundedRead(async signal=>{const r=await fetcher(approved.url,{method:'POST',redirect:'error',signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id,method,params})});
        httpStatus=r.status;if(!r.ok){classification=r.status===429?'RATE_LIMITING':[401,403].includes(r.status)?'CREDENTIAL_OR_ACCESS_POLICY_REJECTED':[400,404].includes(r.status)?'UNSUPPORTED_REQUEST_OR_ENDPOINT':r.status>=500?'PROVIDER_ERROR_RESPONSE':'HTTP_FAILURE';throw Error();}
        classification='MALFORMED_RPC_RESPONSE';const b=await r.json();if(b.jsonrpc!=='2.0'||b.id!==id||!Object.hasOwn(b,'result')||b.error){rpcErrorCode=typeof b.error?.code==='number'?b.error.code:undefined;if(rpcErrorCode!==undefined)classification=rpcErrorCode===-32601?'UNSUPPORTED_METHOD':'RPC_ERROR_RESPONSE';throw Error();}
        return b.result;},RPC_READ_TIMEOUT_MS,parentSignal);
        classification='SUCCESS';observations.push(observe());return result;
      }catch(error){if(error instanceof ReadDeadlineError)classification='TIMEOUT';else if(parentSignal?.aborted)classification='CANCELLED';const detail=observe();observations.push(detail);throw new RpcReadError(detail);}
    }});
  }));
}
const quantity=(v:unknown)=>{if(typeof v!=='string'||!/^0x(?:0|[1-9a-fA-F][0-9a-fA-F]*)$/.test(v))throw Error('Invalid RPC quantity');return BigInt(v);};
const hash=(v:unknown):v is Hex=>typeof v==='string'&&/^0x[a-fA-F0-9]{64}$/.test(v);
function header(v:any){if(!v||!hash(v.hash)||!hash(v.parentHash))throw Error('Unverified block');return {number:quantity(v.number),hash:v.hash.toLowerCase() as Hex,parentHash:v.parentHash.toLowerCase() as Hex,timestamp:quantity(v.timestamp)};}
export async function observeCommonBlock(c:Config,rpcs:readonly Rpc[],nowSeconds=BigInt(Math.floor(Date.now()/1000))){
  selectedPair(c,rpcs);
  const chains=await Promise.all(rpcs.map(r=>r.read('eth_chainId',[])));if(chains.some(x=>quantity(x)!==BigInt(c.chainId)))throw Error('Wrong RPC chain');
  const reportedHeights=await Promise.all(rpcs.map(async r=>quantity(await r.read('eth_blockNumber',[]))));
  const latest=await Promise.all(rpcs.map(async r=>header(await r.read('eth_getBlockByNumber',['latest',false]))));
  if(latest.some((b,i)=>b.number<reportedHeights[i]))throw Error('RPC returned shorter latest header');
  const number=latest[0].number<latest[1].number?latest[0].number:latest[1].number;
  const blocks=await Promise.all(rpcs.map(async r=>header(await r.read('eth_getBlockByNumber',[toHex(number),false]))));
  const same=(a:ReturnType<typeof header>,b:ReturnType<typeof header>)=>a.number===b.number&&a.hash===b.hash&&a.parentHash===b.parentHash&&a.timestamp===b.timestamp;
  if(blocks.some(b=>b.number!==number)||!same(blocks[0],blocks[1]))throw Error('RPC block hash/header disagreement');
  if(blocks[0].timestamp>nowSeconds+15n||nowSeconds-blocks[0].timestamp>BigInt(c.maxBlockAgeSeconds))throw Error('RPC block stale/future timestamp');
  const again=await Promise.all(rpcs.map(async r=>header(await r.read('eth_getBlockByNumber',[toHex(number),false]))));
  if(again.some(b=>!same(b,blocks[0])))throw Error('Reorg during observation');
  return {chainId:c.chainId,block:blocks[0],latest:latest.map(b=>b.number),reportedHeights,freshnessSeconds:nowSeconds-blocks[0].timestamp,providerIDs:rpcs.map(r=>r.id),finalized:false,signingAllowed:false as const};
}
export async function observeWallet(c:Config,rpcs:readonly Rpc[],block:{number:bigint;hash:Hex},account:Address|undefined,approvedCeilingWei:bigint|undefined){
  if(!account)return {status:'UNKNOWN' as const,reason:'Owner test wallet address missing',signingAllowed:false as const};
  verifyWalletContext(c,account,{account,chainId:c.chainId});
  selectedPair(c,rpcs);
  const chains=await Promise.all(rpcs.map(r=>r.read('eth_chainId',[])));if(chains.some(x=>quantity(x)!==BigInt(c.chainId)))throw Error('Wrong RPC chain');
  const data=await Promise.all(rpcs.map(async r=>({latest:quantity(await r.read('eth_getTransactionCount',[account,'latest'])),pending:quantity(await r.read('eth_getTransactionCount',[account,'pending'])),balance:quantity(await r.read('eth_getBalance',[account,toHex(block.number)]))})));
  if(data[0].latest!==data[1].latest||data[0].pending!==data[1].pending||data[0].balance!==data[1].balance)throw Error('Wallet nonce/balance disagreement');
  if(data[0].pending!==data[0].latest)throw Error('Pending transaction reconciliation required');
  const after=await Promise.all(rpcs.map(async r=>header(await r.read('eth_getBlockByNumber',[toHex(block.number),false]))));if(after.some(b=>b.number!==block.number||b.hash!==block.hash))throw Error('Wallet observation reorg');
  if(approvedCeilingWei!==undefined&&(approvedCeilingWei<0n||data[0].balance<approvedCeilingWei))throw Error('Insufficient balance for reviewed ceiling');
  return {status:approvedCeilingWei===undefined?'UNKNOWN' as const:'OBSERVED' as const,...data[0],reason:approvedCeilingWei===undefined?'Owner budget ceiling missing':'Read-only sample; no transaction authority',signingAllowed:false as const};
}
