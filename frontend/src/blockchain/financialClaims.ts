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

export type FinancialAction = {kind: 'claimRewards' | 'claimSlashCredit'; amount: bigint}
  | {kind: 'closeProjectBudget' | 'claimProjectRefund'; projectId: Hash; amount: bigint};
export const financialLabels = {
  claimRewards: 'Nhận phần thưởng reviewer', claimSlashCredit: 'Nhận bồi thường quá hạn',
  claimProjectRefund: 'Nhận lại ngân sách reviewer', closeProjectBudget: 'Chốt ngân sách reviewer',
};
export function isFinancialAction(action: ReviewerAction): action is FinancialAction {
  return action.kind in financialLabels;
}
export function budgetCloseReasons(s: ProjectReviewSnapshot): string[] {
  const p = s.project, reasons: string[] = [];
  if (!s.supported || !p.exists) reasons.push('Chưa xác minh được ngân sách reviewer.');
  if (p.closed) reasons.push('Ngân sách reviewer đã được chốt.');
  if (![2, 3].includes(s.projectState)) reasons.push('Dự án chưa kết thúc; ngân sách còn dành cho các lần đánh giá.');
  if (p.openProposal !== zeroHash || p.openReview !== zeroHash || p.reserved !== 0n)
    reasons.push('Còn lời mời, đánh giá hoặc ngân sách đang giữ; cần xử lý xong trước.');
  return reasons;
}
export function budgetRefundReasons(s: ProjectReviewSnapshot, account?: Address): string[] {
  const reasons = budgetCloseReasons({...s, project: {...s.project, closed: false}});
  if (!s.project.closed) reasons.push('Chưa chốt ngân sách reviewer.');
  if (!sameAddress(account, s.creator)) reasons.push('Chỉ ví Creator của dự án được nhận ngân sách chưa dùng.');
  if (s.project.refundable <= 0n) reasons.push('Chưa có ngân sách reviewer hoàn lại để nhận.');
  return reasons;
}
export async function executeFinancialClaim(gateway: ReviewerGateway, selected: SelectedWalletProvider, account: Address,
  action: FinancialAction, onUpdate: (update: TransactionUpdate) => void, sessionValid: () => boolean = () => true) {
  const verify = async () => {
    if (!sessionValid()) throw new ReviewerPreflightError('Ví đã đổi phiên. Chuẩn bị lại thao tác nhận tiền trước khi ký.');
    const current = await selectWalletProvider(gateway.config.chainId, selected);
    if (current.provider !== selected.provider) throw new ReviewerPreflightError('Trình duyệt đã đổi sang ví khác. Đọc lại từ chain.');
    const diagnostic = await inspectProvider(selected, gateway.config.chainId);
    if (diagnostic.detectedChainId !== gateway.config.chainId) throw new WrongNetworkError(gateway.config.chainId, diagnostic.detectedChainId ?? 0);
    if (!sameAddress(diagnostic.account, account) || !sessionValid()) throw new ReviewerPreflightError('Ví đã đổi tài khoản hoặc phiên. Chuẩn bị lại thao tác nhận tiền.');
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
    throw new ReviewerPreflightError(action.kind === 'claimRewards' ? 'Chưa có phần thưởng reviewer để nhận.' : action.kind === 'claimSlashCredit' ? 'Chưa có khoản bồi thường quá hạn để nhận.' : 'Chưa có ngân sách hoàn lại để nhận.');
  if (amount !== action.amount) throw new ReviewerPreflightError('Số tiền có thể nhận đã thay đổi. Đọc lại từ chain và xác nhận số mới.');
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
        || typeof receipt.blockHash !== 'string' || !/^0x[0-9a-fA-F]{64}$/.test(receipt.blockHash)) throw new Error('Receipt chưa có block xác minh được.');
      const canonical = await gateway.publicClient.getBlock({blockNumber: receipt.blockNumber});
      if (!canonical.hash || canonical.hash.toLowerCase() !== receipt.blockHash.toLowerCase()) throw new Error('Receipt chưa nằm trên chain canonical.');
      return receipt;
    }});
}
