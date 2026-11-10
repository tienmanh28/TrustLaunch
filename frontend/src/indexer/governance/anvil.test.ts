import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {Database} from 'bun:sqlite';
import {once} from 'node:events';
import {mkdtempSync,rmSync,writeFileSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {decodeEventLog,keccak256,type Address,type TransactionReceipt} from 'viem';
import {startGovernanceFixture} from '../../../scripts/governance-anvil-fixture';
import {GovernanceStore} from './store';
import {GovernanceRpcSource} from './source';
import {GovernanceIndexer} from './sync';
import {governanceResponse,governanceServer} from './api';
import {json,validateManifest,type Manifest} from './model';

type Fixture=Awaited<ReturnType<typeof startGovernanceFixture>>;
function proposalId(f:Fixture,r:TransactionReceipt,address:Address) {
  for(const log of r.logs.filter(l=>l.address.toLowerCase()===address.toLowerCase())) {
    const event=decodeEventLog({abi:f.artifact('ProtocolGovernor').abi,data:log.data,topics:log.topics});
    if(event.eventName==='ProposalCreated')return (event.args as unknown as {proposalId:bigint}).proposalId;
  }
  throw new Error('Missing proposal creation');
}
const dh=(s:string)=>keccak256(new TextEncoder().encode(s));
const read=(index:GovernanceIndexer,path='/proposals')=>governanceResponse(index,'GET',new URL('http://127.0.0.1/api/governance'+path));
function body(result:Awaited<ReturnType<typeof read>>) {assert.equal(result.status,200);return result.body as {data:any;asOf:{number:string;hash:string}};}
async function proposed(f:Fixture,description:string,timed=true) {
  const p=f.payload(30n),address=timed?f.timed:f.voting,name=timed?'TimelockedProtocolGovernor':'ProtocolGovernor';
  return proposalId(f,await f.write(address,name,'propose',[p.targets,p.values,p.data,description]),address);
}

test('actual Anvil governance lifecycle/API, eventless reconciliation, voting-only and replay',async()=>{
  const f=await startGovernanceFixture(),db=new Database(':memory:');
  let server:ReturnType<typeof governanceServer>|undefined;
  try {
    const store=new GovernanceStore(db,f.manifest),source=new GovernanceRpcSource(f.manifest,[f.data.rpcUrl]),index=new GovernanceIndexer(store,source);
    server=governanceServer(index);server.listen(0,'127.0.0.1');await once(server,'listening');
    const port=(server.address() as {port:number}).port;
    const get=async(path:string)=>{const r=await fetch(`http://127.0.0.1:${port}/api/governance${path}`);assert.equal(r.status,200);return r.json() as Promise<any>;};
    assert.equal((await get('/sandbox')).data.displayPageSize,'20');
    assert(store.events(0,100).some(x=>x.eventName==='RoleGranted'));
    const only=await proposed(f,'voting-only no execution',false),id=await proposed(f,'indexed sandbox page size');
    const detail=`/proposals/${f.timed}/${id}`;
    let result=await get(detail);assert.equal(result.data.state,'Pending');assert.equal(result.data.quorum,null);
    const before=store.events(0,100).length;
    await f.testClient.mine({blocks:2});result=await get(detail);
    assert.equal(result.data.state,'Active');assert.equal(result.data.quorum,(40n*10n**18n).toString());assert.equal(store.events(0,100).length,before);
    await f.write(f.timed,'TimelockedProtocolGovernor','castVote',[id,1]);
    await f.write(f.timed,'TimelockedProtocolGovernor','castVote',[id,0],f.data.caller);
    await f.testClient.mine({blocks:25});result=await get(detail);
    assert.equal(result.data.state,'Succeeded');assert.equal(result.data.votes.for,(600n*10n**18n).toString());
    assert.equal((await get(`/proposals/${f.voting}/${only}`)).data.state,'Defeated');
    const p=f.payload(30n),descriptionHash=dh('indexed sandbox page size');
    await f.write(f.timed,'TimelockedProtocolGovernor','queue',[p.targets,p.values,p.data,descriptionHash]);result=await get(detail);
    assert.equal(result.data.state,'Queued');assert.equal(result.data.operation.state,'Waiting');assert.equal(result.data.operation.ready,false);
    const operation=result.data.operation.id,eta=BigInt(result.data.eta);
    assert(store.events(0,100).some(e=>e.eventName==='CallScheduled'&&e.operationId===operation));
    await f.testClient.setNextBlockTimestamp({timestamp:eta});await f.testClient.mine({blocks:1});result=await get(detail);
    assert.equal(result.data.operation.state,'Ready');assert.equal(result.data.operation.ready,true);
    await f.write(f.timed,'TimelockedProtocolGovernor','execute',[p.targets,p.values,p.data,descriptionHash]);result=await get(detail);
    assert.equal(result.data.state,'Executed');assert.equal(result.data.operation.state,'Done');assert.equal(result.data.operation.done,true);
    assert.equal(result.data.operation.timestampMeaning,'done-sentinel');assert.equal(result.data.operation.readyAt,null);
    assert.equal((await get('/sandbox')).data.displayPageSize,'30');
    const totals=await f.client.readContract({address:f.timed,abi:f.artifact('TimelockedProtocolGovernor').abi,functionName:'proposalVotes',args:[id]}) as bigint[];
    assert.equal(result.data.votes.for,totals[1].toString());
    const logs=await source.page(0n,(await source.head()).number),count=store.events(0,100).length;
    store.replay(logs);await index.refresh();assert.equal(store.events(0,100).length,count);assert.equal(store.proposals().length,2);
    const canceled=await proposed(f,'cancel voting only',false);
    await f.write(f.voting,'ProtocolGovernor','cancel',[p.targets,p.values,p.data,dh('cancel voting only')]);
    assert.equal((await get(`/proposals/${f.voting}/${canceled}`)).data.state,'Canceled');
    for(const method of ['POST','PUT','DELETE'])assert.equal((await fetch(`http://127.0.0.1:${port}/api/governance/proposals`,{method})).status,405);
    await assert.rejects(source.client.request({method:'eth_sendTransaction',params:[]} as never));
    const evidence={state:result.data.state,operation,eta:eta.toString(),config:'30',proposalId:id.toString(),proposals:store.proposals().length,
      events:store.events(0,100).length,replayedWithoutDuplicates:true,apiComparedWithCanonical:true,allWritesOwnedAnvilOnly:true};
    const out=resolve(import.meta.dirname,'../../../../.verification/p5-07');mkdirSync(out,{recursive:true});writeFileSync(join(out,'anvil-proof.json'),json(evidence)+'\n');
  }finally{if(server)await new Promise<void>(r=>server!.close(()=>r()));db.close();await f.stop();}
});

test('actual RPC truncation/failure recovery, fallback, wrong chain and wrong runtime rejected',async()=>{
  const f=await startGovernanceFixture(),db=new Database(':memory:');
  try {
    let truncated=true,offline=false;
    const fetcher:typeof fetch=async(input,init)=>{
      if(offline)throw new TypeError('offline');
      const response=await fetch(input,init),request=JSON.parse(String(init?.body));
      if(truncated&&request.method==='eth_getLogs')return Response.json({...await response.json(),result:[]});
      return response;
    };
    const store=new GovernanceStore(db,f.manifest),source=new GovernanceRpcSource(f.manifest,[f.data.rpcUrl],fetcher),index=new GovernanceIndexer(store,source);
    assert.equal((await read(index)).status,503);assert.equal(store.cursor(),null);
    truncated=false;assert.equal((await read(index,'/sandbox')).status,200);
    offline=true;assert.equal((await read(index)).status,503);offline=false;
    const fallback=new GovernanceRpcSource(f.manifest,['http://127.0.0.1:1/',f.data.rpcUrl]);assert.equal((await fallback.head()).number,(await f.client.getBlock()).number);
    const wrongFetch:typeof fetch=async(input,init)=>{
      const r=await fetch(input,init),q=JSON.parse(String(init?.body));return q.method==='eth_chainId'?Response.json({...await r.json(),result:'0x1'}):r;
    };
    await assert.rejects(new GovernanceRpcSource(f.manifest,[f.data.rpcUrl],wrongFetch).head());
    const wrong=validateManifest({...f.manifest,contracts:f.manifest.contracts.map(c=>c.kind==='ProtocolGovernor'?{...c,address:f.asset}:c)});
    const otherDb=new Database(':memory:');try{
      const other=new GovernanceIndexer(new GovernanceStore(otherDb,wrong),new GovernanceRpcSource(wrong,[f.data.rpcUrl]));assert.equal((await read(other)).status,503);
    }finally{otherDb.close();}
  }finally{db.close();await f.stop();}
});

test('actual Anvil reorg rolls back orphan proposal and persists canonical cursor across restart',async()=>{
  const f=await startGovernanceFixture(),dir=mkdtempSync(join(tmpdir(),'tl-governance-'));let db=new Database(join(dir,'history.sqlite'));
  try {
    let store=new GovernanceStore(db,f.manifest),index=new GovernanceIndexer(store,new GovernanceRpcSource(f.manifest,[f.data.rpcUrl]));await index.refresh();
    const snapshot=await f.testClient.snapshot(),orphan=await proposed(f,'orphan branch');await index.refresh();assert.equal(store.proposals().length,1);
    await f.testClient.revert({id:snapshot});assert.equal((await read(index)).status,503); // Shorter head cannot be mislabeled fresh.
    const canonical=await proposed(f,'replacement branch');await f.testClient.mine({blocks:2});const result=body(await read(index));
    assert.equal(result.data.length,1);assert.equal(result.data[0].proposalId,canonical.toString());assert.notEqual(orphan,canonical);
    assert.equal((await read(index,`/proposals/${f.timed}/${orphan}`)).status,404);
    assert((store.db.query('SELECT COUNT(*) n FROM gov_orphans').get() as {n:number}).n>0);
    const cursor=store.cursor()!,events=store.events().length;db.close();db=new Database(join(dir,'history.sqlite'));
    store=new GovernanceStore(db,f.manifest);assert.equal(store.cursor()!.hash,cursor.hash);
    index=new GovernanceIndexer(store,new GovernanceRpcSource(f.manifest,[f.data.rpcUrl]));body(await read(index));assert.equal(store.proposals().length,1);assert.equal(store.events().length,events);
  }finally{db.close();rmSync(dir,{recursive:true,force:true});await f.stop();}
});
