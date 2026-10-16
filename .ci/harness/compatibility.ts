import {readIndexerResponse as baselineReadIndexerResponse} from './baseline-workspace/frontend/src/indexer/apiResponse';
import {IndexStore as BaselineIndexStore} from './baseline-workspace/frontend/src/indexer/store';
import {Database} from 'bun:sqlite';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {sendJson as json,withRequestBoundary} from './verification-workspace/frontend/src/indexer/httpBoundary';
import {IndexStore} from './verification-workspace/frontend/src/indexer/store';
import {readIndexerResponse} from './verification-workspace/frontend/src/indexer/apiResponse';
import {address,digest,historyIdentity,historyFlow,historyLog,reviewer,creator} from './verification-workspace/frontend/src/blockchain/reviewerHistory.test-support';
import {isAddress,isHex,parseAbiItem,encodeEventTopics,encodeAbiParameters,getAddress} from './verification-workspace/frontend/node_modules/viem/_esm/index.js';
const created=parseAbiItem('event ProjectCreated(bytes32 indexed projectId, address indexed creator, address indexed escrow, bytes32 slugHash, bytes32 metadataHash, string metadataURI)');
const paid=parseAbiItem('event ContributionReceived(address indexed contributor,uint256 requestedAmount,uint256 receivedAmount)');
const db=new Database(':memory:'),store=new IndexStore(db,31337,historyIdentity.registry,historyIdentity),logs:any[]=[];
for(let n=1;n<=43;n++)logs.push({address:historyIdentity.registry,blockNumber:BigInt(n),blockHash:digest(n),transactionHash:digest(1000+n),logIndex:0,topics:encodeEventTopics({abi:[created],eventName:'ProjectCreated',args:{projectId:digest(n),creator,escrow:address(100+n)}}),data:encodeAbiParameters([{type:'bytes32'},{type:'bytes32'},{type:'string'}],[digest(n),digest(n),`https://example.test/${n}`])});
for(let n=44;n<=65;n++)logs.push({address:address(101),blockNumber:BigInt(n),blockHash:digest(n),transactionHash:digest(1000+n),logIndex:0,topics:encodeEventTopics({abi:[paid],eventName:'ContributionReceived',args:{contributor:creator}}),data:encodeAbiParameters([{type:'uint256'},{type:'uint256'}],[3n,3n])});
for(const l of historyFlow(digest(77),address(77),0n,70,reviewer,4))logs.push({...l,blockNumber:BigInt(l.blockNumber)});
for(let n=78;n<=118;n++){const l=historyLog('ReviewerStaked',{reviewer,amount:1n},n);logs.push({...l,blockNumber:BigInt(l.blockNumber)});}
store.applyPage(logs,118n,digest(118));
const baselineStore=new BaselineIndexStore(db,31337,historyIdentity.registry,historyIdentity);
function capture(baseline:boolean) {
 const source=readFileSync(join(import.meta.dirname,baseline?'baseline-workspace':'verification-workspace','frontend/scripts/serve-indexer.ts'),'utf8');
 const fragment=source.slice(source.indexOf('const server = createServer('),source.indexOf(".listen(port, '127.0.0.1'"))+';';let cb:any;
 new Function('store','base','createServer','isAddress','isHex','metadataDir','readIndexerResponse','withRequestBoundary','json',new Bun.Transpiler({loader:'ts'}).transformSync(fragment))(baseline?baselineStore:store,{schemaVersion:1,chainId:31337,registry:store.registry},(f:any)=>{cb=f;return {};},isAddress,isHex,undefined,baseline?baselineReadIndexerResponse:readIndexerResponse,withRequestBoundary,json);
 return (path:string,method='GET',host='localhost')=>{
  let status:any,headers:any,body:any;
  cb({url:path,method,headers:{host},on:()=>{}},{on:()=>{},writeHead:(s:any,h:any)=>{assert.equal(db.inTransaction,false);status=s;headers=h;},end:(b:any)=>{body=JSON.parse(b);}});
  return {status,headers,body};
 };
}
const before=capture(true),after=capture(false),cases:any[]=[];
for(const start of ['0','1','20','40','43','1000','9007199254740991','-1','1.5','0x10'])for(const limit of ['1','20','0','21'])for(const route of ['/api/indexer/projects',`/api/indexer/activity?projectId=${digest(1)}`,`/api/indexer/activity?projectId=${digest(99)}`,`/api/indexer/reviewer-history?reviewer=${reviewer}`,`/api/indexer/reviewer-history?reviewer=${creator}`,`/api/indexer/reviewer-history?reviewer=${address(99)}`]) {
 const path=route+(route.includes('?')?'&':'?')+`start=${start}&limit=${limit}`;assert.deepEqual(after(path),before(path));cases.push({path});
}
for(const path of ['/missing','/api/indexer/projects','/api/indexer/activity','/api/indexer/activity?projectId=0x12','/api/indexer/reviewer-history?reviewer=no',`/api/indexer/reviewer-history?reviewer=${getAddress(address(0xabcdef))}`,'/api/metadata',`/api/metadata/${digest(1)}.json`]){assert.deepEqual(after(path),before(path));cases.push({path});}
for(const host of ['[','user@localhost','localhost/path','localhost','127.0.0.1:8787','[::1]:8787']){assert.deepEqual(after('/api/indexer/projects','GET',host),before('/api/indexer/projects','GET',host));cases.push({host});}
assert.deepEqual(after('/api/indexer/projects','POST'),before('/api/indexer/projects','POST'));cases.push({method:'POST'});
const r=after('/api/indexer/projects?start=40&limit=20');assert.equal(r.body.total,43);assert.deepEqual(r.body.projects.map((p:any)=>p.project_id),[digest(41),digest(42),digest(43)]);assert.equal(r.body.indexedBlock,'118');
const activity=after(`/api/indexer/activity?projectId=${digest(1)}&start=20&limit=20`);assert.deepEqual(activity.body.activity.map((p:any)=>p.block_number),[45,44,1]);
writeFileSync(join(import.meta.dirname,'compatibility-results.json'),JSON.stringify({status:'PASS',cases:cases.length,sqlRowsProjects:43,activityForFirstProject:23,reviewerStakeEvents:42,comparison:'Exact extracted baseline/successor HTTP callbacks incl JSON serialization; independent expected last pages and cursor',matrix:cases},null,2));console.log(JSON.stringify({status:'PASS',comparisons:cases.length}));db.close();
