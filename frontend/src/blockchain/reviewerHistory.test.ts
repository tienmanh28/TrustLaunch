import {describe,it,expect} from 'vitest';
import {projectReviewerHistory,reviewerHistoryFor,reviewerHistoryTotals,validateReviewerHistorySnapshot,historyDigest,type ReviewerHistorySnapshot} from './reviewerHistory';
import {historyFlow,historyIdentity,reviewer,address,digest} from './reviewerHistory.test-support';
import realSnapshot from '../../public/historical/reviewer-sepolia-v1.json';
import pin from './reviewerHistoryPin.json';
import {readFileSync} from 'node:fs';
describe('canonical reviewer history',()=>{
 it('reconstructs actual D2 assignment, reservation, acceptance, lock, release and earned10',()=>{
  const snapshot=validateReviewerHistorySnapshot(realSnapshot,pin.identity as ReviewerHistorySnapshot['identity']);const entries=projectReviewerHistory(snapshot.identity,snapshot.logs);
  const account='0x87Dd4D01056B295dEAe4396d8A7603175361A270';const own=reviewerHistoryFor(entries,account);
  expect(own.map(e=>e.category)).toEqual(['STAKE_DEPOSITED','REWARD_RESERVED','STAKE_LOCKED','REVIEW_ACCEPTED','STAKE_RELEASED','REVIEW_DECIDED','REWARD_EARNED']);
  const reward=own.find(e=>e.category==='REWARD_EARNED')!;
  expect(reward).toMatchObject({amount:'10000000',projectId:'0x5f738245f07113f5646582c9f56386390176bb6a7512b70395c5e0a05810be38',reviewId:'0xb39cadeebf51ec4b823f60b4896bd83410956db994405c4eaa3aca9811496088',milestone:'0',attempt:1});
  expect(own.find(e=>e.category==='STAKE_RELEASED')?.amount).toBe('100000000');
  expect(reviewerHistoryTotals(entries,account)).toMatchObject({earned:10_000_000n,claimed:0n,deposited:100_000_000n,completed:1});
  expect(reviewerHistoryFor(entries,'0xA52992d10d8E9a6bb0689109E953F0BAb98CBF69')).toEqual([]);
  const bytes=readFileSync(new URL('../../public/historical/reviewer-sepolia-v1.json',import.meta.url),'utf8');expect(historyDigest(bytes)).toBe(pin.digest);
 });
 it('duplicate replay and reversed input have identical canonical order',()=>{const l=historyFlow();expect(projectReviewerHistory(historyIdentity,[...l,...l].reverse())).toEqual(projectReviewerHistory(historyIdentity,l));});
 it('validates snapshot cutoff, hash, namespace and known malformed event',()=>{
  const s:ReviewerHistorySnapshot={schemaVersion:1,identity:historyIdentity,throughBlock:'4',throughBlockHash:digest(4),finality:'finalized',logs:historyFlow(),blockHashes:Object.fromEntries([1,2,3,4].map(n=>[String(n),digest(n)]))};
  expect(validateReviewerHistorySnapshot(s,historyIdentity)).toBe(s);
  expect(()=>validateReviewerHistorySnapshot({...s,throughBlock:'3'},historyIdentity)).toThrow();
  expect(()=>validateReviewerHistorySnapshot({...s,blockHashes:{...s.blockHashes,'3':digest(8)}},historyIdentity)).toThrow();
  expect(()=>validateReviewerHistorySnapshot(s,{...historyIdentity,staking:address(8)})).toThrow();
  expect(()=>projectReviewerHistory(historyIdentity,[{...historyFlow()[1],data:'0x'}])).toThrow();
 });
 it('reviewer identity filtering and aggregate reward credit never duplicate decision amounts',()=>{const e=projectReviewerHistory(historyIdentity,historyFlow());expect(reviewerHistoryFor(e,address(8))).toEqual([]);expect(reviewerHistoryTotals(e,reviewer).earned).toBe(10_000_000n);expect(e.find(e=>e.category==='REVIEW_DECIDED')?.amount).toBeUndefined();});
});
