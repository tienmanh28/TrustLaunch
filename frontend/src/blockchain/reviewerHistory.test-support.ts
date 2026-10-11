import {encodeAbiParameters,encodeEventTopics,keccak256,type Address,type Hex} from 'viem';
import {coordinatorAbi} from './coordinatorAbi';
import {reviewerStakingAbi} from './reviewerAbi';
import type {ReviewerHistoryIdentity,ReviewerHistoryLog} from './reviewerHistory';
export const address=(n:number)=>`0x${n.toString(16).padStart(40,'0')}` as Address;
export const digest=(n:number)=>`0x${n.toString(16).padStart(64,'0')}` as Hex;
export const historyIdentity:ReviewerHistoryIdentity={chainId:31337,registry:address(1),coordinator:address(2),staking:address(3),token:address(4),deploymentBlock:'1',policyHash:digest(4),rewardPerReview:'10000000'};
export const reviewer=address(5),creator=address(6),escrow=address(7),project=digest(7);
export function reviewIdFor(projectId=project,milestone=0n,attempt=1,escrowAddress=escrow){return keccak256(encodeAbiParameters([{type:'uint256'},{type:'address'},{type:'address'},{type:'bytes32'},{type:'address'},{type:'uint256'},{type:'uint8'}],[31337n,historyIdentity.coordinator,historyIdentity.registry,projectId,escrowAddress,milestone,attempt]));}
export function historyLog(name:string,args:Record<string,unknown>,block=1,index=0,tx=block):ReviewerHistoryLog {
 const abi=[...coordinatorAbi,...reviewerStakingAbi];const event=abi.find(a=>a.type==='event'&&a.name===name) as any;
 if(!event)throw new Error('Unknown fixture event');
 const emitter=coordinatorAbi.some(a=>a.type==='event'&&a.name===name)?historyIdentity.coordinator:historyIdentity.staking;
 return {address:emitter,blockNumber:String(block),blockHash:digest(block),transactionHash:digest(100+tx),logIndex:index,
 topics:encodeEventTopics({abi:[event],eventName:name,args} as never) as Hex[],
 data:encodeAbiParameters(event.inputs.filter((i:any)=>!i.indexed),event.inputs.filter((i:any)=>!i.indexed).map((i:any)=>args[i.name]))};
}
export function historyFlow(projectId=project,escrowAddress=escrow,milestone=0n,start=1,who=reviewer,outcome=2,attempt=1):ReviewerHistoryLog[]{
 const reviewId=reviewIdFor(projectId,milestone,attempt,escrowAddress),proposalId=digest(1000+start);
 return [
 historyLog('ProjectRegistered',{projectId,escrow:escrowAddress,creator,budget:20_000_000n,policyHash:historyIdentity.policyHash},start,0),
 historyLog('ReviewerStaked',{reviewer:who,amount:100_000_000n},start,1),
 historyLog('ReviewProposed',{proposalId,reviewId,proposedReviewer:who,projectId,milestoneId:milestone,attempt,nonce:1n,acceptBy:100n,reviewDeadline:200n,evidenceHash:digest(8),criteriaHash:digest(9)},start+1,0),
 historyLog('StakeLocked',{reviewId,assignedReviewer:who,beneficiary:creator,bond:100_000_000n},start+2,0),
 historyLog('ReviewAccepted',{reviewId,proposalId,assignedReviewer:who,projectId,milestoneId:milestone,attempt,deadline:200n},start+2,1),
 ...(outcome===4?[historyLog('StakeSlashed',{reviewId,assignedReviewer:who,beneficiary:creator,slashAmount:10_000_000n},start+3,0)]:[historyLog('DecisionForwarded',{reviewId,assignedReviewer:who,escrow:escrowAddress,approved:outcome===2,rationaleHash:digest(10)},start+3,0)]),
 historyLog('StakeReleased',{reviewId,assignedReviewer:who,releasedAmount:outcome===4?90_000_000n:100_000_000n},start+3,1),
 historyLog('ReviewSettled',{reviewId,assignedReviewer:who,projectId,outcome,rewardCredited:outcome===4?0n:10_000_000n,slashAmount:outcome===4?10_000_000n:0n,bondReleased:outcome===4?90_000_000n:100_000_000n},start+3,2),
 ];
}
