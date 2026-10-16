import {test} from 'bun:test';
import {Database} from 'bun:sqlite';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {IndexStore} from './verification-workspace/frontend/src/indexer/store';
import {readIndexerResponse} from './verification-workspace/frontend/src/indexer/apiResponse';
import {digest,historyIdentity} from './verification-workspace/frontend/src/blockchain/reviewerHistory.test-support';
const details:any[]=[];
import {afterAll} from 'bun:test';
afterAll(()=>writeFileSync(join(import.meta.dirname,'concurrency-details.json'),JSON.stringify(details,null,2)));
function f(mode:string) {
 const path=join(mkdtempSync(join(tmpdir(),'fix02-independent-concurrency-')),'db.sqlite');
 const w=new Database(path,{create:true});w.exec(`PRAGMA journal_mode=${mode};PRAGMA busy_timeout=0`);const writer=new IndexStore(w,31337,historyIdentity.registry);writer.applyPage([],1n,digest(1));
 const db=new Database(path),store=new IndexStore(db,31337,historyIdentity.registry);
 return {path,w,writer,db,store,close(){db.close();w.close();}};
}
const read=(store:IndexStore)=>readIndexerResponse(store,new URL('http://localhost/api/indexer/projects')) as any;
for(const timeout of [0,40])test(`DELETE busy_timeout ${timeout}ms is bounded and cleanup works`,()=>{
 const c=f('DELETE');
 try {
  const defaultTimeout=c.db.query('PRAGMA busy_timeout').get();assert.equal((defaultTimeout as any).timeout,0);
  c.db.exec(`PRAGMA busy_timeout=${timeout}`);c.w.exec('BEGIN EXCLUSIVE');
  let r:any;const before=performance.now();try{r=read(c.store);}finally{c.w.exec('ROLLBACK');}const ms=performance.now()-before;
  assert.equal(r.status,503);assert.equal(c.db.inTransaction,false);assert(ms<2000);if(timeout)assert(ms>=20);
  assert.equal(read(c.store).status,200);details.push({mode:'DELETE',timeoutMs:timeout,observedMs:ms,defaultTimeout,status:r.status,recovered:true});
 }finally{c.close();}
});
for(const mode of ['DELETE','WAL'])test(`${mode} held reader + independent worker writer + WAL checkpoint retention`,async()=>{
 const c=f(mode),worker=new Worker(new URL('./concurrency-worker.ts',import.meta.url).href),buffer=new SharedArrayBuffer(8),a=new Int32Array(buffer);
 const ready=new Promise<void>((resolve,reject)=>{worker.addEventListener('message',(e:any)=>{if(e.data.ready)resolve();});worker.addEventListener('error',reject);});
 const done=new Promise<any>((resolve,reject)=>{worker.addEventListener('message',(e:any)=>{if(e.data.done)resolve(e.data);});worker.addEventListener('error',reject);});
 try {
  worker.postMessage({path:c.path,mode,buffer});await ready;
  const count=c.store.projectCount.bind(c.store);let nativeTransaction=false;
  c.store.projectCount=()=>{
   nativeTransaction=c.db.inTransaction;Atomics.store(a,0,1);Atomics.notify(a,0);
   // This is an intentional held read transaction. A separate real worker must
   // complete its write attempt before this API read can proceed; no sleep.
   while(Atomics.load(a,0)===1)assert.notEqual(Atomics.wait(a,0,1,5000),'timed-out');
   assert.equal(Atomics.load(a,0),mode==='DELETE'?3:2);return count();
  };
  const started=performance.now(),r=read(c.store),ms=performance.now()-started;c.store.projectCount=count;
  assert(nativeTransaction);assert.equal(r.status,200);assert.equal(r.body.indexedBlock,'1');assert.equal(c.db.inTransaction,false);
  Atomics.store(a,1,1);Atomics.notify(a,1);const end=await done;
  assert.equal(end.blocked,mode==='DELETE');if(mode==='WAL'){assert.equal(end.checkpointWhileReader.busy,1);assert.equal(end.checkpointAfterReader.busy,0);}
  assert.equal(read(c.store).body.indexedBlock,'2');details.push({mode,heldReadMs:ms,...end});
 }finally{Atomics.store(a,1,1);Atomics.notify(a,1);worker.terminate();c.close();}
},10000);
