/** MetaMask's delegation framework. Seen on Sepolia on 2026-12-24 in tx 0x4c5775f1…ea545, which carried contribute(). */
export const DELEGATION_MANAGER = '0xdb9B1e94B5b69Df7e401DDbedE43491141047dB3';

/** Shown before every wallet request: the wallet may display another contract than the one that this page names. */
export function WrappedCallNote() {
  return <details className="beginner-tooltip" data-testid="wrapped-call-note"><summary className="tl-action tl-action--disclosure">Ví hiện “Redeem Delegations”?</summary>
    <p>Khi ô “Added protection” được bật, MetaMask có thể gói thao tác này trong một giao dịch gửi tới DelegationManager của MetaMask (<code className="break-all">{DELEGATION_MANAGER}</code>). Ví hoặc Etherscan khi đó ghi “Redeem Delegations” thay cho tên thao tác.</p>
    <p>Hãy đọc phần thay đổi số dư mà ví hiển thị, và chỉ ký khi nó khớp với cửa sổ này. Trang chỉ báo thành công khi hợp đồng TrustLaunch đã ghi nhận đúng thao tác, không dựa vào tên giao dịch. Nếu trang báo thao tác chưa được thực hiện, hãy đọc lại trạng thái trước khi thử lại.</p></details>;
}
