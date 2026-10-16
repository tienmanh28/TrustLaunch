import {test, afterAll} from 'bun:test';
import {Database, constants} from 'bun:sqlite';
import assert from 'node:assert/strict';
import {mkdtempSync, readFileSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {IndexStore, INDEX_SCHEMA_VERSION} from './verification-workspace/frontend/src/indexer/store';
import {readIndexerResponse} from './verification-workspace/frontend/src/indexer/apiResponse';
import {address, digest, historyIdentity, historyFlow, reviewer, creator} from './verification-workspace/frontend/src/blockchain/reviewerHistory.test-support';
import {projectReviewerHistory} from './verification-workspace/frontend/src/blockchain/reviewerHistory';
import {encodeAbiParameters, encodeEventTopics, parseAbiItem, isAddress, isHex} from './verification-workspace/frontend/node_modules/viem/_esm/index.js';
import {sendJson as json, withRequestBoundary} from './verification-workspace/frontend/src/indexer/httpBoundary';
const baseDir = import.meta.dirname;
const baseline = false;
const sourcePath = join(import.meta.dirname,'verification-workspace/frontend/scripts/serve-indexer.ts');
const source = readFileSync(sourcePath, 'utf8');
const begin=source.indexOf('const server = createServer(');assert(begin>=0);
const fragment=source.slice(begin,source.indexOf(".listen(port, '127.0.0.1'"))+';';
const compiled = new Bun.Transpiler({loader:'ts'}).transformSync(fragment);
const sourceHash = createHash('sha256').update(source).digest('hex');
const results: unknown[] = [];
afterAll(() => writeFileSync(join(baseDir, baseline ? 'baseline-adversarial-details.json' : 'adversarial-details.json'), JSON.stringify({sourcePath,sourceHash,fragmentSha256:createHash('sha256').update(fragment).digest('hex'),baseline,results},null,2)));
function handler(store: IndexStore) {
 let callback: any;
 new Function('store','base','createServer','isAddress','isHex','metadataDir','readIndexerResponse','withRequestBoundary','json',compiled)(store,{schemaVersion:INDEX_SCHEMA_VERSION,chainId:store.chainId,registry:store.registry},(fn:any)=>{callback=fn;return {};},isAddress,isHex,undefined,readIndexerResponse,withRequestBoundary,json);
 return (path:string) => {
  let status:number|undefined,raw:string|undefined,error:any,headers:any;
  try {callback({url:path,method:'GET',headers:{host:'localhost'},on:()=>{}},{on:()=>{},writeHead:(s:number,h:any)=>{assert.equal(store.db.inTransaction,false,'COMMIT/ROLLBACK must precede HTTP headers');status=s;headers=h;},end:(s:string)=>{raw=s;}});} catch(e) {error=e;}
  return {status,raw,body:raw?JSON.parse(raw):undefined,error,headers};
 };
}
const event = parseAbiItem('event ProjectCreated(bytes32 indexed projectId, address indexed creator, address indexed escrow, bytes32 slugHash, bytes32 metadataHash, string metadataURI)');
function log(n:number):any {return {address:historyIdentity.registry,blockNumber:BigInt(n),blockHash:digest(n),transactionHash:digest(n+1000),logIndex:0,topics:encodeEventTopics({abi:[event],eventName:'ProjectCreated',args:{projectId:digest(n),creator,escrow:address(n+100)}}),data:encodeAbiParameters([{type:'bytes32'},{type:'bytes32'},{type:'string'}],[digest(n),digest(n),`https://example.test/${n}.json`])};}
const paid=parseAbiItem('event ContributionReceived(address indexed contributor,uint256 requestedAmount,uint256 receivedAmount)');
function payment(n:number):any{return {address:address(101),blockNumber:BigInt(n),blockHash:digest(n),transactionHash:digest(1000+n),logIndex:0,topics:encodeEventTopics({abi:[paid],eventName:'ContributionReceived',args:{contributor:creator}}),data:encodeAbiParameters([{type:'uint256'},{type:'uint256'}],[3n,3n])};}
function flow(start:number,other=false):any[] {return historyFlow(digest(other?77:7),address(other?77:7),0n,start,other?address(55):reviewer,4).map(l=>({...l,blockNumber:BigInt(l.blockNumber)}));}
function fixture(mode:string,review=false,shared=false) {
 const path=join(mkdtempSync(join(tmpdir(),'fix02-independent-')),'index.sqlite');
 const flags=constants.SQLITE_OPEN_READWRITE|constants.SQLITE_OPEN_CREATE|(shared?constants.SQLITE_OPEN_SHAREDCACHE:constants.SQLITE_OPEN_PRIVATECACHE);
 const w=new Database(path,flags);w.exec(`PRAGMA journal_mode=${mode};PRAGMA busy_timeout=0`);
 const writer=new IndexStore(w,31337,historyIdentity.registry,review?historyIdentity:undefined);
 const db=new Database(path,flags);db.exec('PRAGMA busy_timeout=0');const store=new IndexStore(db,31337,historyIdentity.registry,review?historyIdentity:undefined);
 return {path,w,db,store,writer,close(){db.close();w.close();}};
}
function trace(f:ReturnType<typeof fixture>,fire:(sql:string)=>void,requireTransaction=!baseline) {
 const query=f.db.query.bind(f.db),calls:any[]=[];
 f.db.query=(sql:string) => {
  const statement=query(sql);
  return new Proxy(statement,{get(target,key){const value=Reflect.get(target,key,target);if(typeof value!=='function')return value;return (...args:any[])=>{
   if(['get','all','run'].includes(String(key))) {
    const active=f.db.inTransaction;calls.push({sql,active,method:String(key)});
    if(requireTransaction)assert.equal(active,true,'all statement execution must be inside native transaction');
    const result=value.apply(target,args);fire(sql);return result;
   }
   return value.apply(target,args);
  };}}) as any;
 };
 return {calls,restore(){f.db.query=query;}};
}
for(const mode of ['DELETE','WAL'])for(const route of ['projects','activity','reviewer-history'])for(const boundary of route==='activity'?['cursor','page']:['cursor','count','page']) {
 test(`${mode} exact HTTP callback ${route} writer after ${boundary}`,()=>{
  const review=route==='reviewer-history',f=fixture(mode,review);
  try {
   f.writer.applyPage(review?flow(1):[log(1),log(2)],review?4n:2n,digest(review?4:2));
   const invoke=handler(f.store),path=review?`/api/indexer/reviewer-history?reviewer=${creator}`:route==='activity'?`/api/indexer/activity?projectId=${digest(1)}`:'/api/indexer/projects';
   const expected=invoke(path);assert.equal(expected.status,200);
   let fired=false,blocked=false;
   const write=()=>f.writer.applyPage(review?flow(5,true):[route==='activity'?payment(3):log(3)],review?8n:3n,digest(review?8:3));
   const t=trace(f,sql=>{
    const match=boundary==='cursor'?sql.includes('index_meta'):boundary==='count'?sql.includes('COUNT('):sql.includes(review?'SELECT payload FROM reviewer_history':route==='activity'?'SELECT * FROM activity':'SELECT * FROM projects');
    if(fired||!match)return;fired=true;
    if(mode==='WAL')write();else {assert.throws(write,(e:any)=>e.code==='SQLITE_BUSY');blocked=true;}
   });
   const actual=invoke(path);t.restore();assert.equal(actual.error,undefined);assert(fired);
   assert.equal(actual.status,200);assert.deepEqual(actual.body,expected.body);assert.equal(f.db.inTransaction,false);
   assert.equal(t.calls.length,route==='activity'?2:3);assert(f.store.reviewer===undefined||f.store.reviewer.db===f.db);
   if(blocked)write();assert.equal(invoke(path).body.indexedBlock,review?'8':'3');
   results.push({mode,route,boundary,queries:t.calls,writerBlocked:blocked,responseWasPreviousSnapshot:true});
  }finally{f.close();}
 });
}
