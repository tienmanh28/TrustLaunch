import type {CredentialIneligibleReason} from '../../blockchain/credential';
import {PROJECT_LABELS} from '../escrow/projectLabels';

/** MilestoneEscrow.ProjectState labels (Funding, Active, Refundable, Completed), worded like the project cards. */

/** Why issue() would revert for this project at the read block; text only, never used for eligibility decisions. */
export function credentialIneligibleText(reason: CredentialIneligibleReason, projectState: number): string {
  if (reason === 'reviewer-not-coordinator') return 'Reviewer của escrow không phải ReviewCoordinator (hệ thống reviewer có đặt cọc), nên dự án không đủ điều kiện.';
  if (projectState === 2) return 'Dự án đã kết thúc ở trạng thái hoàn tiền. Trạng thái này không thể chuyển sang hoàn tất, nên dự án không bao giờ đủ điều kiện.';
  return `Dự án chưa hoàn tất (trạng thái hiện tại: ${PROJECT_LABELS[projectState] ?? `#${projectState}`}). Credential chỉ cấp khi milestone cuối được hoàn tất.`;
}

/** §8 of the CredentialNFT spec: the badge proves an on-chain lifecycle, not project quality. */
export const CREDENTIAL_SCOPE_NOTE = 'Credential xác nhận dự án đã đi hết vòng đời on-chain qua ReviewCoordinator; nó không chứng minh chất lượng dự án. Hãy xem mục tiêu gọi vốn và số milestone để tự đánh giá quy mô.';
