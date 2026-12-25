import type {ReactNode} from 'react';

export default {
  milestone: (order: ReactNode) => <>CỘT MỐC {order}</>,
  due: (deadline: ReactNode) => <>Hạn: {deadline}</>,
  proof: 'Bằng chứng nghiệm thu (Proof of Delivery):',
  submitted: (submittedAt: ReactNode) => <>Nộp ngày: {submittedAt}</>,
  votingOpen: 'Đang mở biểu quyết cộng đồng',
  votingResult: 'Kết quả biểu quyết cuối cùng',
  votingEnds: (endsAt: ReactNode) => <>Hạn kết thúc: {endsAt}</>,
  votesFor: (votesFor: ReactNode) => <>Đồng ý (Approve): {votesFor}</>,
  votesAgainst: (votesAgainst: ReactNode) => <>Từ chối (Reject): {votesAgainst}</>,
  totalVotes: (totalVoters: ReactNode) => <>Tổng số phiếu: {totalVoters} ví tham gia</>,
  quorum: (quorumPercentage: ReactNode) => <>Quorum đạt: {quorumPercentage}%</>,
  youVoted: (part: ReactNode) => <>Bạn đã bỏ phiếu ({part})</>,
  approve: 'Đồng ý',
  reject: 'Từ chối',
  canVote: 'Bạn có quyền biểu quyết dựa trên số Mock USDC đã góp.',
  changeVote: 'Đổi phiếu bầu',
  voteNow: 'Biểu quyết ngay',
  paidOut: (amountUSDC: ReactNode, releasedAt: ReactNode) => <>Đã giải ngân {amountUSDC} Mock USDC thành công vào ngày {releasedAt}</>,
  demoOnly: 'Dữ liệu demo · không có giao dịch explorer',
};
