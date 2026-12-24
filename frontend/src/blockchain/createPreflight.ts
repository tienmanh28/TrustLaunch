import type {Address, PublicClient} from 'viem';
import type {ReviewerConfig} from './config';
import {coordinatorAbi} from './coordinatorAbi';
import {ReviewerGateway} from './reviewerGateway';
import {REVIEW_REWARD} from './reviewPolicy';

/** Before a project may name the Coordinator as its reviewer: the live contract really has the terms the site promises. */
export async function verifyCoordinatorTerms(client: PublicClient, config: ReviewerConfig, account: Address) {
  const verified = await new ReviewerGateway(config).read(account);
  const periods = await Promise.all(['REVIEW_PERIOD', 'RETRY_PERIOD', 'REWARD_PER_REVIEW'].map(functionName =>
    client.readContract({address: config.coordinatorAddress, abi: coordinatorAbi, functionName, blockNumber: verified.blockNumber} as never)));
  if (periods[2] !== REVIEW_REWARD) throw new Error('Mức thưởng reviewer không đúng mức 10 mUSDC quy định.');
  if (periods.slice(0, 2).some(value => value !== 172800n)) throw new Error('Thời gian đánh giá và nộp lại của Coordinator không đúng 48 giờ.');
}
