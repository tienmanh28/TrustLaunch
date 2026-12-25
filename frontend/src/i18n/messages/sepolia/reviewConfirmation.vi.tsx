import type {ReactNode} from 'react';
import type {Wrap} from '../../text';

export default {
  contractWallet: (target: ReactNode, wallet: ReactNode) => <>Hợp đồng: {target} · Ví: {wallet}</>,
  unverified: 'Chưa xác minh',
  compareWallet: 'Đối chiếu ví đang kết nối ở trên',
  functionChain: (method: ReactNode, chainId: ReactNode) => <>Hàm: {method} · Chain ID: {chainId}</>,
  spender: (part: ReactNode) => <>Hợp đồng được cấp quyền: {part}</>,
  noEth: (term: Wrap) => <>Giao dịch này không gửi ETH (value: 0 wei). Ví sẽ hiện phí {term('gas')} và dữ liệu giao dịch (calldata) trước khi bạn ký.</>,
  network: (part: ReactNode) => <>Mạng: {part} · 1 giao dịch ở bước này.</>,
  unknownNetwork: 'Chưa xác định',
  checkFirst: 'Đối chiếu ví, số tiền và kết quả ở trên trước khi tiếp tục. Ví hiển thị phí gas thực tế. Các bước tiếp theo cần xác nhận riêng.',
};
