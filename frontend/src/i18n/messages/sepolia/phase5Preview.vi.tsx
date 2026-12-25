import type {Wrap} from '../../text';

export default {
  scope: (link: Wrap) => <>DEMO ngoại tuyến · địa chỉ và số liệu bên dưới là fixture, không phải deployment Sepolia. {link('Xem bằng chứng nghiệm thu Sepolia thực tế')}</>,
  connectToClaim: 'Chọn Dùng ví Demo để xem trước claim.',
  vaultUnfunded: 'Vault Demo chưa fund.',
  nothingToClaim: 'Fixture không có token có thể claim.',
  partial: 'Đang vesting một phần',
  beforeCliff: 'Trước cliff',
  allClaimed: 'Đã claim toàn bộ',
  unfunded: 'Chưa fund',
  vestingScenario: 'Kịch bản vesting Demo',
  proposalDescription: 'Demo: đổi displayPageSize từ 20 thành 30',
  connectToTry: 'Chọn Dùng ví Demo để kiểm tra biểu mẫu và calldata.',
  invalidForm: 'Biểu mẫu không hợp lệ.',
  proposalState: 'Trạng thái proposal Demo',
};
