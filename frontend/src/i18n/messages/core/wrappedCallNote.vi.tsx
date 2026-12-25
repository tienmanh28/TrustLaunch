import type {ReactNode} from 'react';

export default {
  question: 'Ví hiện “Redeem Delegations”?',
  why: (DELEGATION_MANAGER: ReactNode) => <>Khi ô “Added protection” được bật, MetaMask có thể gói thao tác này trong một giao dịch gửi tới DelegationManager của MetaMask (<code className="break-all">{DELEGATION_MANAGER}</code>). Ví hoặc Etherscan khi đó ghi “Redeem Delegations” thay cho tên thao tác.</>,
  whatToDo: 'Hãy đọc phần thay đổi số dư mà ví hiển thị, và chỉ ký khi nó khớp với cửa sổ này. Trang chỉ báo thành công khi hợp đồng TrustLaunch đã ghi nhận đúng thao tác, không dựa vào tên giao dịch. Nếu trang báo thao tác chưa được thực hiện, hãy đọc lại trạng thái trước khi thử lại.',
};
