// Read-only entry points around the accepted SEP05 helpers. No implicit RPC pool,
// wallet, signing, monitoring loop, artifact publication or history-file writes.
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const root=resolve(import.meta.dirname,'../../../../..');
const {prepareMature,verifyFinalDelta}=await import(pathToFileURL(resolve(root,'docs/evidence/phase3-preview-release-review-2026-10-14/sep05-ready.mjs')).href);
const {verifyReceipt}=await import(pathToFileURL(resolve(root,'docs/evidence/phase3-sep05-mature-withdraw-preparation-2026-10-14/withdraw-receipt.mjs')).href);
const METHODS=new Set(['getChainId','getBlock','getTransaction','getTransactionReceipt','getLogs','readContract','getCode','getTransactionCount','getBalance','call','estimateGas']);
function insist(value,message){if(!value)throw Error(message);}
export function readonlyClient(client){
 insist(client&&typeof client.getChainId==='function','Explicit permitted read-only client required');
 return new Proxy(Object.create(null),{get(_target,key){
  insist(METHODS.has(key)&&typeof client[key]==='function','Read-only method refused: '+String(key));
  return client[key].bind(client);
 }});
}
export async function prepareWithdrawal(client){
 const result=await prepareMature(readonlyClient(client));
 return {...result,action:'withdraw',scope:'Fresh preflight only; separate exact owner approval and signing required',broadcasts:0};
}
const revive=x=>typeof x==='string'&&/^\d+$/.test(x)?BigInt(x):Array.isArray(x)?x.map(revive):x&&typeof x==='object'?Object.fromEntries(Object.entries(x).map(([k,v])=>[k,revive(v)])):x;
export async function verifyWithdrawal(hash,proposal,client){
 const c=readonlyClient(client);
 insist(/^0x[0-9a-fA-F]{64}$/.test(hash),'Exact transaction hash required');
 insist(proposal?.action==='withdraw'&&proposal.bounds?.action==='withdraw','Exact withdrawal proposal required');
 const result=await verifyReceipt(hash,proposal,c);
 const report=revive(result),number=BigInt(result.block);
 insist(number>0n,'Invalid receipt block');
 const [block,parent]=await Promise.all([c.getBlock({blockNumber:number}),c.getBlock({blockNumber:number-1n})]);
 insist(block.number===number&&parent.number===number-1n&&block.hash===result.blockHash&&block.parentHash===parent.hash,'Receipt parent linkage mismatch');
 insist(report.receipt.logs.every(log=>log.transactionHash?.toLowerCase()===hash.toLowerCase()&&log.blockHash===block.hash&&log.blockNumber===number&&!log.removed),'Receipt log provenance mismatch');
 const delta=verifyFinalDelta(report.before,report.after,report.events,report.timestamp);
 return {...result,status:'PASS_MATURE_WITHDRAWAL_READONLY_VERIFICATION',delta,scope:'Canonical receipt and exact accounting only; history publication/replay, UI and final owner acceptance remain separate',transactionsSubmitted:0};
}
// A two-descendant canonical receipt is insufficient to label a history snapshot
// finalized. Query that tag separately before preparing a finalized history pin.
export async function verifyFinalizedWithdrawal(hash,proposal,client){
 const c=readonlyClient(client),report=await verifyWithdrawal(hash,proposal,c);
 const finalized=await c.getBlock({blockTag:'finalized'}),number=BigInt(report.block);
 insist(typeof finalized.number==='bigint'&&finalized.number>=number&&/^0x[0-9a-fA-F]{64}$/.test(finalized.hash),'Withdrawal not yet finalized for history');
 insist(finalized.number!==number||finalized.hash===report.blockHash,'Finalized receipt hash mismatch');
 insist((await c.getBlock({blockNumber:number})).hash===report.blockHash,'Receipt changed during finality verification');
 return {...report,historyFinality:{status:'PASS_FINALIZED_CUTOFF',block:String(finalized.number),hash:finalized.hash},scope:'Finalized canonical receipt/accounting verified; staged history and actual UI/publication acceptance remain separate'};
}
export async function verifyWithdrawalHistoryGap(report,archived,client){
 const c=readonlyClient(client);
 insist(report.status==='PASS_MATURE_WITHDRAWAL_READONLY_VERIFICATION'&&report.historyFinality?.status==='PASS_FINALIZED_CUTOFF','Finalized verified receipt required');
 const from=BigInt(archived.throughBlock)+1n,to=BigInt(report.block);
 insist(to>=from&&to-from<64000n,'History gap outside bounded 32-page scope');
 insist((await c.getBlock({blockNumber:from-1n})).hash===archived.throughBlockHash,'Archived cutoff no longer canonical');
 const logs=[];
 for(let start=from;start<=to;start+=2000n){
  const end=start+1999n<to?start+1999n:to;
  const page=await c.getLogs({address:[archived.identity.coordinator,archived.identity.staking],fromBlock:start,toBlock:end});
  insist(Array.isArray(page)&&logs.length+page.length<=20000,'History gap log limit');
  for(const log of page)insist(!log.removed&&log.blockNumber>=start&&log.blockNumber<=end&&[archived.identity.coordinator,archived.identity.staking].some(a=>a.toLowerCase()===log.address.toLowerCase())&&/^0x[0-9a-fA-F]{64}$/.test(log.blockHash)&&/^0x[0-9a-fA-F]{64}$/.test(log.transactionHash)&&Number.isSafeInteger(log.logIndex)&&log.logIndex>=0,'Invalid gap log provenance');
  logs.push(...page);
 }
 for(const number of new Set(logs.map(l=>l.blockNumber))){
  const block=await c.getBlock({blockNumber:number});
  insist(logs.filter(l=>l.blockNumber===number).every(l=>l.blockHash===block.hash),'Gap log noncanonical');
 }
 const [cutoff,receipt]=await Promise.all([c.getBlock({blockNumber:from-1n}),c.getBlock({blockNumber:to})]);
 insist(cutoff.hash===archived.throughBlockHash&&receipt.hash===report.blockHash,'History boundary reorg');
 return {...report,historyGap:{status:'PASS_CANONICAL_GAP_READ',fromBlock:String(from),toBlock:String(to),archivedCutoffHash:archived.throughBlockHash,logs:JSON.parse(JSON.stringify(logs,(_,v)=>typeof v==='bigint'?String(v):v)),maxPages:32,transactionsSubmitted:0}};
}
