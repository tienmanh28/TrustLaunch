import {clientError} from './clientError';
import type {Address, PublicClient} from 'viem';
import type {ReviewerConfig} from './config';
import {coordinatorAbi} from './coordinatorAbi';
import {ReviewerGateway} from './reviewerGateway';
import {REVIEW_REWARD} from './reviewPolicy';
import {messages} from '../i18n';

const t = () => messages('full').createPreflight;

/** Before a project may name the Coordinator as its reviewer: the live contract really has the terms the site promises. */
export async function verifyCoordinatorTerms(client: PublicClient, config: ReviewerConfig, account: Address) {
  const verified = await new ReviewerGateway(config).read(account);
  const periods = await Promise.all(['REVIEW_PERIOD', 'RETRY_PERIOD', 'REWARD_PER_REVIEW'].map(functionName =>
    client.readContract({address: config.coordinatorAddress, abi: coordinatorAbi, functionName, blockNumber: verified.blockNumber} as never)));
  if (periods[2] !== REVIEW_REWARD) throw clientError('check_failed', t().badReward);
  if (periods.slice(0, 2).some(value => value !== 172800n)) throw clientError('coordinator_terms', t().badPeriods);
}
