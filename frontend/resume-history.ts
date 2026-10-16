import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {historyDigest,projectReviewerHistory,reviewerHistoryTotals} from './src/blockchain/reviewerHistory';
globalThis.fetch=async()=>{throw Error('Offline verification: network forbidden');};
const root='/home/tienm/blockchain/TrustLaunch';
const parent=JSON.parse(readFileSync(root+'/docs/evidence/phase3-independent-closure-2026-10-14/release-manifest.json','utf8'));
const files=['frontend/src/blockchain/reviewerHistory.ts','frontend/src/blockchain/reviewerHistoryGateway.ts','frontend/src/blockchain/canonicalFinancialHistory.ts','frontend/src/indexer/reviewerStore.ts','frontend/src/blockchain/reviewerHistoryPin.json','frontend/public/historical/reviewer-sepolia-v1.json'];
for(const path of files){const expected=parent.sourceFiles.find((r:{path:string})=>r.path===path);assert(expected);assert.equal(createHash('sha256').update(readFileSync(new URL('../'+path,import.meta.url))).digest('hex'),expected.sha256);}
const bytes=readFileSync(new URL('./public/historical/reviewer-sepolia-v1.json',import.meta.url),'utf8');
const snap=JSON.parse(bytes),pin=JSON.parse(readFileSync(new URL('./src/blockchain/reviewerHistoryPin.json',import.meta.url),'utf8'));
assert.equal(historyDigest(bytes),pin.digest);assert.deepEqual(snap.identity,pin.identity);assert.equal(snap.logs.length,32);
const entries=projectReviewerHistory(snap.identity,snap.logs);assert.equal(entries.length,32);
assert.equal(entries.filter(e=>e.event==='StakeWithdrawn').length,0);
for(let i=1;i<entries.length;i++){const a=entries[i-1],b=entries[i];assert(BigInt(a.blockNumber)<BigInt(b.blockNumber)||(a.blockNumber===b.blockNumber&&a.logIndex<b.logIndex));}
const out={status:'PASS_ARCHIVED_G6_SOURCE_PIN_ORDER_BINDING',unchangedSources:files,pin:pin.digest,events:entries.length,throughBlock:snap.throughBlock,throughBlockHash:snap.throughBlockHash,actualWithdrawalEvents:0,networkRequests:0,scope:'Stored canonical history through archived cutoff only; no fresh chain/finality claim. Existing replay/pagination/isolation/receipt joins reused by unchanged source binding.',syntheticFixtureMerged:false};
writeFileSync(new URL('../docs/evidence/phase3-resume-2026-10-15/history-binding.json',import.meta.url),JSON.stringify(out,null,2)+'\n');console.log(JSON.stringify(out));
