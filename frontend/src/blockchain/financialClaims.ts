import {reviewerActionOutcome} from './actionOutcome';
import {createWalletClient, custom, zeroHash, type Address, type Hash} from 'viem';
import {coordinatorAbi} from './coordinatorAbi';
import {reviewerStakingAbi} from './reviewerAbi';
import {chainForId} from './config';
import {readProjectReviewForPreflight} from './reviewGateway';
import {sameAddress, type ProjectReviewSnapshot} from './reviewModel';
import {ReviewerPreflightError, type ReviewerAction} from './reviewerModel';
import type {ReviewerGateway} from './reviewerGateway';
import {inspectProvider, sessionWalletTransport, selectWalletProvider, type SelectedWalletProvider} from './walletProvider';
import {simulateBeforeSubmission, runTransaction, WrongNetworkError} from './transactions';
import type {TransactionUpdate} from './types';
import {messages} from '../i18n';

const t = () => messages('core').financialClaims;

export type FinancialAction = {kind: 'claimRewards' | 'claimSlashCredit'; amount: bigint}
  | {kind: 'closeProjectBudget' | 'claimProjectRefund'; projectId: Hash; amount: bigint};
export const financialLabels = {
  get claimRewards() {return t().claimRewards;}, get claimSlashCredit() {return t().claimSlashCredit;},
  get claimProjectRefund() {return t().claimProjectRefund;}, get closeProjectBudget() {return t().closeProjectBudget;},
};
export function isFinancialAction(action: ReviewerAction): action is FinancialAction {
  return action.kind in financialLabels;
}
export function budgetCloseReasons(s: ProjectReviewSnapshot): string[] {
  const p = s.project, reasons: string[] = [];
  if (!s.supported || !p.exists) reasons.push(t().budgetUnverified);
  if (p.closed) reasons.push(t().budgetClosed);
  if (![2, 3].includes(s.projectState)) reasons.push(t().projectRunning);
  if (p.openProposal !== zeroHash || p.openReview !== zeroHash || p.reserved !== 0n)
    reasons.push(t().budgetInUse);
  return reasons;
}
export function budgetRefundReasons(s: ProjectReviewSnapshot, account?: Address): string[] {
  const reasons = budgetCloseReasons({...s, project: {...s.project, closed: false}});
  if (!s.project.closed) reasons.push(t().budgetNotClosed);
  if (!sameAddress(account, s.creator)) reasons.push(t().onlyCreator);
  if (s.project.refundable <= 0n) reasons.push(t().noBudgetRefund);
  return reasons;
}
export async function executeFinancialClaim(gateway: ReviewerGateway, selected: SelectedWalletProvider, account: Address,
  action: FinancialAction, onUpdate: (update: TransactionUpdate) => void, sessionValid: () => boolean = () => true) {
  const verify = async () => {
    if (!sessionValid()) throw new ReviewerPreflightError(t().sessionChanged);
    const current = await selectWalletProvider(gateway.config.chainId, selected);
    if (current.provider !== selected.provider) throw new ReviewerPreflightError(t().walletSwitched);
    const diagnostic = await inspectProvider(selected, gateway.config.chainId);
    if (diagnostic.detectedChainId !== gateway.config.chainId) throw new WrongNetworkError(gateway.config.chainId, diagnostic.detectedChainId ?? 0);
    if (!sameAddress(diagnostic.account, account) || !sessionValid()) throw new ReviewerPreflightError(t().accountChanged);
  };
  await verify();
  let amount: bigint | undefined, blockNumber: bigint;
  if ('projectId' in action) {
    const fresh = await readProjectReviewForPreflight(gateway, action.projectId, account);
    const reasons = action.kind === 'closeProjectBudget' ? budgetCloseReasons(fresh) : budgetRefundReasons(fresh, account);
    if (reasons.length) throw new ReviewerPreflightError(reasons.join(' '));
    amount = action.kind === 'closeProjectBudget' ? fresh.project.available : fresh.project.refundable;
    blockNumber = fresh.blockNumber;
  } else {
    const fresh = await gateway.read(account);
    amount = action.kind === 'claimRewards' ? fresh.rewardAvailable : fresh.compensationAvailable;
    blockNumber = fresh.blockNumber;
  }
  if (amount === undefined || action.kind !== 'closeProjectBudget' && amount <= 0n)
    throw new ReviewerPreflightError(action.kind === 'claimRewards' ? t().noRewards : action.kind === 'claimSlashCredit' ? t().noCompensation : t().noRefund);
  if (amount !== action.amount) throw new ReviewerPreflightError(t().amountChanged);
  await verify();
  const wallet = createWalletClient({chain: chainForId(gateway.config.chainId), transport: sessionWalletTransport(selected.provider, sessionValid)});
  return runTransaction({expectedChainId: gateway.config.chainId, getChainId: () => wallet.getChainId(), onUpdate,
    outcome: reviewerActionOutcome(gateway.config, account, action),
    prepareSignature: async () => {
      const simulation = await simulateBeforeSubmission(() => gateway.publicClient.simulateContract({account,
        address: action.kind === 'claimSlashCredit' ? gateway.config.stakingAddress : gateway.config.coordinatorAddress,
        abi: action.kind === 'claimSlashCredit' ? reviewerStakingAbi : coordinatorAbi,
        functionName: action.kind, args: 'projectId' in action ? [action.projectId] : [], blockNumber} as never));
      await verify();
      return () => wallet.writeContract(simulation.request as never);
    }, waitForReceipt: async hash => {
      const receipt = await gateway.publicClient.waitForTransactionReceipt({hash});
      if (typeof receipt.blockNumber !== 'bigint' || receipt.blockNumber < 0n
        || typeof receipt.blockHash !== 'string' || !/^0x[0-9a-fA-F]{64}$/.test(receipt.blockHash)) throw new Error(t().receiptNoBlock);
      const canonical = await gateway.publicClient.getBlock({blockNumber: receipt.blockNumber});
      if (!canonical.hash || canonical.hash.toLowerCase() !== receipt.blockHash.toLowerCase()) throw new Error(t().receiptNotCanonical);
      return receipt;
    }});
}
