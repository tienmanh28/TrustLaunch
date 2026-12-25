import type {ReactNode} from 'react';

export default {
  loading: 'Đang đọc credential hoàn tất…',
  readFailed: 'Không đọc được trạng thái credential từ chain; chưa có kết luận. Bấm “Cập nhật dự án của tôi” để thử lại.',
  unverified: 'Không xác minh được bytecode hoặc issuer binding; chưa có kết luận về credential.',
  title: 'Credential hoàn tất dự án',
  issued: '✓ Credential đã cấp · Dự án đã hoàn tất',
  summary: (musdc: ReactNode, milestoneCount: ReactNode, issuedAtBlock: ReactNode) => <>Mục tiêu vốn {musdc} · {milestoneCount} milestone · cấp tại block {issuedAtBlock}</>,
  scope: (CREDENTIAL_SCOPE_NOTE: ReactNode) => <>{CREDENTIAL_SCOPE_NOTE} Không chuyển nhượng được, không thu hồi.</>,
  eligible: 'Đủ điều kiện, chưa mint credential',
  readOnly: 'Mạng thử nghiệm, chỉ đọc. Mint chưa được mở trên website.',
  mintNote: 'Mint là một giao dịch; ai bấm cũng được nhưng credential luôn về ví Creator.',
  openToMint: 'Mở dự án để mint',
  ineligible: 'Chưa đủ điều kiện nhận credential.',
};
