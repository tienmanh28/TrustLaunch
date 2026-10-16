import {test} from 'bun:test';
import {Database} from 'bun:sqlite';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {IndexStore} from './verification-workspace/frontend/src/indexer/store';
import {readIndexerResponse} from './verification-workspace/frontend/src/indexer/apiResponse';
import {projectReviewerHistory} from './verification-workspace/frontend/src/blockchain/reviewerHistory';
import {digest,address,historyIdentity,historyFlow,historyLog,reviewer,creator} from './verification-workspace/frontend/src/blockchain/reviewerHistory.test-support';
for(const mode of ['DELETE','WAL'])test(`${mode} independent raw-event history oracle, SQL COUNT and ownership pagination`,()=>{
 const dir=mkdtempSync(join(tmpdir(),'combined-oracle-')),db=new Database(join(dir,'db.sqlite'),{create:true});db.exec(`PRAGMA journal_mode=${mode}`);const store=new IndexStore(db,31337,historyIdentity.registry,historyIdentity);
 try{
  const raw=[...historyFlow(digest(70),address(70),0n,1,reviewer,4),...historyFlow(digest(80),address(80),0n,5,address(88),4),...Array.from({length:45},(_,i)=>historyLog('ReviewerStaked',{reviewer,amount:BigInt(i+1)},i+9))];
  store.applyPage(raw.map(l=>({...l,blockNumber:BigInt(l.blockNumber)})) as any,53n,digest(53));
  const expected=projectReviewerHistory(historyIdentity,raw),observed=[];
  for(const who of [reviewer,creator,address(88),address(99)]){
   // Independent predicate: an entry with a reviewer belongs to that reviewer;
   // only reviewer-less entries fall back to beneficiary, even if both exist.
   const mine=expected.filter(e=>e.reviewer?e.reviewer.toLowerCase()===who.toLowerCase():e.beneficiary?.toLowerCase()===who.toLowerCase());const combined=[];
   for(let start=0;start<=mine.length+20;start+=20){const r:any=readIndexerResponse(store,new URL(`http://localhost/api/indexer/reviewer-history?reviewer=${who}&start=${start}&limit=20`));assert.equal(r.status,200);assert.equal(r.body.total,mine.length);assert.deepEqual(r.body.history,JSON.parse(JSON.stringify(mine.slice(start,start+20))));assert.equal(r.body.indexedBlock,'53');assert.equal(r.body.indexedBlockHash,digest(53));combined.push(...r.body.history);assert.equal(db.inTransaction,false);}
   assert.equal(new Set(combined.map(e=>e.id)).size,mine.length);assert.equal(combined.length,mine.length);observed.push({who,total:mine.length,unique:combined.length});
  }
  const payload=db.query('SELECT event_id,payload FROM reviewer_history WHERE reviewer=? ORDER BY block_number,log_index LIMIT 1').get(reviewer) as any;db.query('UPDATE reviewer_history SET payload=? WHERE event_id=?').run('{broken',payload.event_id);
  assert.throws(()=>readIndexerResponse(store,new URL(`http://localhost/api/indexer/reviewer-history?reviewer=${reviewer}`)));assert.equal(db.inTransaction,false);
  db.query('UPDATE reviewer_history SET payload=? WHERE event_id=?').run(payload.payload,payload.event_id);assert.equal(readIndexerResponse(store,new URL(`http://localhost/api/indexer/reviewer-history?reviewer=${reviewer}`)).status,200);
  writeFileSync(join(import.meta.dirname,`ownership-${mode}.json`),JSON.stringify({mode,observed,corruptPayloadThrowsAndRepaired:true},null,2));
 }finally{db.close();}
});
