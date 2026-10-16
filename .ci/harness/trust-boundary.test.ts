import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {Database} from 'bun:sqlite';
import {mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {IndexStore} from './verification-workspace/frontend/src/indexer/store';
import {syncIndex} from './verification-workspace/frontend/src/indexer/sync';
import {readIndexerResponse} from './verification-workspace/frontend/src/indexer/apiResponse';
const corpus=JSON.parse(readFileSync(import.meta.dirname+'/independent-corpus.json','utf8'));
const cases=corpus.filter((c:any)=>!c.expected&&!['seeded-rational-numeric','structural-mutation','structural-deletion'].includes(c.kind));
const h=`0x${'2'.repeat(64)}` as const,registry=`0x${'1'.repeat(40)}` as const,details:any[]=[];
for(const mode of ['DELETE','WAL'])test(`${mode}: independent invalid states fail all consumers before writes/RPC and release native transaction`,async()=>{
 const path=join(mkdtempSync(join(import.meta.dirname,'trust-boundary-')),'index.sqlite');
 const db=new Database(path,{create:true});db.exec(`PRAGMA journal_mode=${mode};PRAGMA busy_timeout=0`);const store=new IndexStore(db,31337,registry),other=new Database(path);
 store.applyPage([],1n,h);let rpcCalls=0;
 const forbidden=async()=>{rpcCalls++;throw new Error('RPC must not be reached');};
 const source={head:forbidden,blockHash:forbidden,registryEvents:forbidden,escrowEvents:forbidden};
 try{
 for(const c of cases){
  other.query("UPDATE index_meta SET value=CAST(? AS TEXT) WHERE key='cursor'").run(Buffer.from(c.raw));
  const original=other.query("SELECT hex(value) AS hex FROM index_meta WHERE key='cursor'").get();
  assert.throws(()=>store.cursor(),/Invalid stored indexer cursor/);
  for(const route of ['/api/indexer/projects',`/api/indexer/activity?projectId=${h}`,`/api/indexer/reviewer-history?reviewer=${registry}`]){
   assert.throws(()=>readIndexerResponse(store,new URL('http://localhost'+route)),/Invalid stored indexer cursor/);assert.equal(db.inTransaction,false);
  }
  assert.throws(()=>store.applyPage([],2n,h),/Invalid stored indexer cursor/);
  await assert.rejects(syncIndex(store,source,0n),/Invalid stored indexer cursor/);assert.equal(rpcCalls,0);
  assert.deepEqual(other.query("SELECT hex(value) AS hex FROM index_meta WHERE key='cursor'").get(),original);
  other.exec('BEGIN EXCLUSIVE; ROLLBACK');
  assert.equal(store.projectCount(),0);assert.deepEqual(store.activity(),[]);
  other.query("UPDATE index_meta SET value=? WHERE key='cursor'").run(JSON.stringify({block:'1',hash:h}));
  const r=readIndexerResponse(store,new URL('http://localhost/api/indexer/projects')) as any;assert.equal(r.status,200);assert.equal(r.body.indexedBlock,'1');assert.equal(db.inTransaction,false);
 }
 details.push({mode,cases:cases.length,rpcCalls,cleanupVerified:true,persistedBytesUnchanged:true});
 }finally{other.close();db.close();writeFileSync(import.meta.dirname+'/trust-boundary-results.json',JSON.stringify(details,null,2));}
});
