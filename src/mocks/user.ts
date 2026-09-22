import { UserVoteRecord, UserRefundRecord, UserTransactionRecord } from '../types';

export interface UserStats {
  totalContributedUSDC: number;
  inEscrowUSDC: number;
  refundableUSDC: number;
  claimableTokens: number;
  openVotesCount: number;
}

export const MOCK_USER_STATS: UserStats = {
  totalContributedUSDC: 2200,
  inEscrowUSDC: 1240,
  refundableUSDC: 240,
  claimableTokens: 0,
  openVotesCount: 2
};

export const MOCK_USER_VOTES: UserVoteRecord[] = [
  {
    projectId: 'opentrace',
    projectTitle: 'OpenTrace',
    milestoneId: 'ms-2',
    milestoneTitle: 'Cột mốc 2: Giao diện Web3 Client & SDK Truy xuất Nguồn gốc Thực địa',
    choice: 'APPROVE',
    votingWeightUSDC: 500,
    timestamp: '2026-09-20 11:30',
    txHash: '0x3281903840192840192840192840192840192840192840192840192840192840',
    status: 'ACTIVE'
  },
  {
    projectId: 'aurora-gas-profiler',
    projectTitle: 'Aurora Layer 2 Gas Profiler',
    milestoneId: 'aurora-ms-1',
    milestoneTitle: 'Cột mốc 1: CLI Gas Estimator hỗ trợ Foundry và Hardhat',
    choice: 'APPROVE',
    votingWeightUSDC: 300,
    timestamp: '2026-08-30 15:45',
    txHash: '0x7182309182309182309182309182309182309182309182309182309182309182',
    status: 'PASSED'
  }
];

export const MOCK_USER_REFUNDS: UserRefundRecord[] = [
  {
    projectId: 'peer-tutor-guild',
    projectTitle: 'Decentralized Peer Tutor Guild',
    contractAddress: '0x6019284019284019284019284019284019284019',
    eligibleRefundUSDC: 240,
    reason: 'Dự án đã chấm dứt do trở ngại pháp lý giáo dục. Cột mốc 2 (60% quỹ escrow còn lại) được bảo toàn trong smart contract.',
    status: 'AVAILABLE'
  }
];

export const MOCK_USER_TRANSACTIONS: UserTransactionRecord[] = [
  {
    id: 'tx-1',
    projectId: 'opentrace',
    projectTitle: 'OpenTrace',
    action: 'Góp vốn',
    amountUSDC: 500,
    timestamp: '15/08/2026 16:42:10',
    txHash: '0x9910ab38472910faecb937402947192840192849102830192840192849102830',
    status: 'Thành công'
  },
  {
    id: 'tx-2',
    projectId: 'desci-water-grid',
    projectTitle: 'DeSci Water Sensor Network',
    action: 'Góp vốn',
    amountUSDC: 1000,
    timestamp: '25/07/2026 09:12:04',
    txHash: '0x4918230918230918230918230918230918230918230918230918230918230918',
    status: 'Thành công'
  },
  {
    id: 'tx-3',
    projectId: 'opentrace',
    projectTitle: 'OpenTrace',
    action: 'Biểu quyết',
    timestamp: '20/09/2026 11:30:22',
    txHash: '0x3281903840192840192840192840192840192840192840192840192840192840',
    status: 'Thành công'
  },
  {
    id: 'tx-4',
    projectId: 'peer-tutor-guild',
    projectTitle: 'Decentralized Peer Tutor Guild',
    action: 'Góp vốn',
    amountUSDC: 400,
    timestamp: '10/05/2026 14:05:30',
    txHash: '0x8818293019284019284019284019284019284019284019284019284019284019',
    status: 'Thành công'
  },
  {
    id: 'tx-5',
    projectId: 'aurora-gas-profiler',
    projectTitle: 'Aurora Layer 2 Gas Profiler',
    action: 'Góp vốn',
    amountUSDC: 300,
    timestamp: '18/07/2026 20:19:11',
    txHash: '0x7182309182309182309182309182309182309182309182309182309182309182',
    status: 'Thành công'
  }
];
