import type {ReactNode} from 'react';

export default {
  title: 'Token, vesting và governance · bằng chứng Phase 5',
  intro: (acceptedOn: ReactNode) => <>Owner đã chấp nhận sandbox ngày {acceptedOn}: 17 giao dịch được kiểm chứng, một bước được Owner cho phép bỏ qua. Không phải token launch hoặc treasury mainnet.</>,
  snapshot: (blockNumber: ReactNode, chainId: ReactNode) => <>Snapshot nghiệm thu tại block {blockNumber}, chain {chainId}; đây là dữ liệu lịch sử từ báo cáo nghiệm thu, không phải số dư hay trạng thái hiện tại.</>,
  tryVesting: 'Thử Vesting Demo',
  tryGovernance: 'Thử Governance Demo',
  contracts: 'Contract sandbox đã triển khai',
  steps: '18 bước nghiệm thu',
  skipped: 'Bỏ qua theo phê duyệt Owner: cửa sổ 20 block kết thúc trước khi ký Vote Against. Tally được chấp nhận là 0 / 600 / 0; voter thứ hai không vote.',
  footer: 'Các liên kết mở dữ liệu Sepolia công khai. Website không tạo hoặc gửi giao dịch trong luồng này.',
};
