// Synthetic event/transport fixtures only. No RPC, signatures or LIVE evidence.
import {encodeAbiParameters,encodeErrorResult,encodeEventTopics,encodeFunctionData,type Address,type Hex} from 'viem';
import {phase4Abi} from '../../phase4/abi';
import type {CanonicalBundle} from '../../phase4/reputation';
import {LIVE_CASES,type LiveRecord} from '../liveCriteria';
import type {PilotPolicy} from '../policy';
import proposal from './policy.proposed.json';

export const fixtureHash=(n:number)=>('0x'+n.toString(16).padStart(64,'0')) as Hex;
const address=(n:number)=>('0x'+n.toString(16).padStart(40,'0')) as Address;
export function liveCriteriaFixture(){
  const p=structuredClone(proposal) as PilotPolicy;
  p.roles={creator:address(900),deployer:address(900),reviewer:address(901),challenger:address(902),contributor:address(902),finalizer:address(903)};
  for(const tier of ['primary','backup'] as const)p.resolvers[tier]=p.resolvers[tier].map((r,i)=>({...r,address:address((tier==='primary'?100:200)+i),identity:'SYNTHETIC UNIT FIXTURE ONLY'}));
  // These synthetic EOAs replace every financial actor in the proposed policy.
  // Bind their code as well; never inherit real-wallet code bindings in a fixture.
  p.accountExecution.expectedCodeByAddress=Object.fromEntries(Object.values(p.roles).map(a=>[a!.toLowerCase(),'0x']));
  const coordinator=address(950),policyHash=fixtureHash(800);
  const cases=Object.fromEntries(LIVE_CASES.map((k,i)=>[k,fixtureHash(200+i)])) as LiveRecord['cases'];
  const logs:CanonicalBundle['logs']=[],blockHashes:Record<string,Hex>={},timestamps:Record<string,string>={};
  let height=9,lastTime=-1,logIndex=0,transaction=1000;
  const add=(name:string,args:Record<string,unknown>,time:number,tx?:Hex)=>{
    if(time!==lastTime){height++;logIndex=0;lastTime=time;blockHashes[String(height)]=fixtureHash(height);timestamps[String(height)]=String(time);}
    const event:any=phase4Abi.find(e=>e.type==='event'&&e.name===name);
    logs.push({address:coordinator,blockNumber:String(height),blockHash:fixtureHash(height),transactionHash:tx??fixtureHash(transaction++),logIndex:logIndex++,topics:encodeEventTopics({abi:phase4Abi,eventName:name as any,args:args as any}) as Hex[],data:encodeAbiParameters(event.inputs.filter((a:any)=>!a.indexed),event.inputs.filter((a:any)=>!a.indexed).map((a:any)=>args[a.name]))});
  };
  for(const [i,k] of LIVE_CASES.entries()){
    add('ProjectEnrolled',{projectId:fixtureHash(100+i),escrow:address(400+i),creator:p.roles.creator,policyHash},9000);
    add('ReviewProposed',{reviewId:cases[k],projectId:fixtureHash(100+i),reviewer:p.roles.reviewer,milestone:0n,attempt:1,evidenceHash:fixtureHash(500),criteriaHash:fixtureHash(501),reviewDeadline:99000n,acceptBy:12600n},9000);
  }
  for(const k of LIVE_CASES)add('ReviewAccepted',{reviewId:cases[k],reviewer:p.roles.reviewer},10000);
  const decision=(k:typeof LIVE_CASES[number],time:number)=>add('DecisionProposed',{reviewId:cases[k],approved:true,rationaleHash:fixtureHash(502),challengeDeadline:BigInt(time+3600)},time);
  const challenge=(k:typeof LIVE_CASES[number],time:number)=>add('ChallengeOpened',{reviewId:cases[k],challenger:p.roles.challenger,evidenceHash:fixtureHash(503),uri:'ipfs://b'+'a'.repeat(40),bond:10000000n,primaryDeadline:BigInt(time+3600),backupDeadline:BigInt(time+7200)},time);
  const votes=(k:typeof LIVE_CASES[number],tier:0|1,approved:boolean,time:number)=>{
    const members=tier===0?p.resolvers.primary:p.resolvers.backup;
    for(const member of members.slice(0,2))add('ResolverVoted',{reviewId:cases[k],resolver:member.address,tier,approved},time);
    add('ChallengeResolved',{reviewId:cases[k],approved},time,logs.at(-1)!.transactionHash);
  };
  const settle=(k:typeof LIVE_CASES[number],approved:boolean,time:number,fallbackUsed=false,timedOut=false)=>{
    const challenged=!['unchallenged','objective-timeout'].includes(k),overturned=challenged&&!approved,tx=fixtureHash(transaction++);
    if(!timedOut)add('CreditAdded',{beneficiary:p.roles.reviewer,amount:10000000n,reviewId:cases[k]},time,tx);
    if(challenged)add('CreditAdded',{beneficiary:overturned?p.roles.challenger:p.roles.reviewer,amount:10000000n,reviewId:cases[k]},time,tx);
    add('ReviewFinalized',{reviewId:cases[k],projectId:fixtureHash(100+LIVE_CASES.indexOf(k)),reviewer:p.roles.reviewer,approved,challenged,overturned,timedOut,fallbackUsed,reward:timedOut?0n:10000000n,slash:timedOut?10000000n:0n},time,tx);
  };
  decision('unchallenged',10000);decision('primary-overturn',10100);decision('primary-uphold',10100);
  challenge('primary-overturn',10200);challenge('primary-uphold',10200);settle('unchallenged',true,13601);
  votes('primary-overturn',0,false,13702);settle('primary-overturn',false,13703);votes('primary-uphold',0,true,13711);settle('primary-uphold',true,13712);
  decision('backup',16000);decision('fallback-reject',16000);challenge('backup',16001);challenge('fallback-reject',16001);
  votes('backup',1,false,20002);settle('backup',false,20003);settle('fallback-reject',false,23202,true);settle('objective-timeout',false,99001,false,true);
  const bundle:CanonicalBundle={sourceKind:'finalized-rpc',chainId:11155111,coordinator,policyHash,deploymentBlock:'4',throughBlock:String(height),throughBlockHash:fixtureHash(height),blockHashes,logs};
  const witness=(block:number,errorName:'Deadline'|'WrongState')=>({reviewId:cases.unchallenged,chainId:11155111,coordinator,readBlock:String(block),readBlockHash:blockHashes[String(block)],readTimestamp:timestamps[String(block)],errorName,request:{jsonrpc:'2.0',id:1,method:'eth_call',params:[{from:p.roles.finalizer,to:coordinator,data:encodeFunctionData({abi:phase4Abi,functionName:'finalize',args:[cases.unchallenged]})},'0x'+block.toString(16)]},response:{jsonrpc:'2.0',id:1,error:{code:3,message:'execution reverted',data:encodeErrorResult({abi:phase4Abi,errorName})}}});
  // These fixtures label a fabricated finalized transport to exercise checks;
  // only the independently acquired real receipts can establish LIVE acceptance.
  const record:LiveRecord={cases,negativeBeforeWindow:witness(13,'Deadline'),negativeDoubleSettlement:witness(14,'WrongState')};
  return {p,bundle,record,timestamps};
}
