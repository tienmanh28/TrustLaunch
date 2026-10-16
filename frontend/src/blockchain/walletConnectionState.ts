// Shared for the lifetime of the tab, including route changes. Availability is
// independent of account authorization; a transport connection is not login.
export const WALLET_SESSION_EVENT = 'trustlaunch:wallet-session';
export const WALLET_REQUEST_EVENT = 'trustlaunch:wallet-request';
export let walletRequestPending = false;
let externalRequestPending = false;
export function markExternalWalletRequestPending() {externalRequestPending = true; setWalletRequestPending(true);}
// Explicit recovery after the user has handled the existing extension dialog.
export function acknowledgeExternalWalletRequest() {
  if (externalRequestPending) {externalRequestPending = false; setWalletRequestPending(false);}
}
export let locallyDisconnected = false;
// An explicit disconnect revokes any older connection request, including one
// whose extension dialog settles after the UI watchdog has expired.
export let walletSessionRevision = 0;
export function setWalletRequestPending(value: boolean) {
  walletRequestPending = value;
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(WALLET_REQUEST_EVENT));
}
export function notifyWalletSession() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(WALLET_SESSION_EVENT));
}
export function disconnectWalletSession() {
  ++walletSessionRevision;
  locallyDisconnected = true;
  notifyWalletSession();
}
export function authorizeWalletSession() { locallyDisconnected = false; }
export function walletConnectionMessage(error: unknown): string {
  let current = error;
  for (let depth = 0; depth < 8 && current && typeof current === 'object'; depth++) {
    const item = current as {code?: number; message?: string; cause?: unknown};
    if (item.code === -32002 || /already pending|already processing/i.test(item.message ?? '')) return 'MetaMask đang có yêu cầu kết nối chờ xử lý. Mở tiện ích MetaMask để chấp thuận hoặc hủy yêu cầu đó, rồi bấm Đọc lại ví. Không cần bấm kết nối thêm.';
    if (item.code === 4001) return 'Bạn đã từ chối kết nối ví. Khi sẵn sàng, bấm Kết nối ví và chấp thuận trong MetaMask.';
    if (item.code === 4900 || item.code === 4901) return 'Ví đang mất kết nối. Mở MetaMask, kiểm tra mạng rồi bấm Đọc lại ví.';
    if (/không có ví EIP-1193/.test(item.message ?? '')) return 'Chưa tìm thấy ví trong trình duyệt này. Bật tiện ích MetaMask rồi tải lại trang.';
    if (/sau .*giây|Request có thể vẫn/.test(item.message ?? '')) return 'Ví chưa phản hồi. Mở MetaMask để xử lý yêu cầu đang chờ, rồi bấm Đọc lại ví. Yêu cầu chưa được hủy; không cần bấm kết nối thêm.';
    current = item.cause;
  }
  return 'Chưa thể kết nối ví. Mở MetaMask, kiểm tra quyền kết nối của trang rồi bấm Đọc lại ví.';
}
