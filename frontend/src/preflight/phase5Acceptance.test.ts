import {readFileSync} from 'node:fs';import {resolve} from 'node:path';
import {expect,it,vi,beforeEach} from 'vitest';
import {encodeAbiParameters,encodeEventTopics,toHex} from 'viem';
const state=vi.hoisted(()=>({patch:'',timedState:7,timedVotes:undefined as any,hasVoted:false}));
vi.mock('./phase5Gates',()=>({recheckVerifiedHistory:vi.fn(async()=>{if(state.patch==='reorg')throw Error('Earlier receipt reorg');})}));
vi.mock('./phase5Readiness',async original=>({...await original<any>(),historicalAgreement:vi.fn(async()=>{}),verifySandboxRoles:vi.fn(async()=>{if(state.patch==='roles')throw Error('Role mismatch');return {verified:true};})}));
vi.mock('./phase5Execution',async original=>({...await original<any>(),verifyRoleHistory:vi.fn(async()=>({verified:true})),verifiedRead:vi.fn(async(c:any,_p:any,_a:any,name:string,fn:string,args:any[])=>{
 const addr=(n:string)=>c.manifest.contracts.find((x:any)=>x.name===n).address,U=10n**18n;let value:any;
 if(fn==='totalSupply')value=(name==='ProjectToken'?10000n:1000n)*U;
 else if(fn==='balanceOf')value=args[0]===D?9000n*U:args[0]===B?1000n*U:0n;
 else if(fn==='released')value=1000n*U;else if(fn==='funded'||fn==='isOperationDone')value=true;else if(fn==='beneficiary')value=B;
 else if(['start','cliff','end'].includes(fn))value=BigInt({start:1,cliff:2,end:3}[fn as 'start']);
 else if(fn==='getVotes')value=(args[0]===D?600n:400n)*U;
 else if(fn==='state')value=name==='ProtocolGovernor'?4:state.timedState;else if(fn==='hasVoted')value=state.hasVoted;
 else if(fn==='proposalVotes')value=name==='ProtocolGovernor'?[0n,600n*U,0n]:state.timedVotes??[400n*U,600n*U,0n];
 else if(fn==='proposalSnapshot')value=1n;else if(fn==='quorum')value=40n*U;else if(fn==='getPastTotalSupply')value=1000n*U;else if(fn==='displayPageSize')value=30n;else throw Error('Unrecognized assertion');
 if(state.patch===fn)value=typeof value==='boolean'?false:0n;return {value};})}));
vi.mock('./phase5Sepolia',async original=>({...await original<any>(),observeCommonBlock:vi.fn(async()=>({block:{number:100n,hash:H,timestamp:100n}}))}));
import {acceptanceSnapshot,financialIsolation} from './phase5Acceptance';
import {STEPS} from './phase5Execution';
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
beforeEach(()=>{state.patch='';state.timedState=7;state.timedVotes=undefined;state.hasVoted=false;});
it('all canonical postconditions and event projections still require Owner acceptance review',async()=>{const f=fixture(),r=await acceptanceSnapshot(f.c,f.pair,f.a,{D,B,V},f.window,f.entries,f.receipts,{timed:1n,voting:2n});expect(r.status).toBe('CANONICAL_CHECKS_COMPLETE_OWNER_ACCEPTANCE_REVIEW_REQUIRED');expect(r.phase5PASS).toBe(false);expect((r as any).timelockOperation).toBe(operation);expect((r as any).namespace).toContain('sepolia/11155111/');expect((r as any).financialIsolation).toMatch(/^18 exact reviewed intents, value0;/);expect((r as any).financialIsolation).not.toMatch(/skip/);});
it.each(['totalSupply','released','balanceOf','quorum','proposalVotes','state','displayPageSize','isOperationDone','roles','reorg','operation'])('incorrect final %s never becomes acceptance evidence',async patch=>{state.patch=patch;const f=fixture();await expect(acceptanceSnapshot(f.c,f.pair,f.a,{D,B,V},f.window,f.entries,f.receipts,{timed:1n,voting:2n})).rejects.toThrow();});
it('18 labels without the18 actual receipt/post-state records cannot fabricate LIVE acceptance',async()=>{const f=fixture(),r=await acceptanceSnapshot(f.c,f.pair,f.a,{D,B,V},f.window,f.entries,{}, {timed:1n,voting:2n});expect(r.status).toBe('LIVE_ACCEPTANCE_INCOMPLETE');expect(f.pair[0].read).not.toHaveBeenCalled();});
const reshape=(x:any):any=>Array.isArray(x)?x.map(reshape):x&&typeof x==='object'?Object.fromEntries(Object.entries(x).reverse().map(([k,v])=>[k,reshape(v)])):x;
it('provider receipt key order and benign blobGasUsed no longer cause final receipt disagreement',async()=>{const f=fixture(),td=f.pair[1].read;(f.pair[1] as any).read=async(m:string,p:readonly any[])=>({...reshape(await td(m,p)),blobGasUsed:'0x0'});
 const r=await acceptanceSnapshot(f.c,f.pair,f.a,{D,B,V},f.window,f.entries,f.receipts,{timed:1n,voting:2n});expect(r.status).toBe('CANONICAL_CHECKS_COMPLETE_OWNER_ACCEPTANCE_REVIEW_REQUIRED');});
it.each([{status:'0x0'},{blockHash:`0x${'c'.repeat(64)}`},{logs:[{removed:false}]}])('a real provider receipt difference %j still fails closed',async patch=>{const f=fixture(),td=f.pair[1].read;(f.pair[1] as any).read=async(m:string,p:readonly any[])=>reshape({...await td(m,p),...patch});
 await expect(acceptanceSnapshot(f.c,f.pair,f.a,{D,B,V},f.window,f.entries,f.receipts,{timed:1n,voting:2n})).rejects.toThrow(/Final receipt\/event disagreement/);});

// Owner decision P5-10B: step13 skipped -> exact deterministic tally [0,600,0], explicit skip record, never "any tally".
const U=10n**18n;
const skipped=()=>{const f=fixture();delete f.entries[13];delete f.receipts[13];return f;};
const run=(f:ReturnType<typeof fixture>,skip?:number[])=>acceptanceSnapshot(f.c,f.pair,f.a,{D,B,V},f.window,f.entries,f.receipts,{timed:1n,voting:2n},skip);
it('step13 explicitly skipped with exact tally [0,600e18,0] and no V vote is accepted (17 verified + 1 skipped)',async()=>{state.timedVotes=[0n,600n*U,0n];const r:any=await run(skipped(),[13]);expect(r.status).toBe('CANONICAL_CHECKS_COMPLETE_OWNER_ACCEPTANCE_REVIEW_REQUIRED');expect(r.verifiedTransactions).toBe(17);expect(r.skippedSteps).toEqual([13]);expect(r.events.some((e:any)=>e.step===13)).toBe(false);expect(r.residuals.join(' ')).toMatch(/Step13/);expect(r.financialIsolation).toMatch(/^17 executed \+ 1 Owner-approved skip \(step 13\) of 18 exact reviewed intents, value0;/);});
it.each([[[400n*U,600n*U,0n]],[[0n,600n*U,1n]],[[1n,600n*U,0n]],[[0n,599n*U,0n]]])('with step13 skipped any other tally (case %#) is rejected',async votes=>{state.timedVotes=votes;await expect(run(skipped(),[13])).rejects.toThrow(/proposalVotes/);});
it.each([1,3,4])('with step13 skipped a timed proposal in state %i (Active/Defeated/not executed) is rejected regardless of tally',async s=>{state.timedVotes=[0n,600n*U,0n];state.timedState=s;await expect(run(skipped(),[13])).rejects.toThrow(/state/);});
it('with step13 skipped an on-chain V vote is rejected',async()=>{state.timedVotes=[0n,600n*U,0n];state.hasVoted=true;await expect(run(skipped(),[13])).rejects.toThrow(/hasVoted/);});
it('step13 missing without an explicit skip record is incomplete, never silently ignored',async()=>{state.timedVotes=[0n,600n*U,0n];const r:any=await run(skipped());expect(r.status).toBe('LIVE_ACCEPTANCE_INCOMPLETE');expect(r.requiredTransactions).toBe(18);});
it('a skip record cannot coexist with a step13 journal entry',async()=>{state.timedVotes=[0n,600n*U,0n];const r:any=await run(fixture(),[13]);expect(r.status).toBe('LIVE_ACCEPTANCE_INCOMPLETE');expect(r.requiredTransactions).toBe(17);});
it.each([[[12]],[[13,14]],[[14]]])('acceptance rejects any skip list other than [13] (%j)',async list=>{await expect(run(skipped(),list)).rejects.toThrow(/exactly step13/);});
it('no skip record keeps the original exact [400,600,0] requirement (regression)',async()=>{state.timedVotes=[0n,600n*U,0n];await expect(run(fixture())).rejects.toThrow(/proposalVotes/);});
// Live skip gate at preview/claim time (real phase5Gates over the mocked verified reads).
const gateWindow={points:{anchor:{unix:0},fundCutoff:{unix:1},cliff:{unix:2},end:{unix:1000},reconciliation:{unix:1000}}} as any;
const gate=async(step:number,approval:any)=>{const {transactionTimeGate}=await vi.importActual<any>('./phase5Gates');const f=fixture();return transactionTimeGate(f.c,f.pair,f.a,step,gateWindow,{timed:1n,voting:2n},approval);};
const skipApproval={skippedSteps:[13],roles:{D,B,V}},oldApproval={roles:{D,B,V}};
it('live gate: step14 after skip passes only when voting ended Succeeded and V never voted',async()=>{state.timedState=4;await expect(gate(14,skipApproval)).resolves.toBeTruthy();});
it.each([[1,false],[0,false],[3,false],[2,false],[4,true]])('live gate: state %i / hasVoted(V)=%s blocks every post-13 step',async(s,voted)=>{state.timedState=s;state.hasVoted=voted;for(const step of [14,16])await expect(gate(step,skipApproval)).rejects.toThrow(/Step13 skip|Proposal must be/);});
it('live gate: skipped step13 itself is rejected; approvals without skip never read hasVoted',async()=>{state.timedState=1;await expect(gate(13,skipApproval)).rejects.toThrow(/skipped by Owner approval/);state.timedState=4;state.hasVoted=true;await expect(gate(14,oldApproval)).resolves.toBeTruthy();});
it('financialIsolation count is derived from STEPS.length and the skip list, not a fixed 18',()=>{expect(financialIsolation([])).toBe(`${STEPS.length} exact reviewed intents`);expect(financialIsolation([13])).toBe(`${STEPS.length-1} executed + 1 Owner-approved skip (step 13) of ${STEPS.length} exact reviewed intents`);});
