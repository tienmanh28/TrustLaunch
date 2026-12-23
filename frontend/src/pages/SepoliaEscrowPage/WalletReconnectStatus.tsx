import React from 'react';
import type {WalletReconnectDiagnostic} from '../../blockchain/walletReconnect';

const STAGES = {
  selecting_provider: 'Đã nhận thao tác bấm · đang chọn provider',
  requesting_accounts: 'Đã gọi eth_requestAccounts · đang chờ ví (tối đa 120 giây)',
  verifying_accounts: 'Request đã resolve · đang đọc lại eth_accounts và eth_chainId trên cùng provider',
  complete: 'Đã xác minh account trên cùng provider',
  failed: 'Kết nối chưa được xác minh',
};

export function WalletReconnectStatus({diagnostic}: {diagnostic?: WalletReconnectDiagnostic}) {
  if (!diagnostic) return null;
  const failed = diagnostic.stage === 'failed';
  return <section aria-label="Kết quả kết nối lại ví" className="mt-4 rounded-lg border border-slate-300 p-3 text-sm dark:border-slate-700">
    <p className="font-semibold">Kết quả kết nối lại ví</p>
    <p role={failed ? 'alert' : 'status'} aria-live="polite" className={failed ? 'mt-1 text-rose-600' : 'mt-1'}>
      {STAGES[diagnostic.stage]}
      {diagnostic.accountUnchanged === true && ' · Account không đổi so với trước khi bấm.'}
      {diagnostic.accountUnchanged === false && ' · Account đã đổi so với trước khi bấm.'}
    </p>
    <div className="mt-2 space-y-1 break-all text-xs">
      <p><strong>Site/origin:</strong> {diagnostic.origin ?? 'Chưa xác định'}</p>
      <p><strong>Tài khoản hiển thị trước khi bấm:</strong> {diagnostic.previousAccount ?? 'Chưa có tài khoản hiển thị'}</p>
      <p><strong>eth_requestAccounts:</strong> {diagnostic.requestStatus}</p>
      <p><strong>Gọi request:</strong> {diagnostic.requestedAt ?? 'Chưa gọi'} · <strong>Resolve/reject:</strong> {diagnostic.settledAt ?? 'Chưa ghi nhận'}</p>
      <p><strong>Accounts request trả về (theo thứ tự):</strong> {diagnostic.returnedAccounts === undefined ? 'Chưa có kết quả account hợp lệ' : JSON.stringify(diagnostic.returnedAccounts)}</p>
      <p><strong>eth_accounts đọc lại trên cùng provider:</strong> {diagnostic.readbackAccounts === undefined ? 'Chưa đọc lại thành công' : JSON.stringify(diagnostic.readbackAccounts)}</p>
      <p><strong>Account đầu tiên dùng để kết nối:</strong> {diagnostic.stage === 'complete' ? diagnostic.readbackAccounts?.[0] : 'Chưa xác minh'}</p>
      <p><strong>Chain đọc lại:</strong> {diagnostic.chainId ?? 'Chưa xác định'}</p>
      <p><strong>Provider:</strong> {diagnostic.provider
        ? `${diagnostic.provider.label} (${diagnostic.provider.source}) · UUID: ${diagnostic.provider.uuid ?? 'không có'} · ${diagnostic.provider.candidateCount} candidate(s)`
        : 'Chưa chọn được provider'}</p>
      <p><strong>Bắt đầu:</strong> {diagnostic.startedAt} · <strong>Thời gian tới cập nhật cuối:</strong> {diagnostic.elapsedMs} ms</p>
    </div>
    {diagnostic.error && <div role="alert" className="mt-2 break-words text-rose-600">
      <p>{diagnostic.error.message}</p>
      <p className="text-xs">Bước lỗi: {diagnostic.error.stage} · Code: {diagnostic.error.code ?? 'không có'}{diagnostic.error.timedOut ? ' · timeout' : ''}</p>
      {diagnostic.error.code === 4001 && <p>Bạn đã từ chối yêu cầu kết nối account.</p>}
      {diagnostic.error.code === -32002 && <p>MetaMask đang có yêu cầu chờ xử lý. Mở extension và xử lý yêu cầu đó trước khi kết nối lại.</p>}
    </div>}
    <p className="mt-2 text-xs">MetaMask có thể trả account đã được cấp quyền cho site mà không mở popup. Kết nối lại không bảo đảm mở màn chọn account. Kết quả này được giữ khi đọc lại chain; F5 hoặc lần kết nối tiếp theo sẽ thay kết quả.</p>
    <details className="mt-2" open={diagnostic.accountUnchanged === true || failed}>
      <summary className="tl-action tl-action--disclosure cursor-pointer font-medium">Đổi account được phép kết nối với site</summary>
      <p className="mt-2">Mở MetaMask → biểu tượng site → Manage permissions → Edit ở Accounts. Chọn account bạn muốn dùng cho site/origin bên trên; nếu cần một account duy nhất, bỏ chọn account cũ rồi lưu. Giữ mạng đúng với cấu hình của trang.</p>
      <p className="mt-2">Có thể tìm site qua menu All Permissions / Dapp connections (Connected sites ở một số phiên bản). Nếu không sửa được danh sách, Disconnect riêng site này, rồi quay lại trang và kết nối, chọn account mong muốn. Sau đó bấm Đọc lại từ chain và đối chiếu địa chỉ đầy đủ cùng vai trò.</p>
      <a className="tl-action tl-action--external tl-link tl-link--action tl-link--external tl-link--external-mark mt-2 inline-block" href="https://support.metamask.io/more-web3/dapps/manage-dapp-permissions/" target="_blank" rel="noreferrer">Hướng dẫn quyền kết nối của MetaMask</a>
    </details>
  </section>;
}
