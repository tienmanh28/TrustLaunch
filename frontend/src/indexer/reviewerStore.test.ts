import {Database} from 'bun:sqlite';
import {expect,test} from 'bun:test';
import {IndexStore,type ChainLog} from './store';
import {syncIndex} from './sync';
import {historyIdentity as identity,historyFlow,historyLog,address,digest,reviewer,project,reviewIdFor,creator} from '../blockchain/reviewerHistory.test-support';
import {projectReviewerHistory,reviewerHistoryFor,reviewerHistoryTotals,type ReviewerHistoryLog} from '../blockchain/reviewerHistory';
const chain=(logs:ReviewerHistoryLog[])=>logs.map(l=>({...l,blockNumber:BigInt(l.blockNumber),topics:l.topics as ChainLog['topics']}));
const store=()=>new IndexStore(new Database(':memory:'),31337,identity.registry,identity);
const apply=(s:IndexStore,l:ReviewerHistoryLog[],end=4)=>s.applyPage(chain(l),BigInt(end),digest(end));
test('single review joins pre-accept lock and represents earned reward once with provenance',()=>{
 const s=store();apply(s,historyFlow());const e=s.reviewer!.forAccount(reviewer);expect(e.length).toBe(7);
 expect(e.find(e=>e.category==='STAKE_LOCKED')).toMatchObject({projectId:project,reviewId:reviewIdFor(),milestone:'0',amount:'100000000',blockHash:digest(3)});
 expect(reviewerHistoryTotals(s.reviewer!.entries(),reviewer).earned).toBe(10_000_000n);
 expect(e.filter(e=>e.blockNumber==='4').map(e=>e.logIndex)).toEqual([0,1,2]);
});
test('same event and same page replay deduplicate with identical projection',()=>{const s=store();const l=historyFlow();apply(s,[...l,...l]);const first=s.reviewer!.entries();apply(s,l);expect(s.reviewer!.entries()).toEqual(first);expect(s.reviewer!.logs().length).toBe(l.length);});
test('multiple reviews/projects/milestones remain separated and ordered',()=>{const s=store();const l=[...historyFlow(),...historyFlow(digest(22),address(22),2n,6)];apply(s,l,9);const rewards=s.reviewer!.entries().filter(e=>e.category==='REWARD_EARNED');expect(rewards.map(e=>[e.projectId,e.milestone])).toEqual([[project,'0'],[digest(22),'2']]);expect(reviewerHistoryTotals(s.reviewer!.entries(),reviewer).earned).toBe(20_000_000n);});
test('global multi-project reward claim has no fabricated project/review allocation',()=>{const s=store();apply(s,[...historyFlow(),...historyFlow(digest(22),address(22),1n,6),historyLog('RewardPaid',{assignedReviewer:reviewer,amount:20_000_000n},10)],10);const e=s.reviewer!.entries().at(-1)!;expect(e.scope).toBe('wallet');expect(e.projectId).toBeUndefined();expect(e.reviewId).toBeUndefined();expect(reviewerHistoryTotals(s.reviewer!.entries(),reviewer).claimed).toBe(20_000_000n);});
test('timeout slash/release never double count settlement amounts',()=>{const s=store();apply(s,historyFlow(project,address(7),0n,1,reviewer,4));const e=s.reviewer!.entries();expect(e.find(e=>e.category==='SLASHED')).toMatchObject({amount:'10000000',direction:'out',projectId:project,milestone:'0'});expect(e.find(e=>e.category==='STAKE_RELEASED')?.amount).toBe('90000000');expect(e.find(e=>e.category==='REVIEW_TIMED_OUT')?.rewardReturned).toEqual('10000000');expect(reviewerHistoryTotals(e,reviewer)).toMatchObject({earned:0n,slashed:10_000_000n});});
test('cancelled/reproposed invitation retains original candidate and reservation joins',()=>{
 const first=historyFlow().slice(0,3);const proposed=historyFlow()[2];
 const closed=historyLog('ProposalClosed',{proposalId:digest(1001),reviewId:reviewIdFor(),reason:0},3);
 const second=historyLog('ReviewProposed',{proposalId:digest(1002),reviewId:reviewIdFor(),proposedReviewer:address(9),projectId:project,milestoneId:0n,attempt:1,nonce:2n,acceptBy:150n,reviewDeadline:200n,evidenceHash:digest(8),criteriaHash:digest(9)},4);
 const e=projectReviewerHistory(identity,[...first,closed,second]);expect(e.find(e=>e.category==='REWARD_UNRESERVED')).toMatchObject({reviewer,projectId:project,amount:'10000000'});expect(e.at(-1)?.reviewer).toBe(address(9));expect(proposed).toBeDefined();
});
test('identity isolation and deployment namespaces reject reuse',()=>{const s=store();apply(s,historyFlow());expect(s.reviewer!.forAccount(address(10))).toEqual([]);expect(()=>new IndexStore(s.db,31337,identity.registry,{...identity,staking:address(20)})).toThrow();expect(()=>new IndexStore(s.db,31337,identity.registry)).toThrow();});
test('restart and corrupt materialization rebuild match independent reindex',()=>{const s=store();apply(s,historyFlow());const e=s.reviewer!.entries();const restarted=new IndexStore(s.db,31337,identity.registry,identity);expect(restarted.reviewer!.entries()).toEqual(e);s.db.exec('DELETE FROM reviewer_history');restarted.reviewer!.rebuild();expect(restarted.reviewer!.entries()).toEqual(e);const fresh=store();apply(fresh,historyFlow().reverse());expect(fresh.reviewer!.entries()).toEqual(e);});
test('conflicting fork/payload or missing join rolls back page and cursor',()=>{const s=store();apply(s,historyFlow());const original=s.reviewer!.entries();expect(()=>apply(s,[{...historyFlow()[1],data:'0x'}])).toThrow();expect(s.reviewer!.entries()).toEqual(original);expect(s.cursor()?.block).toBe(4n);const empty=store();expect(()=>apply(empty,[historyFlow()[3]])).toThrow();expect(empty.cursor()).toBeNull();expect(empty.reviewer!.logs()).toEqual([]);});
test('unknown topic safely ignored; malformed known topic and foreign emitter rejected',()=>{const s=store();apply(s,[{...historyFlow()[0],topics:[digest(9999)],data:'0x'}]);expect(s.reviewer!.entries()).toEqual([]);expect(()=>projectReviewerHistory(identity,[{...historyFlow()[1],data:'0x'}])).toThrow();expect(()=>projectReviewerHistory(identity,[{...historyFlow()[1],address:address(99)}])).toThrow();});
test('review ID and accepted reviewer conflict cannot leak attribution',()=>{const l=historyFlow();const bad=historyLog('StakeReleased',{reviewId:reviewIdFor(),assignedReviewer:address(99),releasedAmount:100n},4,3);expect(()=>projectReviewerHistory(identity,[...l,bad])).toThrow();const forged=historyLog('ReviewAccepted',{reviewId:digest(88),proposalId:digest(1),assignedReviewer:reviewer,projectId:project,milestoneId:0n,attempt:1,deadline:200n},4,3);expect(()=>projectReviewerHistory(identity,[...l,forged])).toThrow();});
test('reviewer source and mixed-fork logs preserve sync fail-closed safety',async()=>{const s=store();let fork=false;const source={head:async()=>4n,blockHash:async(n:bigint)=>fork?digest(999):digest(Number(n)),registryEvents:async()=>[],escrowEvents:async()=>[],reviewerEvents:async()=>chain(historyFlow())};await syncIndex(s,source,1n);fork=true;await expect(syncIndex(s,source,1n)).rejects.toThrow('Reorg');expect(s.cursor()?.hash).toBe(digest(4));});
test('duplicate economic transition under a different transaction cannot double reward',()=>{const l=historyFlow();const duplicate={...l.at(-1)!,transactionHash:digest(555),logIndex:3};expect(()=>projectReviewerHistory(identity,[...l,duplicate])).toThrow();});
test('corrupted raw input refuses rebuild without replacing valid materialized history',()=>{const s=store();apply(s,historyFlow());const e=s.reviewer!.entries();s.db.query('UPDATE reviewer_logs SET payload = ? WHERE event_id = ?').run('{"corrupt":true}',e[0].id);expect(()=>s.reviewer!.rebuild()).toThrow();expect(s.reviewer!.entries()).toEqual(e);});
test('multiple milestones of one project preserve separate review IDs and shared project attribution',()=>{const s=store();apply(s,[...historyFlow(),...historyFlow(project,address(7),1n,6).slice(1)],9);const rewards=s.reviewer!.entries().filter(e=>e.category==='REWARD_EARNED');expect(rewards.map(e=>e.milestone)).toEqual(['0','1']);expect(new Set(rewards.map(e=>e.reviewId)).size).toEqual(2);expect(new Set(rewards.map(e=>e.projectId)).size).toEqual(1);});
test('retry assignment to a different reviewer never moves the original reward/history',()=>{const s=store();const b=address(9);apply(s,[...historyFlow(project,address(7),0n,1,reviewer,3),...historyFlow(project,address(7),0n,6,b,2,2).slice(1)],9);expect(reviewerHistoryTotals(s.reviewer!.entries(),reviewer).earned).toEqual(10_000_000n);expect(reviewerHistoryTotals(s.reviewer!.entries(),b).earned).toEqual(10_000_000n);expect(s.reviewer!.forAccount(reviewer).filter(e=>e.category==='REWARD_EARNED').map(e=>e.attempt)).toEqual([1]);expect(s.reviewer!.forAccount(b).filter(e=>e.category==='REWARD_EARNED').map(e=>e.attempt)).toEqual([2]);});
test('expired proposal unreserves for original candidate without creating a reward or slash',()=>{const s=store();apply(s,[...historyFlow().slice(0,3),historyLog('ProposalClosed',{proposalId:digest(1001),reviewId:reviewIdFor(),reason:1},4)]);const e=s.reviewer!.forAccount(reviewer);expect(e.at(-1)?.category).toEqual('REWARD_UNRESERVED');expect(reviewerHistoryTotals(e,reviewer)).toMatchObject({earned:0n,slashed:0n});});
test('creator beneficiary does not leak another reviewer task history into own reviewer history',()=>{const s=store();apply(s,historyFlow(project,address(7),0n,1,reviewer,4));expect(s.reviewer!.forAccount(creator).some(e=>e.reviewer===reviewer)).toEqual(false);expect(s.reviewer!.entries().find(e=>e.category==='SLASHED')?.beneficiary).toEqual(creator);});

 test('SQL count equals fully projected wallet ownership for reviewer, beneficiary, overlap and empty wallets',()=>{
  const s=store();apply(s,historyFlow(project,address(7),0n,1,reviewer,4));
  const entries=s.reviewer!.entries();
  for(const account of [reviewer,creator,address(10),reviewer.toUpperCase().replace('0X','0x') as typeof reviewer]){
   const expected=entries.filter(e=>(e.reviewer??e.beneficiary)?.toLowerCase()===account.toLowerCase()).length;
   expect(s.reviewer!.count(account)).toEqual(expected);
   expect(s.reviewer!.forAccount(account).length).toEqual(expected);
  }
 });

test('post-audit: empty history and wallet-global null attribution do not leak counts',()=>{
 const s=store(); expect(s.reviewer!.count(reviewer)).toBe(0); expect(s.reviewer!.forAccount(reviewer)).toEqual([]);
 apply(s,[historyLog('ReviewerStaked',{reviewer,amount:1n},1)]);
 const entry=s.reviewer!.entries()[0]; expect(entry.projectId).toBeUndefined(); expect(entry.beneficiary).toBeUndefined();
 expect(s.reviewer!.count(reviewer)).toBe(1); expect(s.reviewer!.count(creator)).toBe(0);
});

test('post-audit: count and every boundary page equal old wallet filter across duplicates',()=>{
 const s=store(); const logs=Array.from({length:41},(_,i)=>historyLog('ReviewerStaked',{reviewer,amount:BigInt(i+1)},i+1));
 apply(s,[...logs,...logs],41);
 const expected=reviewerHistoryFor(s.reviewer!.entries(),reviewer);
 expect(expected.length).toBe(41); expect(s.reviewer!.count(reviewer)).toBe(41);
 for(const start of [0,1,19,20,21,40,41,42])for(const limit of [1,20])expect(s.reviewer!.forAccount(reviewer,start,limit)).toEqual(expected.slice(start,start+limit));
 for(const [start,limit] of [[-1,20],[0,0],[0,21],[0.5,1]])expect(()=>s.reviewer!.forAccount(reviewer,start,limit)).toThrow();
 expect(s.reviewer!.forAccount(creator)).toEqual([]); expect(s.reviewer!.count(creator)).toBe(0);
});
