/** Pure offline staging. Never writes canonical public files or calls an RPC. */
import assert from 'node:assert/strict';
import {Database} from 'bun:sqlite';
import type {Hex,Address} from 'viem';
import {historyDigest,projectReviewerHistory,reviewerHistoryTotals,validateReviewerHistorySnapshot,type ReviewerHistoryIdentity,type ReviewerHistoryLog} from './src/blockchain/reviewerHistory';
import {IndexStore,type ChainLog} from './src/indexer/store';
interface Pin {schemaVersion:number;path:string;digest:Hex;identity:ReviewerHistoryIdentity}
export function stageWithdrawalHistory(archivedBytes:string,pin:Pin,verified:any){
 assert.equal(historyDigest(archivedBytes),pin.digest,'Archived pin mismatch');
 const before=validateReviewerHistorySnapshot(JSON.parse(archivedBytes),pin.identity);
 assert.equal(verified.status,'PASS_MATURE_WITHDRAWAL_READONLY_VERIFICATION');
 assert.equal(verified.historyFinality?.status,'PASS_FINALIZED_CUTOFF','Finalized evidence required');
 assert(BigInt(verified.historyFinality.block)>=BigInt(verified.block));
 assert.equal(verified.delta?.remainingCustodyRaw,'20000001');
 assert(BigInt(verified.block)>BigInt(before.throughBlock),'Withdrawal must follow archived cutoff');
 assert.equal(verified.receipt.transactionHash.toLowerCase(),verified.hash.toLowerCase());
 assert.equal(verified.receipt.blockHash,verified.blockHash);
 assert.equal(verified.transaction.chainId,pin.identity.chainId);
 const logs=verified.receipt.logs.filter((l:any)=>l.address.toLowerCase()===pin.identity.staking.toLowerCase());
 assert.equal(logs.length,1,'One staking withdrawal log required');
 const raw=logs[0];
 assert.equal(raw.transactionHash.toLowerCase(),verified.hash.toLowerCase());
 assert.equal(raw.blockHash,verified.blockHash);
 assert.equal(String(raw.blockNumber),String(verified.block));assert(!raw.removed);
 assert.equal(verified.historyGap?.status,'PASS_CANONICAL_GAP_READ','Complete canonical history gap required');
 assert.equal(verified.historyGap.fromBlock,String(BigInt(before.throughBlock)+1n));
 assert.equal(verified.historyGap.toBlock,String(verified.block));
 assert.equal(verified.historyGap.archivedCutoffHash,before.throughBlockHash);
 // This frozen single-withdrawal successor scope must stop on any intervening
 // coordinator/staking event rather than silently omit it from a finalized pin.
 assert.equal(verified.historyGap.logs.length,1,'Unexpected intervening events require a full successor review');
 const gapLog=verified.historyGap.logs[0];
 for(const key of ['address','blockNumber','blockHash','transactionHash','logIndex','data'])assert.equal(String(gapLog[key]).toLowerCase(),String(raw[key]).toLowerCase(),'Gap/receipt join mismatch: '+key);
 assert.deepEqual(gapLog.topics,raw.topics);
 const log:ReviewerHistoryLog={address:raw.address,blockNumber:String(raw.blockNumber),blockHash:raw.blockHash,transactionHash:raw.transactionHash,logIndex:raw.logIndex,topics:raw.topics,data:raw.data};
 const proposed={...before,throughBlock:String(verified.block),throughBlockHash:verified.blockHash,logs:[...before.logs,log],blockHashes:{...before.blockHashes,[String(verified.block)]:verified.blockHash}};
 validateReviewerHistorySnapshot(proposed,pin.identity);
 const entries=projectReviewerHistory(pin.identity,proposed.logs),previous=projectReviewerHistory(pin.identity,before.logs);
 assert.equal(entries.length,previous.length+1);assert.deepEqual(entries.slice(0,-1),previous);
 const last=entries.at(-1)!;assert.equal(last.event,'StakeWithdrawn');assert.equal(last.amount,'90000000');
 const reviewer=last.reviewer as Address;
 const prevTotals=reviewerHistoryTotals(previous,reviewer),totals=reviewerHistoryTotals(entries,reviewer);
 assert.equal(totals.withdrawn-prevTotals.withdrawn,90000000n);
 assert.equal(totals.deposited-totals.slashed-totals.withdrawn,0n);
 const databases=[new Database(':memory:'),new Database(':memory:')];
 try{
  const stores=databases.map(db=>new IndexStore(db,pin.identity.chainId,pin.identity.registry,pin.identity));
  const chainLogs=proposed.logs.map(l=>({...l,blockNumber:BigInt(l.blockNumber),topics:l.topics as ChainLog['topics']}));
  stores[0].applyPage(chainLogs,BigInt(proposed.throughBlock),proposed.throughBlockHash);
  stores[1].applyPage([...chainLogs,...chainLogs].reverse(),BigInt(proposed.throughBlock),proposed.throughBlockHash);
  for(const s of stores){// SQLite stores the public JSON shape; optional undefined fields are absent.
   assert.deepEqual(s.reviewer!.entries(),JSON.parse(JSON.stringify(entries)));assert.deepEqual(s.cursor(),{block:BigInt(proposed.throughBlock),hash:proposed.throughBlockHash});}
 }finally{for(const db of databases)db.close();}
 const bytes=JSON.stringify(proposed),proposedPin={...pin,digest:historyDigest(bytes)};
 return {status:'PASS_OFFLINE_STAGING_ONLY',snapshot:proposed,bytes,pin:proposedPin,entries:entries.length,reviewer,withdrawalRaw:'90000000',remainingCustodyRaw:'20000001',inputReceipt:verified.hash,published:false,networkRequests:0,scope:'Caller-supplied receipt/finality evidence reconciled offline; publication, fresh live verification and UI acceptance remain separate'};
}
