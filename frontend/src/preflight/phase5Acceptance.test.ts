import {readFileSync} from 'node:fs';import {resolve} from 'node:path';
import {expect,it,vi,beforeEach} from 'vitest';
import {encodeAbiParameters,encodeEventTopics,toHex} from 'viem';
const state=vi.hoisted(()=>({patch:''}));
vi.mock('./phase5Gates',()=>({recheckVerifiedHistory:vi.fn(async()=>{if(state.patch==='reorg')throw Error('Earlier receipt reorg');})}));
vi.mock('./phase5Readiness',async original=>({...await original<any>(),historicalAgreement:vi.fn(async()=>{}),verifySandboxRoles:vi.fn(async()=>{if(state.patch==='roles')throw Error('Role mismatch');return {verified:true};})}));
vi.mock('./phase5Execution',()=>({verifyRoleHistory:vi.fn(async()=>({verified:true})),verifiedRead:vi.fn(async(c:any,_p:any,_a:any,name:string,fn:string,args:any[])=>{
 const addr=(n:string)=>c.manifest.contracts.find((x:any)=>x.name===n).address,U=10n**18n;let value:any;
 if(fn==='totalSupply')value=(name==='ProjectToken'?10000n:1000n)*U;
 else if(fn==='balanceOf')value=args[0]===D?9000n*U:args[0]===B?1000n*U:0n;
 else if(fn==='released')value=1000n*U;else if(fn==='funded'||fn==='isOperationDone')value=true;else if(fn==='beneficiary')value=B;
 else if(['start','cliff','end'].includes(fn))value=BigInt({start:1,cliff:2,end:3}[fn as 'start']);
 else if(fn==='getVotes')value=(args[0]===D?600n:400n)*U;
 else if(fn==='state')value=name==='ProtocolGovernor'?4:7;
 else if(fn==='proposalVotes')value=name==='ProtocolGovernor'?[0n,600n*U,0n]:[400n*U,600n*U,0n];
 else if(fn==='proposalSnapshot')value=1n;else if(fn==='quorum')value=40n*U;else if(fn==='getPastTotalSupply')value=1000n*U;else if(fn==='displayPageSize')value=30n;else throw Error('Unrecognized assertion');
 if(state.patch===fn)value=typeof value==='boolean'?false:0n;return {value};})}));
vi.mock('./phase5Sepolia',async original=>({...await original<any>(),observeCommonBlock:vi.fn(async()=>({block:{number:100n,hash:H,timestamp:100n}}))}));
import {acceptanceSnapshot} from './phase5Acceptance';
const D='0x1111111111111111111111111111111111111111',B='0x2222222222222222222222222222222222222222',V='0x3333333333333333333333333333333333333333',H=`0x${'a'.repeat(64)}`,operation=`0x${'b'.repeat(64)}`;
const timelockABI=JSON.parse(readFileSync(resolve(import.meta.dirname,'../../../contracts/out/TimelockController.sol/TimelockController.json'),'utf8')).abi;
function fixture(){
 const names=['ProjectToken','ProjectVestingVault','GovernanceVotesFixture','ProtocolGovernor','SandboxGovernanceBootstrap','TimelockController','SandboxGovernanceConfig','TimelockedProtocolGovernor'],contracts=names.map((name,i)=>({name,address:`0x${String(i+10).padStart(40,'0')}`})),entries:any={},receipts:any={};
 for(let n=1;n<=18;n++){const hash=`0x${n.toString(16).padStart(64,'0')}`;entries[n]={status:'VERIFIED',hash};receipts[n]={receipt:{hash,block:10n,blockHash:H},postconditions:{status:'VERIFIED'}};}
 const pair=['publicnode','tenderly'].map(id=>({id,read:vi.fn(async(_method:string,params:readonly any[])=>{
  const n=Number(BigInt(params[0])),hash=params[0];let logs:any[]=[];
  if(n===14||n===15){const name=n===14?'CallScheduled':'CallExecuted',event=timelockABI.find((x:any)=>x.name===name),values:any={target:contracts[6].address,value:0n,data:'0x1234',predecessor:`0x${'0'.repeat(64)}`,delay:3600n};logs=[{address:contracts[5].address,transactionHash:hash,blockHash:H,blockNumber:'0xa',logIndex:'0x0',removed:false,topics:encodeEventTopics({abi:timelockABI,eventName:name,args:{id:state.patch==='operation'&&n===15?H:operation,index:0n}}),data:encodeAbiParameters(event.inputs.filter((x:any)=>!x.indexed),event.inputs.filter((x:any)=>!x.indexed).map((x:any)=>values[x.name]))}];}
  return {status:'0x1',blockNumber:'0xa',blockHash:H,logs};
 })}));
 return {c:{manifestSHA256:'c'.repeat(64),manifest:{contracts}} as any,pair,a:{TimelockController:{abi:timelockABI}} as any,entries,receipts,window:{points:{start:{unix:1},cliff:{unix:2},end:{unix:3}}} as any};
}
beforeEach(()=>{state.patch='';});
it('all canonical postconditions and event projections still require Owner acceptance review',async()=>{const f=fixture(),r=await acceptanceSnapshot(f.c,f.pair,f.a,{D,B,V},f.window,f.entries,f.receipts,{timed:1n,voting:2n});expect(r.status).toBe('CANONICAL_CHECKS_COMPLETE_OWNER_ACCEPTANCE_REVIEW_REQUIRED');expect(r.phase5PASS).toBe(false);expect((r as any).timelockOperation).toBe(operation);expect((r as any).namespace).toContain('sepolia/11155111/');});
it.each(['totalSupply','released','balanceOf','quorum','proposalVotes','state','displayPageSize','isOperationDone','roles','reorg','operation'])('incorrect final %s never becomes acceptance evidence',async patch=>{state.patch=patch;const f=fixture();await expect(acceptanceSnapshot(f.c,f.pair,f.a,{D,B,V},f.window,f.entries,f.receipts,{timed:1n,voting:2n})).rejects.toThrow();});
it('18 labels without the18 actual receipt/post-state records cannot fabricate LIVE acceptance',async()=>{const f=fixture(),r=await acceptanceSnapshot(f.c,f.pair,f.a,{D,B,V},f.window,f.entries,{}, {timed:1n,voting:2n});expect(r.status).toBe('LIVE_ACCEPTANCE_INCOMPLETE');expect(f.pair[0].read).not.toHaveBeenCalled();});
const reshape=(x:any):any=>Array.isArray(x)?x.map(reshape):x&&typeof x==='object'?Object.fromEntries(Object.entries(x).reverse().map(([k,v])=>[k,reshape(v)])):x;
it('provider receipt key order and benign blobGasUsed no longer cause final receipt disagreement',async()=>{const f=fixture(),td=f.pair[1].read;(f.pair[1] as any).read=async(m:string,p:readonly any[])=>({...reshape(await td(m,p)),blobGasUsed:'0x0'});
 const r=await acceptanceSnapshot(f.c,f.pair,f.a,{D,B,V},f.window,f.entries,f.receipts,{timed:1n,voting:2n});expect(r.status).toBe('CANONICAL_CHECKS_COMPLETE_OWNER_ACCEPTANCE_REVIEW_REQUIRED');});
it.each([{status:'0x0'},{blockHash:`0x${'c'.repeat(64)}`},{logs:[{removed:false}]}])('a real provider receipt difference %j still fails closed',async patch=>{const f=fixture(),td=f.pair[1].read;(f.pair[1] as any).read=async(m:string,p:readonly any[])=>reshape({...await td(m,p),...patch});
 await expect(acceptanceSnapshot(f.c,f.pair,f.a,{D,B,V},f.window,f.entries,f.receipts,{timed:1n,voting:2n})).rejects.toThrow(/Final receipt\/event disagreement/);});
