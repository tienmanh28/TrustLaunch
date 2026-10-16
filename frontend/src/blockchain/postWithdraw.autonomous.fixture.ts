// TEST ONLY: archived history32 plus an explicitly SYNTHETIC withdrawal.
// This is never written to public history or treated as a canonical receipt.
import {encodeEventTopics,encodeAbiParameters,type Address,type Hex} from 'viem';
import archived from '../../public/historical/reviewer-sepolia-v1.json';
import {reviewerStakingAbi} from './reviewerAbi';
import {projectReviewerHistory,type ReviewerHistorySnapshot,type ReviewerHistoryLog} from './reviewerHistory';
export function syntheticPostWithdraw(){
 const before=structuredClone(archived) as ReviewerHistorySnapshot;
 const beforeEntries=projectReviewerHistory(before.identity,before.logs);
 const reviewer=beforeEntries.filter(e=>e.category==='WITHDRAWAL_REQUESTED').at(-1)!.reviewer!;
 const creator=beforeEntries.find(e=>e.category==='COMPENSATION_CLAIMED')!.beneficiary!;
 const block=(BigInt(before.throughBlock)+1000000n).toString(),blockHash=`0x${'e'.repeat(64)}` as Hex,transactionHash=`0x${'d'.repeat(64)}` as Hex;
 const log:ReviewerHistoryLog={address:before.identity.staking,blockNumber:block,blockHash,transactionHash,logIndex:0,
  topics:encodeEventTopics({abi:reviewerStakingAbi,eventName:'StakeWithdrawn',args:{reviewer}}) as Hex[],
  data:encodeAbiParameters([{type:'uint256'}],[90000000n])};
 const snapshot:ReviewerHistorySnapshot={...before,throughBlock:block,throughBlockHash:blockHash,logs:[...before.logs,log],blockHashes:{...before.blockHashes,[block]:blockHash}};
 return {scope:'SYNTHETIC_POST_WITHDRAWAL_ONLY',before,log,snapshot,reviewer,creator,unrelated:`0x${'f'.repeat(40)}` as Address,entries:projectReviewerHistory(snapshot.identity,snapshot.logs)};
}
