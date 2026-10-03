# Project B financial E2E — Approve receipt và post-transaction gate

**Trạng thái:** transaction/Approval/RPC/local indexer PASS. Browser Reload/read-from-chain Project B **và** Project A sau Approve còn PENDING; **Contribute signing gate CLOSED** cho tới khi cả hai ảnh được đối chiếu. User báo chỉ ký Approve, chưa bấm Contribute. Agent không gửi transaction.

## Giao dịch đã mined

Full hash `0x01b0e3fe2e1749cc2db8e6cfe285d994dbda085eb8101c643a31017ae9045c43`, khớp prefix/suffix `0x01b0e…45c43` trong ảnh MetaMask user gửi. [Raw transaction](./evidence/phase2-sepolia-b/approve-transaction-2026-09-28.json) và [raw receipt](./evidence/phase2-sepolia-b/approve-receipt-2026-09-28.json) từ Sepolia RPC:

| Kiểm tra | Kết quả |
| --- | --- |
| Chain / block / receipt | Sepolia `11155111`, block `11795608`, `status=0x1` success |
| Sender / nonce / value | Reviewer `0xA52992d10d8E9a6bb0689109E953F0BAb98CBF69`, nonce `8`, `0 ETH` |
| Target | Gọi trực tiếp MockUSDC `0xB6e887c91aEE5bF543545ccdF2Df717844ECd609`; transaction này không có outer executor |
| Calldata | Selector `0x095ea7b3 = approve(address,uint256)`; spender **escrow B** `0x4358D56F29aEDb5Ddb630669D830594E16d54F51`; amount `1,000,000,000 raw = 1.000 mUSDC` |
| Token event | Duy nhất một log trong receipt: MockUSDC `Approval(owner=reviewer, spender=escrow B, value=1,000,000,000 raw)` tại log index `41`; không có `Transfer` |
| Gas | `46,157` used × `2,448,347,371 wei` effective = `113,008,369,603,247 wei` = `0.000113008369603247 ETH` |

[Pre-approve snapshot](./evidence/phase2-sepolia-b/pre-approve-rpc-final-2026-09-28.json) block `11795576` và [post-approve snapshot](./evidence/phase2-sepolia-b/post-approve-rpc-snapshot-2026-09-28.json) block `11795617` được so từng trường. Reviewer ETH `0.053090883279210071 → 0.052977874909606824`, delta đúng gas receipt; latest/pending nonce `8/8 → 9/9`. MockUSDC balance reviewer **không đổi `1.000 mUSDC`**. `allowance(reviewer, B escrow) 0 → 1.000 mUSDC`; `allowance(reviewer, A escrow)` vẫn `0`. Contribution reviewer A/B, total contributed A/B, token balance hai escrow, creator credit/withdrawn/refund và project state đều không đổi: A/B `Funding/0`, milestone Pending. Project A record **row-for-row identical** pre/post. Registry vẫn hai ID/escrow đúng.

[Local SQLite indexer catch-up](./evidence/phase2-sepolia-b/post-approve-indexer-2026-09-28.json) qua block `11795619` có `projects=2`, `activity=2`, chỉ hai `ProjectCreated` cũ. `Approval` thuộc token, không thuộc Registry/escrow activity; không được thêm activity giả. Local catch-up không chứng minh hosted continuous indexer.

## Read-only preparation cho transaction kế tiếp

Tại post snapshot: B funding deadline `1791244800` (2026-10-06 00:00 UTC) còn phía trước; reviewer token `1.000`, allowance B `1.000`, B còn `Funding/0` và token escrow `0`. Direct `eth_call B.contribute(1,000,000,000 raw)` từ reviewer **PASS** ở state này; direct `eth_estimateGas` sau Approve là `121,828`. Đây là simulation/estimate tại thời điểm đọc, không phải receipt hay gas quote của MetaMask. `activateProject` còn revert đúng vì contribution chưa xảy ra.

**Browser gate còn thiếu:** user cần Reload và “Đọc lại từ chain” trên B rồi A sau Approve. B phải hiển thị reviewer/Sepolia/escrow B, ví `1.000 mUSDC`, **allowance `1.000`**, contribution `0`, Funding/0, creator credit/refund 0. A phải hiển thị escrow A, **allowance `0`**, contribution `0`, Funding/0, credit/refund 0; ví chung vẫn có `1.000 mUSDC`. Ảnh MetaMask chỉ chứng minh giao dịch đã được ví báo xác nhận, không chứng minh UI sau Reload. Chỉ sau hai browser ảnh và fresh read-only gate mới chuẩn bị một chữ ký Contribute. Khi đó ô “Số mUSDC” sau Reload mặc định **`100`**, phải nhập **`1000`** trên trang B; không bấm trước khi gate mở.

**Bài học:** `approve` tạo quyền `transferFrom` giới hạn bởi cặp owner/spender và amount, không chuyển token vào escrow. Receipt, `Approval` event và getter allowance xác nhận quyền đã được ghi on-chain; chúng không chứng minh contributor đã nạp tiền, milestone đã Active, hay người dùng nhìn thấy state đúng sau Reload. Từng loại bằng chứng giữ phạm vi riêng. Phase 2 vẫn chưa PASS.
