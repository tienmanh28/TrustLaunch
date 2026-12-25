import type {Value} from '../../text';

export default {
  resultUnread: 'Không đọc được kết quả kết nối ví.',
  sessionEnded: 'Phiên kết nối đã bị ngắt; phản hồi cũ không kết nối lại website.',
  accountsInvalid: 'eth_requestAccounts trả dữ liệu account không hợp lệ.',
  accountsEmpty: 'eth_requestAccounts đã resolve nhưng trả [] — site chưa có account được cấp quyền.',
  accountMismatch: (account: Value, account2: Value) => `MetaMask trả ${account} khi kết nối nhưng provider dùng để ký vẫn trả ${account2}. Hãy kiểm tra quyền kết nối của site trong MetaMask rồi kết nối lại.`,
  accountAbsent: (account: Value) => `MetaMask trả ${account} khi kết nối nhưng provider dùng để ký vẫn trả không có account. Hãy kiểm tra quyền kết nối của site trong MetaMask rồi kết nối lại.`,
};
