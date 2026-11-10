import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {expect,it,vi} from 'vitest';
import {decodeFunctionData,encodeAbiParameters,encodeFunctionResult,parseAbi,keccak256,toHex,type Abi,type Hex} from 'viem';
import {assertLoopbackRequest,enforceBudget,historicalAgreement,indexSepoliaEvents,observeFees,verifySandboxRoles} from './phase5Readiness';
import {CANDIDATE,CHAIN,PROFILE,configure,digest,type Config,type Rpc} from './phase5Sepolia';
const raw=readFileSync(resolve(import.meta.dirname,'../../../docs/phase5-sepolia-preflight/MANIFEST.proposed.json'),'utf8');
const make=(text=raw)=>configure(text,{optIn:true,profile:PROFILE,chainId:CHAIN,candidateSHA:CANDIDATE,manifestSHA256:digest(text),origin:'http://127.0.0.1:4337',maxBlockAgeSeconds:120});
const h=`0x${'1'.repeat(64)}` as Hex,b={number:'0xa',hash:h,parentHash:h,timestamp:toHex(BigInt(Math.floor(Date.now()/1000))),baseFeePerGas:'0x64'};
function pair(patch:Record<string,unknown>={}):Rpc[]{return ['publicnode','tenderly'].map(id=>({id,read:vi.fn(async(m:string,p:readonly any[])=>{
  if(m==='eth_chainId')return '0xaa36a7';if(m==='eth_blockNumber')return '0xa';if(m==='eth_getBlockByNumber')return b;
  if(m==='eth_feeHistory')return {oldestBlock:'0xa',baseFeePerGas:['0x64','0x65'],gasUsedRatio:[0.5]};
  if(m==='eth_maxPriorityFeePerGas')return id==='publicnode'?'0x2':'0x3';if(m==='eth_getCode')return patch.badCode?'0x01':'0x00';
  if(m==='eth_getLogs')return patch.logs??[];throw Error('Unexpected method');
})}));}
it.each([['POST','127.0.0.1:4337',undefined,'/'],['GET','evil.example:4337',undefined,'/'],['GET','localhost:4337',undefined,'/'],['GET','127.0.0.1:4337','https://evil.example','/api/phase5/health'],['GET','127.0.0.1:4337',undefined,'/fund'],['GET','127.0.0.1:4337',undefined,'/api/phase5/health?url=evil']])('denies loopback boundary violation %s %s %s %s',(method,host,origin,path)=>expect(()=>assertLoopbackRequest(method!,host,origin,path!)).toThrow());
it('permits only explicit local GET routes with same origin',()=>{for(const path of ['/','/api/phase5/health','/api/phase5/events'])expect(()=>assertLoopbackRequest('GET','127.0.0.1:4337','http://127.0.0.1:4337',path)).not.toThrow();});
const row={gasLimit:100n,maxFee:2n,value:0n,gasCeiling:100n,feeCeiling:2n};
it('budget exact boundary with reserve never enables signing',()=>expect(enforceBudget([row],220n)).toEqual({worstCaseWei:220n,signingAllowed:false}));
it.each([undefined,0n,219n])('rejects missing or insufficient total ceiling %s',cap=>expect(()=>enforceBudget([row],cap)).toThrow());
it.each([{gasLimit:101n},{maxFee:3n},{value:1n},{gasLimit:0n},{maxFee:0n}])('rejects unsafe transaction budget',patch=>expect(()=>enforceBudget([{...row,...patch}],1000n)).toThrow());
it('requires nonempty rows and a bounded reserve policy',()=>{expect(()=>enforceBudget([],1n)).toThrow();expect(()=>enforceBudget([row],1000n,9999n)).toThrow();});
it('checks pinned historical block, not merely same latest head',async()=>{expect((await historicalAgreement(pair(),10n,h)).verified).toBe(true);await expect(historicalAgreement(pair(),10n,`0x${'2'.repeat(64)}`)).rejects.toThrow(/Historical/);});
it('live fee observations separate provider tips and leave Owner ceiling unapproved',async()=>{const r=await observeFees(make(),pair());expect(r.planningMaxFeeWei).toBe(203n);expect(r.fees.map(x=>x.prioritySuggestionWei)).toEqual([2n,3n]);expect(r.ownerApproved).toBe(false);expect(r.signingAllowed).toBe(false);});
it('fee disagreement fails closed',async()=>{const r=pair();const read=r[1].read;r[1].read=async(m,p)=>{const v=await read(m,p);return m==='eth_getBlockByNumber'?{...v,baseFeePerGas:'0x65'}:v;};await expect(observeFees(make(),r)).rejects.toThrow(/Fee base/);});
it('undeployed contracts cannot produce a live governance projection',async()=>await expect(indexSepoliaEvents(make(),pair(),{},0n)).rejects.toThrow(/PENDING/));
const abi:Abi=[{type:'event',name:'Ping',inputs:[{name:'n',type:'uint256',indexed:false}]}];
function deployed():{c:Config;abis:Record<string,Abi>}{const m=JSON.parse(raw);for(const [i,c]of m.contracts.entries()){c.address=`0x${String(i+1).padStart(40,'0')}`;c.deploymentBlock='0';c.expectedImmutableWords=[];c.abiSHA256=digest(JSON.stringify(abi));c.normalizedRuntime={bytes:1,immutableGroups:[],keccak256:keccak256('0x00')};}return {c:make(JSON.stringify(m)),abis:Object.fromEntries(m.contracts.map((c:any)=>[c.name,abi]))};}
it('separate Sepolia canonical event namespace verifies all code/ABI before exposing events',async()=>{const {c,abis}=deployed(),r=pair();const data=await indexSepoliaEvents(c,r,abis,0n);expect(data.namespace).toBe(`sepolia/11155111/${c.manifestSHA256}`);expect(data.finalized).toBe(false);expect(data.events).toEqual([]);expect(data.signingAllowed).toBe(false);});
it('decodes canonical scoped events instead of fabricating proposal state',async()=>{const {c,abis}=deployed(),r=pair();for(const rpc of r){const read=rpc.read;rpc.read=async(m,p)=>m==='eth_getLogs'?[{address:(p[0] as any).address,blockNumber:'0xa',blockHash:h,transactionHash:h,logIndex:'0x0',removed:false,topics:[keccak256(toHex('Ping(uint256)'))],data:encodeAbiParameters([{type:'uint256'}],[30n])}]:read(m,p);}
 const result=await indexSepoliaEvents(c,r,abis,0n);expect(result.events).toHaveLength(8);expect((result.events[0] as any).args.n).toBe(30n);
});
it.each([-1n,11n])('rejects invalid event range %s',async from=>{const {c,abis}=deployed();await expect(indexSepoliaEvents(c,pair(),abis,from)).rejects.toThrow(/window/);});
it('rejects runtime/ABI mismatch and logs from foreign addresses',async()=>{const {c,abis}=deployed();await expect(indexSepoliaEvents(c,pair({badCode:true}),abis,0n)).rejects.toThrow(/template/);await expect(indexSepoliaEvents(c,pair(),{},0n)).rejects.toThrow(/ABI/);await expect(indexSepoliaEvents(c,pair({logs:[{address:'0xdead',removed:false}]}),abis,0n)).rejects.toThrow(/Foreign/);});
it('rejects provider event disagreement',async()=>{const {c,abis}=deployed(),r=pair();const read=r[1].read;r[1].read=async(m,p)=>m==='eth_getLogs'?[{removed:true}]:read(m,p);await expect(indexSepoliaEvents(c,r,abis,0n)).rejects.toThrow(/disagreement/);});
const pingLog=(address:string,n:bigint,extra:Record<string,unknown>={})=>({address,blockNumber:'0xa',blockHash:h,transactionHash:h,logIndex:'0x0',removed:false,topics:[keccak256(toHex('Ping(uint256)'))],data:encodeAbiParameters([{type:'uint256'}],[n]),...extra});
const reversed=(x:object)=>Object.fromEntries(Object.entries(x).reverse());
it('provider log key order and benign blockTimestamp no longer cause event disagreement',async()=>{const {c,abis}=deployed(),r=pair();
 r[0].read=async(m,p)=>m==='eth_getLogs'?[pingLog((p[0] as any).address,30n,{blockTimestamp:'0x6553f100'})]:pair()[0].read(m,p);
 r[1].read=async(m,p)=>m==='eth_getLogs'?[reversed(pingLog(((p[0] as any).address as string).toUpperCase().replace('0X','0x'),30n))]:pair()[1].read(m,p);
 const result=await indexSepoliaEvents(c,r,abis,0n);expect(result.events).toHaveLength(8);expect((result.events[0] as any).args.n).toBe(30n);});
it('a real provider event value difference still fails closed',async()=>{const {c,abis}=deployed(),r=pair();
 r[0].read=async(m,p)=>m==='eth_getLogs'?[pingLog((p[0] as any).address,30n)]:pair()[0].read(m,p);
 r[1].read=async(m,p)=>m==='eth_getLogs'?[reversed(pingLog((p[0] as any).address,31n))]:pair()[1].read(m,p);
 await expect(indexSepoliaEvents(c,r,abis,0n)).rejects.toThrow(/Event disagreement/);});
const roleABI=parseAbi(['function governor() view returns (address)','function timelock() view returns (address)','function config() view returns (address)','function sandbox() view returns (address)','function getMinDelay() view returns (uint256)','function PROPOSER_ROLE() view returns (bytes32)','function EXECUTOR_ROLE() view returns (bytes32)','function CANCELLER_ROLE() view returns (bytes32)','function DEFAULT_ADMIN_ROLE() view returns (bytes32)','function hasRole(bytes32,address) view returns (bool)']);
function roleFixture(patch:{badRole?:boolean;badBinding?:boolean;badDelay?:boolean}={}){
  const m=JSON.parse(raw);for(const [i,c]of m.contracts.entries()){c.address=`0x${String(i+1).padStart(40,'0')}`;c.abiSHA256=digest(JSON.stringify(roleABI));}
  for(const [i,w]of Object.values(m.wallets).entries())(w as any).address=`0x${String(i+21).padStart(40,'0')}`;
  const c=make(JSON.stringify(m)),abis=Object.fromEntries(m.contracts.map((x:any)=>[x.name,roleABI]));
  const address=(n:string)=>m.contracts.find((x:any)=>x.name===n).address;
  const pair_=pair();for(const rpc of pair_){const read=rpc.read;rpc.read=async(method,p)=>{
    if(method!=='eth_call')return read(method,p);const {functionName:fn,args}=decodeFunctionData({abi:roleABI,data:(p[0] as any).data});let result:unknown;
    if(fn==='governor')result=address('TimelockedProtocolGovernor');else if(fn==='config'||fn==='sandbox')result=address('SandboxGovernanceConfig');
    else if(fn==='timelock')result=patch.badBinding?address('SandboxGovernanceConfig'):address('TimelockController');else if(fn==='getMinDelay')result=patch.badDelay?0n:3600n;
    else if(fn.endsWith('_ROLE'))result=keccak256(toHex(fn));else {const [role,who]=args as [Hex,string];result=who.toLowerCase()===(role===keccak256(toHex('DEFAULT_ADMIN_ROLE'))?address('TimelockController'):address('TimelockedProtocolGovernor')).toLowerCase();if(patch.badRole&&who.toLowerCase()===m.wallets.D.address.toLowerCase())result=true;}
    return encodeFunctionResult({abi:roleABI,functionName:fn,result:result as never});};}
  return {c,abis,pair:pair_};
}
it('known actor roles and bootstrap bindings reconcile at pinned Sepolia block without grants',async()=>{const f=roleFixture();const result=await verifySandboxRoles(f.c,f.pair,f.abis);expect(result.roles).toBe('VERIFIED_KNOWN_ACTORS_AT_PINNED_BLOCK');expect(result.signingAllowed).toBe(false);expect(result.roleHistory).toContain('unknown actors');});
it.each([{badRole:true},{badBinding:true},{badDelay:true}])('rejects incorrect privilege/binding policy %j',async patch=>{const f=roleFixture(patch);await expect(verifySandboxRoles(f.c,f.pair,f.abis)).rejects.toThrow(/Unexpected role|binding|delay/);});
it('missing deployment/wallet assignments cannot pass privilege reconciliation',async()=>{await expect(verifySandboxRoles(make(),pair(),{})).rejects.toThrow(/PENDING/);});
