import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {Database} from 'bun:sqlite';
import {encodeAbiParameters,encodeEventTopics,type AbiEvent,type Address,type Hex} from 'viem';
import {governanceContracts} from './bindings';
import {decodeLog,json,uint,validateManifest,type GovLog,type Manifest,type Kind,type Block} from './model';
import {GovernanceStore} from './store';
import {GovernanceIndexer} from './sync';
import {governanceResponse} from './api';
import {stateName,type GovernanceSource} from './source';

const address=(n:number)=>`0x${n.toString(16).padStart(40,'0')}` as Address;
const hash=(n:number)=>`0x${n.toString(16).padStart(64,'0')}` as Hex;
export const manifest=validateManifest({chainId:31337,deploymentBlock:'0',votingAsset:address(9),contracts:[
  {kind:'ProtocolGovernor',address:address(1)},{kind:'TimelockedProtocolGovernor',address:address(2)},
  {kind:'TimelockController',address:address(3)},{kind:'SandboxGovernanceConfig',address:address(4)}]});
function log(kind:Kind,eventName:string,args:Record<string,unknown>,index=0):GovLog {
  const abi=governanceContracts[kind].abi;
  const event=abi.find(x=>x.type==='event'&&x.name===eventName) as AbiEvent;
  const data=encodeAbiParameters(event.inputs.filter(x=>!x.indexed),event.inputs.filter(x=>!x.indexed).map(x=>args[x.name!]) as never);
  return {address:manifest.contracts.find(x=>x.kind===kind)!.address,blockNumber:0n,blockHash:hash(1),transactionHash:hash(10),
    transactionIndex:0,logIndex:index,topics:encodeEventTopics({abi,eventName,args} as never) as [Hex,...Hex[]],data,removed:false};
}
const proposal=(id=2n**255n)=>log('ProtocolGovernor','ProposalCreated',{proposalId:id,proposer:address(5),targets:[address(4)],values:[0n],
  signatures:[''],calldatas:['0x12345678'],voteStart:1n,voteEnd:22n,description:'unit fixture'});
const block=(number=0n,h=1,parent=0):Block=>({number,hash:hash(h),parentHash:hash(parent),timestamp:1000n+number});
function withStore(fn:(s:GovernanceStore)=>void) {const db=new Database(':memory:');try{fn(new GovernanceStore(db,manifest));}finally{db.close();}}

test('actual ABI decodes large proposal identifiers losslessly',()=>{
  const event=decodeLog(manifest,proposal());assert.equal(event.eventName,'ProposalCreated');assert.equal(event.proposalId,(2n**255n).toString());
  assert.equal(JSON.parse(json(event.args)).proposalId,(2n**255n).toString());
});
test('actual VoteCast and CallScheduled schemas decode voter and operation identities',()=>{
  const vote=decodeLog(manifest,log('ProtocolGovernor','VoteCast',{voter:address(5),proposalId:1n,support:2,weight:2n**200n,reason:'abstain'}));
  assert.equal(vote.args.weight,2n**200n);assert.equal(vote.args.support,2);
  const scheduled=decodeLog(manifest,log('TimelockController','CallScheduled',{id:hash(99),index:0n,target:address(4),value:0n,data:'0x',predecessor:hash(0),delay:3600n}));
  assert.equal(scheduled.operationId,hash(99));
});
test('uint256 serialization never accepts numeric/scientific/negative/overflow inputs',()=>{
  assert.equal(uint((1n<<256n)-1n),((1n<<256n)-1n).toString());
  for(const bad of [1,'1e3','-1','01',1n<<256n])assert.throws(()=>uint(bad));
});
for(const type of ['foreign','removed','unmined','badHash','badIndex','malformed'] as const)test('rejects '+type+' logs',()=>{
  const l=proposal();if(type==='foreign')l.address=address(999);if(type==='removed')l.removed=true;if(type==='unmined')l.blockNumber=null;
  if(type==='badHash')l.blockHash='0x' as Hex;if(type==='badIndex')l.logIndex=NaN;if(type==='malformed')l.data='0x';
  assert.throws(()=>decodeLog(manifest,l));
});
test('manifest chain/contract identity is isolated and legacy DB remains untouched',()=>{
  assert(Object.isFrozen(manifest)&&Object.isFrozen(manifest.contracts)&&Object.isFrozen(manifest.contracts[0]));
  assert.throws(()=>validateManifest({...manifest,chainId:1} as unknown as Manifest));
  assert.throws(()=>validateManifest({...manifest,contracts:[...manifest.contracts,manifest.contracts[0]]}));
  withStore(s=>assert.throws(()=>new GovernanceStore(s.db,{...manifest,votingAsset:address(99)})));
  const db=new Database(':memory:');try{db.exec('CREATE TABLE index_meta(key TEXT)');assert.throws(()=>new GovernanceStore(db,manifest));
    assert.equal(db.query("SELECT name FROM sqlite_master WHERE name='gov_meta'").get(),null);}finally{db.close();}
});
test('page atomicity and duplicate replay preserve multiple logs in one transaction',()=>withStore(s=>{
  const p=proposal(),vote=log('ProtocolGovernor','VoteCast',{voter:address(5),proposalId:2n**255n,support:1,weight:99n,reason:''},1);
  s.apply([block()],[p,p,vote]);s.replay([p,vote,p]);assert.equal(s.proposals().length,1);assert.equal(s.events().length,2);
  const conflicting={...p,data:proposal(7n).data};assert.throws(()=>s.replay([conflicting]));assert.equal(s.events().length,2);
  const bad={...p,blockNumber:1n,blockHash:hash(2),transactionHash:hash(11),data:'0x' as Hex};
  assert.throws(()=>s.apply([block(1n,2,1)],[bad]));assert.equal(s.cursor()!.number,0n);
}));
test('rollback archives orphan logs and removes stale derived state',()=>withStore(s=>{
  s.apply([block()],[proposal()]);s.saveStates([{key:'x',body:{state:'Succeeded'}}]);s.rollback(null);
  assert.equal(s.events().length,0);assert.equal(s.states().length,0);assert.equal(s.cursor(),null);
  assert.equal((s.db.query('SELECT COUNT(*) n FROM gov_orphans').get() as {n:number}).n,1);
  s.apply([block(0n,3,0)],[{...proposal(4n),blockHash:hash(3)}]);assert.equal(s.proposals()[0].proposal_id,'4');
}));
test('corrupt stored cursor fails closed without silently deleting history',()=>withStore(s=>{
  s.apply([block()],[proposal()]);s.db.exec("UPDATE gov_blocks SET hash='corrupt'");
  assert.throws(()=>s.cursor(),/Corrupt/);assert.equal(s.proposals().length,1);
}));
test('canonical refresh advances eventless state, recovers failure, detects reorg and stale head',async()=>{
  const db=new Database(':memory:');try {
    const s=new GovernanceStore(db,manifest);let head=block(),failed=false;
    const source:GovernanceSource={head:async()=>head,block:async n=>n===0n?block():head,page:async()=>{if(failed)throw new Error('RPC');return [];},
      reconcile:async(_store,b)=>[{key:'state',body:{state:b.number===0n?'Pending':'Active'}}]};
    const index=new GovernanceIndexer(s,source);await index.refresh();assert.equal(s.states()[0].state,'Pending');
    head=block(1n,2,1);failed=true;await assert.rejects(index.refresh());assert.equal(s.cursor()!.number,0n);
    failed=false;await index.refresh();assert.equal(s.states()[0].state,'Active');head=block();await assert.rejects(index.refresh(),/Stale/);
    head=block(1n,3,1);await index.refresh();assert.equal(s.cursor()!.hash,hash(3));
  }finally{db.close();}
});
test('API refuses writes/bad queries before RPC, hides stale state on canonical failure',async()=>{
  const db=new Database(':memory:');try{
    const store=new GovernanceStore(db,manifest);let calls=0;
    const source:GovernanceSource={head:async()=>{calls++;throw new Error('sensitive endpoint must not escape');},block:async()=>block(),page:async()=>[],reconcile:async()=>[]};
    const index=new GovernanceIndexer(store,source),url=new URL('http://localhost/api/governance/proposals');
    for(const method of ['POST','PUT','DELETE','PATCH'])assert.equal((await governanceResponse(index,method,url)).status,405);
    assert.equal((await governanceResponse(index,'GET',new URL(url+'?limit=1e3'))).status,400);assert.equal(calls,0);
    store.saveStates([{key:'stale',body:{state:'Succeeded'}}]);const result=await governanceResponse(index,'GET',url);
    assert.equal(result.status,503);assert(!json(result).includes('sensitive endpoint'));assert(!json(result).includes('Succeeded'));
  }finally{db.close();}
});
test('all actual Governor enum states recognized including Expired without invented event',()=>{
  assert.equal(stateName(6),'Expired');assert.equal(stateName(3),'Defeated');assert.throws(()=>stateName(8));
});
test('fork change during reconciliation is rejected before cached state can be served',async()=>{
  const db=new Database(':memory:');try{
    const store=new GovernanceStore(db,manifest);let changed=false;
    const source:GovernanceSource={head:async()=>block(),block:async()=>changed?block(0n,3,0):block(),page:async()=>[],
      reconcile:async()=>{changed=true;return [{key:'fake',body:{state:'Succeeded'}}];}};
    const index=new GovernanceIndexer(store,source);await assert.rejects(index.refresh(),/Reorg/);assert.equal(store.states().length,0);
  }finally{db.close();}
});
