import {decodeEventLog, encodeAbiParameters, isAddress, isHex, keccak256, toBytes, type Address, type Hex} from 'viem';
import {coordinatorAbi} from './coordinatorAbi';
import {reviewerStakingAbi} from './reviewerAbi';

export interface ReviewerHistoryIdentity {
  chainId: number; registry: Address; coordinator: Address; staking: Address; token: Address;
  deploymentBlock: string; policyHash: Hex; rewardPerReview: string;
}
export interface ReviewerHistoryLog {
  address: Address; blockNumber: string; blockHash: Hex; transactionHash: Hex; logIndex: number;
  topics: Hex[]; data: Hex;
}
export interface ReviewerHistoryEntry {
  id: string; event: string; category: string; reviewer?: Address; beneficiary?: Address;
  reviewId?: Hex; proposalId?: Hex; projectId?: Hex; escrow?: Address; milestone?: string; attempt?: number;
  scope: 'review' | 'project' | 'wallet'; amount?: string; token: Address; decimals: 6;
  direction: 'in' | 'out' | 'lock' | 'unlock' | 'reserve' | 'unreserve' | 'credit' | 'none';
  chainId: number; contract: Address; blockNumber: string; blockHash: Hex; transactionHash: Hex; logIndex: number;
  outcome?: number; approved?: boolean; rewardReturned?: string; closeReason?: number;
}
export interface ReviewerHistorySnapshot {
  schemaVersion: 1; identity: ReviewerHistoryIdentity; throughBlock: string; throughBlockHash: Hex;
  finality: 'finalized'; logs: ReviewerHistoryLog[]; blockHashes: Record<string, Hex>;
}
const equal = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const hash = (v: unknown): v is Hex => typeof v === 'string' && isHex(v, {strict: true}) && v.length === 66;
const uint = (v: unknown): v is string => typeof v === 'string' && /^(0|[1-9]\d*)$/.test(v) && BigInt(v) <= (1n << 256n) - 1n;
export function historyNamespace(i: ReviewerHistoryIdentity): string {
  if (!Number.isSafeInteger(i.chainId) || i.chainId <= 0 || ![i.registry,i.coordinator,i.staking,i.token].every(a=>isAddress(a))
    || !hash(i.policyHash) || !uint(i.deploymentBlock) || !uint(i.rewardPerReview)) throw new Error('Invalid reviewer history identity');
  return JSON.stringify([i.chainId,i.registry.toLowerCase(),i.coordinator.toLowerCase(),i.staking.toLowerCase(),i.token.toLowerCase(),i.deploymentBlock,i.policyHash.toLowerCase(),i.rewardPerReview]);
}
export function historyDigest(bytes: string): Hex {return keccak256(toBytes(bytes));}
function canonicalLog(l: ReviewerHistoryLog): ReviewerHistoryLog {
  if (!l || !isAddress(l.address) || !uint(l.blockNumber) || !hash(l.blockHash) || !hash(l.transactionHash)
    || BigInt(l.blockNumber)>BigInt(Number.MAX_SAFE_INTEGER) || !Number.isSafeInteger(l.logIndex) || l.logIndex < 0 || !Array.isArray(l.topics) || !l.topics.every(hash)
    || typeof l.data !== 'string' || !isHex(l.data, {strict:true}) || l.data.length % 2 !== 0) throw new Error('Invalid reviewer event provenance');
  return {...l,address:l.address.toLowerCase() as Address,blockHash:l.blockHash.toLowerCase() as Hex,
    transactionHash:l.transactionHash.toLowerCase() as Hex,topics:l.topics.map(t=>t.toLowerCase() as Hex),data:l.data.toLowerCase() as Hex};
}
const compare = (a: ReviewerHistoryLog, b: ReviewerHistoryLog) => BigInt(a.blockNumber) < BigInt(b.blockNumber) ? -1 : BigInt(a.blockNumber) > BigInt(b.blockNumber) ? 1 : a.logIndex-b.logIndex;
/** One entry per emitted event; settlement reward is counted only here, never again on DecisionForwarded. */
export function projectReviewerHistory(identity: ReviewerHistoryIdentity, input: ReviewerHistoryLog[]): ReviewerHistoryEntry[] {
  historyNamespace(identity);
  const unique = new Map<string,ReviewerHistoryLog>();
  const positions = new Map<string,string>();
  for (const raw of input) {
    const l=canonicalLog(raw);
    if (!equal(l.address,identity.coordinator) && !equal(l.address,identity.staking)) throw new Error('Foreign reviewer event emitter');
    if (BigInt(l.blockNumber)<BigInt(identity.deploymentBlock)) throw new Error('Reviewer event precedes deployment');
    const id=`${identity.chainId}:${l.transactionHash}:${l.logIndex}`;
    const old=unique.get(id);
    if (old && JSON.stringify(old)!==JSON.stringify(l)) throw new Error('Conflicting reviewer event replay');
    const position=`${l.blockNumber}:${l.logIndex}`;
    if (positions.has(position) && positions.get(position)!==id) throw new Error('Conflicting reviewer event position');
    positions.set(position,id); unique.set(id,l);
  }
  const blockHashes=new Map<string,string>();
  for(const l of unique.values()){const old=blockHashes.get(l.blockNumber);if(old&&old!==l.blockHash)throw new Error('Conflicting event block hashes');blockHashes.set(l.blockNumber,l.blockHash);}
  const decoded=[...unique.values()].sort(compare).flatMap(log=>{
    const abi=equal(log.address,identity.coordinator)?coordinatorAbi:reviewerStakingAbi;
    // Unknown topics are safely ignored. A known topic with malformed data fails closed.
    const known=abi.filter(a=>a.type==='event').some(a=>keccak256(toBytes(`${a.name}(${a.inputs.map(i=>i.type).join(',')})`)).toLowerCase()===log.topics[0]);
    if (!known) return [];
    const event=decodeEventLog({abi,data:log.data,topics:log.topics as [Hex,...Hex[]],strict:true});
    return [{log,name:event.eventName,args:event.args as unknown as Record<string,any>}];
  });
  const projects=new Map<string,{escrow:Address;creator:Address}>();
  const reviews=new Map<string,{reviewer:Address;projectId:Hex;milestone:string;attempt:number;escrow:Address}>();
  const proposals=new Map<string,ReturnType<typeof reviews.get>>();
  for (const {name,args:a} of decoded) if(name==='ProjectRegistered') {
    if(!equal(a.policyHash,identity.policyHash))throw new Error('Enrolled project policy mismatch');
    const key=a.projectId.toLowerCase(),value={escrow:a.escrow as Address,creator:a.creator as Address};
    if(projects.has(key) && JSON.stringify(projects.get(key))!==JSON.stringify(value)) throw new Error('Conflicting project identity');
    projects.set(key,value);
  }
  for (const {name,args:a} of decoded) if(name==='ReviewProposed'||name==='ReviewAccepted') {
    const p=projects.get(a.projectId.toLowerCase()); if(!p) throw new Error('Missing project join; replay from deployment');
    const expected=keccak256(encodeAbiParameters([{type:'uint256'},{type:'address'},{type:'address'},{type:'bytes32'},{type:'address'},{type:'uint256'},{type:'uint8'}],
      [BigInt(identity.chainId),identity.coordinator,identity.registry,a.projectId,p.escrow,a.milestoneId,a.attempt]));
    if (!equal(expected,a.reviewId)) throw new Error('Review ID domain mismatch');
    const value={reviewer:(a.assignedReviewer??a.proposedReviewer) as Address,projectId:a.projectId as Hex,milestone:String(a.milestoneId),attempt:Number(a.attempt),escrow:p.escrow};
    if (value.attempt!==1 && value.attempt!==2) throw new Error('Invalid review attempt');
    // A reproposal may nominate a different wallet; each proposal keeps its own candidate.
    const priorProposal=proposals.get(a.proposalId.toLowerCase());
    if(priorProposal && JSON.stringify(priorProposal)!==JSON.stringify(value))throw new Error('Conflicting proposal identity');
    proposals.set(a.proposalId.toLowerCase(),value);
    if(name==='ReviewAccepted') {
      const prior=reviews.get(a.reviewId.toLowerCase());
      if(prior) throw new Error('Duplicate accepted review');
      reviews.set(a.reviewId.toLowerCase(),value);
    }
  }
  const transitions=new Set<string>();
  return decoded.map(({log,name,args:a})=>{
    if(['StakeLocked','StakeReleased','StakeSlashed','DecisionForwarded','ReviewSettled','ProposalClosed'].includes(name)){const key=`${name}:${name==='ProposalClosed'?a.proposalId:a.reviewId}`.toLowerCase();if(transitions.has(key))throw new Error('Duplicate review transition');transitions.add(key);}
    const proposal=a.proposalId ? proposals.get(a.proposalId.toLowerCase()):undefined;
    const review=a.reviewId ? reviews.get(a.reviewId.toLowerCase()):undefined;
    const context=name==='ReviewProposed'||name==='ProposalClosed'?proposal:review;
    const projectId=(context?.projectId??a.projectId) as Hex|undefined;
    const p=projectId?projects.get(projectId.toLowerCase()):undefined;
    const reviewer=(a.assignedReviewer??a.reviewer??a.proposedReviewer??context?.reviewer) as Address|undefined;
    if (a.reviewId && !context) throw new Error('Missing review/proposal join; replay from deployment');
    if(review && a.assignedReviewer && !equal(review.reviewer,a.assignedReviewer)) throw new Error('Reviewer assignment mismatch');
    if(review && a.projectId && !equal(review.projectId,a.projectId)) throw new Error('Review project mismatch');
    const e:ReviewerHistoryEntry={id:`${identity.chainId}:${log.transactionHash}:${log.logIndex}`,event:name,category:name,
      reviewer,beneficiary:a.beneficiary??a.creator,reviewId:a.reviewId,proposalId:a.proposalId,projectId,escrow:context?.escrow??p?.escrow,
      milestone:context?.milestone,attempt:context?.attempt,scope:a.reviewId?'review':projectId?'project':'wallet',
      token:identity.token,decimals:6,direction:'none',chainId:identity.chainId,contract:log.address,
      blockNumber:log.blockNumber,blockHash:log.blockHash,transactionHash:log.transactionHash,logIndex:log.logIndex};
    switch(name) {
      case 'ReviewerStaked':e.category='STAKE_DEPOSITED';e.amount=String(a.amount);e.direction='in';break;
      case 'StakeWithdrawn':e.category='STAKE_WITHDRAWN';e.amount=String(a.amount);e.direction='out';break;
      case 'WithdrawalRequested':e.category='WITHDRAWAL_REQUESTED';e.amount=String(a.amount);e.direction='reserve';break;
      case 'WithdrawalCancelled':e.category='WITHDRAWAL_CANCELLED';e.amount=String(a.amount);e.direction='unreserve';break;
      case 'StakeLocked':e.category='STAKE_LOCKED';e.amount=String(a.bond);e.direction='lock';break;
      case 'StakeReleased':e.category='STAKE_RELEASED';e.amount=String(a.releasedAmount);e.direction='unlock';break;
      case 'StakeSlashed':e.category='SLASHED';e.amount=String(a.slashAmount);e.direction='out';break;
      case 'SlashCreditClaimed':e.category='COMPENSATION_CLAIMED';e.beneficiary=a.beneficiary;e.amount=String(a.amount);e.direction='in';break;
      case 'ProjectRegistered':e.category='PROJECT_ENROLLED';e.beneficiary=a.creator;e.amount=String(a.budget);break;
      case 'RewardFunded':e.category='BUDGET_FUNDED';e.beneficiary=a.creator;e.amount=String(a.amount);e.direction='in';break;
      case 'ReviewProposed':e.category='REWARD_RESERVED';e.amount=identity.rewardPerReview;e.direction='reserve';break;
      case 'ProposalClosed':e.category='REWARD_UNRESERVED';e.amount=identity.rewardPerReview;e.direction='unreserve';e.closeReason=Number(a.reason);if(![0,1,2].includes(e.closeReason))throw new Error('Invalid proposal close reason');break;
      case 'ReviewAccepted':e.category='REVIEW_ACCEPTED';break;
      case 'DecisionForwarded':e.category='REVIEW_DECIDED';e.approved=a.approved;break;
      case 'ReviewSettled':
        e.outcome=Number(a.outcome);if(![2,3,4].includes(e.outcome))throw new Error('Invalid settlement outcome');
        e.category=e.outcome===4?'REVIEW_TIMED_OUT':'REWARD_EARNED';e.amount=String(a.rewardCredited);e.direction=e.outcome===4?'unreserve':'credit';
        if(e.outcome===4 && BigInt(e.amount)!==0n || e.outcome!==4 && e.amount!==identity.rewardPerReview)throw new Error('Invalid settlement reward');
        if(e.outcome===4)e.rewardReturned=identity.rewardPerReview;
        // Slash and release amounts are represented by Staking events, never counted twice.
        break;
      case 'RewardPaid':e.category='REWARD_CLAIMED';e.amount=String(a.amount);e.direction='in';break;
      case 'ProjectBudgetClosed':e.category='BUDGET_CLOSED';e.amount=String(a.refundableAmount);break;
      case 'RewardRefunded':e.category='BUDGET_REFUNDED';e.beneficiary=a.creator;e.amount=String(a.amount);e.direction='out';break;
    }
    if(e.amount!==undefined && !uint(e.amount))throw new Error('Invalid financial amount');
    return e;
  });
}
export function reviewerHistoryFor(entries: ReviewerHistoryEntry[], account: Address): ReviewerHistoryEntry[] {
  return entries.filter(e=>e.reviewer ? equal(e.reviewer,account) : !!e.beneficiary && equal(e.beneficiary,account));
}
export function reviewerHistoryTotals(entries: ReviewerHistoryEntry[], account: Address) {
  const own=reviewerHistoryFor(entries,account);
  const sum=(category:string)=>own.filter(e=>e.category===category && e.reviewer && equal(e.reviewer,account)).reduce((n,e)=>n+BigInt(e.amount??'0'),0n);
  return {deposited:sum('STAKE_DEPOSITED'),withdrawn:sum('STAKE_WITHDRAWN'),earned:sum('REWARD_EARNED'),claimed:sum('REWARD_CLAIMED'),slashed:sum('SLASHED'),
    completed:own.filter(e=>e.category==='REWARD_EARNED'&&e.reviewer&&equal(e.reviewer,account)).length};
}
export function validateReviewerHistorySnapshot(value: unknown, expected: ReviewerHistoryIdentity): ReviewerHistorySnapshot {
  const s=value as ReviewerHistorySnapshot;
  if(!s || s.schemaVersion!==1 || historyNamespace(s.identity)!==historyNamespace(expected) || s.finality!=='finalized'
    || !uint(s.throughBlock) || BigInt(s.throughBlock)<BigInt(expected.deploymentBlock) || !hash(s.throughBlockHash)
    || !Array.isArray(s.logs) || s.logs.length>20000 || !s.blockHashes || s.blockHashes[s.throughBlock]!==s.throughBlockHash) throw new Error('Reviewer snapshot identity/cutoff invalid');
  for(const l of s.logs) if(BigInt(canonicalLog(l).blockNumber)>BigInt(s.throughBlock) || s.blockHashes[l.blockNumber]?.toLowerCase()!==l.blockHash.toLowerCase())throw new Error('Reviewer snapshot fork/cutoff mismatch');
  projectReviewerHistory(expected,s.logs);return s;
}
