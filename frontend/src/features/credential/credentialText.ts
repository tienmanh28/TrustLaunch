import type {CredentialIneligibleReason} from '../../blockchain/credential';

/** MilestoneEscrow.ProjectState labels (Funding, Active, Refundable, Completed). */
const STATE_LABELS = ['Funding · đang huy động', 'Active · đang thực hiện milestone', 'Refundable · đã mở hoàn tiền', 'Completed'];

/** Why issue() would revert for this project at the read block; text only, never used for eligibility decisions. */
export function credentialIneligibleText(reason: CredentialIneligibleReason, projectState: number): string {
  if (reason === 'reviewer-not-coordinator') return 'Reviewer của escrow không phải ReviewCoordinator Phase 3 (reviewer có đặt cọc), nên dự án không đủ điều kiện.';
  if (projectState === 2) return 'Dự án đã kết thúc ở trạng thái Refundable. Trạng thái này không thể chuyển sang Completed, nên dự án không bao giờ đủ điều kiện.';
  return `Dự án chưa Completed (trạng thái hiện tại: ${STATE_LABELS[projectState] ?? `#${projectState}`}). Credential chỉ cấp khi milestone cuối được hoàn tất.`;
}

/** §8 of the CredentialNFT spec: the badge proves an on-chain lifecycle, not project quality. */
export const CREDENTIAL_SCOPE_NOTE = 'Credential xác nhận dự án đã đi hết vòng đời on-chain qua ReviewCoordinator; nó không chứng minh chất lượng dự án. Hãy xem funding goal và số milestone để tự đánh giá quy mô.';
