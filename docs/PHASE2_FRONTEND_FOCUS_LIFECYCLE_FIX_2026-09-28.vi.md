# Phase 2 — Sepolia Project focus lifecycle fix

## Root cause đã trace

Trước sửa, `SepoliaEscrowPage` dùng cùng một `refresh()` cho `window.focus`, `document.visibilitychange` (khi visible) và các event ví. `refresh()` xóa `snapshot`, `account`, `chainId`, bật `loading` rồi gọi `authorizedAccount()` → `read()` toàn bộ project → `authorizedAccount()`. Vì vậy một lần quay lại tab có thể nhận cả focus lẫn visibilitychange, tạo nhiều full RPC read cùng lúc và thay toàn bộ Project detail bằng spinner. Khi snapshot bị xóa, effect lịch sử cũng cleanup rồi đọc lại. Dependency `walletDiagnostic` của effect listener còn làm listener được gắn lại sau khi diagnostic đổi. `pageshow`/`blur` không phải trigger trực tiếp. `SepoliaProjectPage` không có focus refetch/indexer polling; React StrictMode có thể lặp mount effect trong development nhưng không phải nguyên nhân của mỗi lần quay lại tab. `eth_requestAccounts` chỉ nằm trong nút reconnect, không tự gọi khi focus.

## Lifecycle sau sửa

- Focus, blur, visibilitychange, pageshow không gọi RPC hoặc thay state Project.
- Full project snapshot chỉ đọc khi mount/đổi project, bấm **Đọc lại từ chain**, hoặc sau transaction do người dùng chủ động gửi. Các full read đồng thời cho cùng gateway dùng chung promise. Snapshot cũ vẫn hiển thị khi đọc lại; chỉ có dòng trạng thái nhỏ.
- `accountsChanged`/`chainChanged`/`disconnect` invalidates signer tức thời, rồi kiểm tra lại `eth_accounts`/`eth_chainId` trên provider đã chọn. Chỉ dữ liệu ví (ETH, token balance, allowance, contribution, refund claimed) được đọc lại ở block snapshot hiện có. Sai chain khóa action. Dữ liệu project và event history được giữ.
- Request version và xác minh provider/account/chain sau RPC ngăn response cũ ghi đè ví hoặc snapshot mới. Nút reconnect vẫn gọi `eth_requestAccounts` trên selected EIP-6963 provider theo yêu cầu trực tiếp của người dùng; account trả về không bị hardcode.

## Kiểm chứng code

`npm test -- --run`: 16 files, 91 tests pass. `npm run lint` (`tsc --noEmit`) pass. `npm run build` pass. Lifecycle regression tests bao phủ StrictMode, focus/blur/pageshow, visibility hidden→visible, accountsChanged Creator↔Reviewer, chainChanged wrong↔Sepolia, manual read/dedup, stale full response, explicit EIP-6963 reconnect. Gateway test xác nhận account-only read tại block snapshot và không gọi project head read.

## Browser closure / checkpoint

Trên bản frontend mới, mở Project B và ghi block/role/state hiện tại. Chuyển tab, mở/đóng MetaMask, chụp ảnh, click ra ngoài rồi quay lại vài lần: Project detail và snapshot block phải giữ nguyên, không có spinner/toàn trang reload. Bấm **Đọc lại từ chain** một lần: snapshot block mới xuất hiện, project vẫn hiển thị trong lúc đợi. Thử đổi account trong MetaMask và trở lại: role/số dư ví cập nhật, project terms/history không mất; đổi sang sai chain phải khóa action, về Sepolia phải xác minh lại. Không bấm action transaction.

Checkpoint Phase 2 vẫn là [Review 0 receipt](./PHASE2_PROJECT_B_REVIEW_0_RECEIPT_2026-09-28.vi.md): transaction Review 0 đã success, browser A+B Reload còn pending. **Finalize 0 signing gate CLOSED.** Sửa này không gửi transaction, không đổi contract, deployment, Project A/B state hay protocol logic.
