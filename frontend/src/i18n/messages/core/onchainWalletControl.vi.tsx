import type {ReactNode} from 'react';

export default {
  waiting: <>Đang chờ<span className="wallet-pending-name"> MetaMask</span>…</>,
  connect: <span>Kết nối ví</span>,
  status: 'Trạng thái ví',
  authorized: 'Đã cấp quyền tài khoản.',
  found: 'Đã tìm thấy ví; chưa cấp quyền tài khoản.',
  checking: 'Đang kiểm tra ví trong trình duyệt.',
  networks: (chainLabel: ReactNode, chain: ReactNode, part: ReactNode) => <>Mạng ứng dụng: {chainLabel} ({chain}). Mạng ví hiện tại: {part}.</>,
  unverified: 'Chưa xác minh',
  wrongNetwork: 'Ví đang ở mạng khác. Mở MetaMask và chuyển sang Sepolia rồi đọc lại ví.',
  pending: 'MetaMask đang chờ xác nhận. Mở tiện ích để chấp thuận hoặc hủy yêu cầu. Không cần bấm kết nối thêm.',
  refresh: 'Đọc lại ví',
  disconnect: 'Ngắt kết nối ví',
  switchFirst: (chainLabel: ReactNode, chain: ReactNode, walletChainLabel: ReactNode, detectedChainId: ReactNode) => <>Mạng ứng dụng: {chainLabel} ({chain}). Mạng ví hiện tại: {walletChainLabel} ({detectedChainId}). Chuyển MetaMask sang {chainLabel} trước khi giao dịch.</>,
};
