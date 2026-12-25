import {historyDigest,historyNamespace,projectReviewerHistory,validateReviewerHistorySnapshot,type ReviewerHistorySnapshot,type ReviewerHistoryEntry} from './reviewerHistory';
import pin from './reviewerHistoryPin.json';
import {coordinatorAbi} from './coordinatorAbi';
import type {ReviewerGateway} from './reviewerGateway';
import {messages} from '../i18n';

const t = () => messages('core').reviewerHistoryGateway;
export interface ReviewerHistoryRead {snapshot:ReviewerHistorySnapshot;entries:ReviewerHistoryEntry[]}
export async function readReviewerHistory(gateway:ReviewerGateway,signal:AbortSignal):Promise<ReviewerHistoryRead> {
  const c=gateway.config,i=pin.identity;
  if(c.chainId!==i.chainId||c.registryAddress.toLowerCase()!==i.registry.toLowerCase()||c.coordinatorAddress.toLowerCase()!==i.coordinator.toLowerCase()
    ||c.stakingAddress.toLowerCase()!==i.staking.toLowerCase()||c.mockUSDCAddress.toLowerCase()!==i.token.toLowerCase()
    ||String(c.coordinatorDeploymentBlock)!==i.deploymentBlock)throw new Error(t().noneVerified);
  historyNamespace(i as ReviewerHistorySnapshot['identity']);
  const response=await fetch(pin.path,{signal,cache:'no-cache'});
  if(!response.ok)throw new Error(t().notLoaded);
  const reader=response.body?.getReader();if(!reader)throw new Error(t().empty);
  const chunks:Uint8Array[]=[];let size=0;
  try {while(true){const result=await reader.read();if(result.done)break;size+=result.value.byteLength;if(size>8_000_000)throw new Error(t().tooLarge);chunks.push(result.value);}}catch(error){await reader.cancel();throw error;}finally{reader.releaseLock();}
  const data=new Uint8Array(size);let offset=0;for(const chunk of chunks){data.set(chunk,offset);offset+=chunk.length;}
  const bytes=new TextDecoder('utf-8',{fatal:true}).decode(data);
  if(historyDigest(bytes)!==pin.digest)throw new Error(t().hashMismatch);
  const snapshot=validateReviewerHistorySnapshot(JSON.parse(bytes),i as ReviewerHistorySnapshot['identity']);
  const [chain,block,policy]=await Promise.all([gateway.publicClient.getChainId(),gateway.publicClient.getBlock({blockNumber:BigInt(snapshot.throughBlock)}),
    // The policy is immutable. Historical eth_call state may be pruned even when block/log data is available.
    gateway.publicClient.readContract({address:c.coordinatorAddress,abi:coordinatorAbi,functionName:'policyHash'})]);
  signal.throwIfAborted();
  if(chain!==i.chainId||block.hash?.toLowerCase()!==snapshot.throughBlockHash.toLowerCase()||policy.toLowerCase()!==i.policyHash.toLowerCase())throw new Error(t().chainMismatch);
  return {snapshot,entries:projectReviewerHistory(snapshot.identity,snapshot.logs)};
}
