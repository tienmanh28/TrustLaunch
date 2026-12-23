import {BaseError, ContractFunctionRevertedError, ContractFunctionZeroDataError, zeroHash, type Address} from 'viem';
import {coordinatorAbi} from './coordinatorAbi';
import {ReviewerGateway} from './reviewerGateway';
import {readProjectReview} from './reviewGateway';
import {reviewerConfigFor} from './releases';
import {activationOverdue} from './actionAvailability';
import type {OnchainSnapshot} from './types';
import type {CoordinatorProject} from './reviewModel';
import {sameAddress} from './reviewModel';
import type {SepoliaGateway} from './gateway';

export function phase3ActivationReasons(s: OnchainSnapshot, p: CoordinatorProject, coordinator: Address) {
  if (!sameAddress(s.reviewer, coordinator)) return [];
  const reasons: string[] = [];
  if (!p.exists) reasons.push('Hệ thống reviewer chưa được đăng ký.');
  if (p.closed || p.available !== 20_000_000n * BigInt(s.milestones.length) || p.reserved !== 0n || p.openProposal !== zeroHash || p.openReview !== zeroHash)
    reasons.push('Ngân sách reviewer chưa sẵn sàng cho kích hoạt.');
  if (!sameAddress(p.creator, s.creator) || s.reviewPeriod !== 172800n || s.retryPeriod !== 172800n)
    reasons.push('Cấu hình reviewer / kỳ review và retry không hợp lệ.');
  return reasons;
}
export async function guardActivation(gateway: SepoliaGateway, account: Address) {
  const s = await gateway.read(account);
  if (!sameAddress(s.creator, account)) throw new Error('Chỉ Creator có thể kích hoạt trong giao diện.');
  if (s.projectState !== 0 || s.totalContributed !== s.fundingGoal) throw new Error('Dự án chưa ở Funding hoặc chưa đủ vốn.');
  if (activationOverdue(s)) throw new Error('Đã quá hạn kích hoạt. Dự án không kích hoạt được nữa; hãy mở hoàn tiền.');
  const config = reviewerConfigFor(gateway.config);
  if (config && sameAddress(s.reviewer, config.coordinatorAddress)) {
    if (config.chainId !== gateway.config.chainId || !sameAddress(config.mockUSDCAddress, s.fundingToken)) throw new Error('Cấu hình Phase 3 không khớp escrow.');
    const client = gateway.publicClient, blockNumber = s.blockNumber;
    const id = await client.readContract({address: config.registryAddress, abi: [{type: 'function', name: 'projectIdByEscrow', stateMutability: 'view', inputs: [{type: 'address'}], outputs: [{type: 'bytes32'}]}], functionName: 'projectIdByEscrow', args: [gateway.config.escrowAddress], blockNumber});
    const verified = await readProjectReview(new ReviewerGateway(config), id, account, blockNumber);
    const p = verified.project;
    const reasons = phase3ActivationReasons(s, p, config.coordinatorAddress);
    if (!sameAddress(p.escrow, gateway.config.escrowAddress)) reasons.push('Escrow đăng ký không khớp.');
    if (reasons.length) throw new Error(reasons.join(' '));
  } else {
    // Missing local configuration must not bypass enrollment for an escrow
    // whose reviewer exposes the Coordinator binding API. EOA Phase 2 remains valid.
    const code = await gateway.publicClient.getCode({address: s.reviewer, blockNumber: s.blockNumber});
    if (code && code !== '0x') {
      let coordinator = false;
      try {await gateway.publicClient.readContract({address: s.reviewer, abi: coordinatorAbi, functionName: 'registry', blockNumber: s.blockNumber}); coordinator = true;} catch (cause) {
        const legacy = cause instanceof BaseError && cause.walk(error => error instanceof ContractFunctionRevertedError || error instanceof ContractFunctionZeroDataError);
        if (!(legacy instanceof ContractFunctionRevertedError || legacy instanceof ContractFunctionZeroDataError)) throw new Error('Chưa xác minh được reviewer; đọc lại chain trước khi kích hoạt.');
      }
      if (coordinator) throw new Error('Cần cấu hình và xác minh Coordinator trước khi kích hoạt Phase 3.');
    }
  }
  const block = await gateway.publicClient.getBlock({blockNumber: s.blockNumber});
  return {blockNumber: s.blockNumber, blockHash: block.hash};
}
