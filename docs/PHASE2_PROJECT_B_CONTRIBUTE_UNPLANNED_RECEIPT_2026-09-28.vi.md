# Project B — contribution xảy ra trước checkpoint ký dự kiến

**Trạng thái:** contribution **đã mined**, receipt/events/RPC/local indexer/A+B browser PASS. Đây là giao dịch thực được phát hiện khi user gửi ảnh sau Reload; checkpoint trước đó vẫn đóng Contribute và không có hướng dẫn ký. **Chain riêng lẻ không cho biết ai thao tác trong browser; user sau đó đã xác nhận tự thực hiện/xác nhận Contribute trong MetaMask.** Project A browser sau contribution PASS. **Activate signing gate vẫn CLOSED cho tới khi Creator provider/account trên B được xác minh.** User nói chưa bấm Activate; không có `ProjectActivated` trong receipt/state/indexer tới các snapshot dưới đây.

## Giao dịch và event

Từ `ContributionReceived` log của escrow B ở block `11795657`, tìm được full hash `0x3e27a7044251755767600913baee29dd7ab9eadabba1ee54b701d6aeab7283b0`. [Raw transaction](./evidence/phase2-sepolia-b/contribute-transaction-2026-09-28.json) và [raw receipt](./evidence/phase2-sepolia-b/contribute-receipt-2026-09-28.json) từ Sepolia RPC:

| Kiểm tra | Kết quả |
| --- | --- |
| Chain / block / status | Sepolia `11155111`, block `11795657` (2026-09-27 20:14:48 UTC), receipt `0x1` success |
| Sender / nonce / value | Reviewer `0xA52992d10d8E9a6bb0689109E953F0BAb98CBF69`, nonce `9`, `0 ETH` gửi cùng calldata |
| Outer target | Smart-account executor `0xdB9B1e94b5B69dF7E401dDbEDE43491141047db3`; calldata chứa escrow B `0x4358D56F29aEDb5Ddb630669D830594E16d54F51`, selector `0xc1cbbca7 = contribute(uint256)` và `1,000,000,000 raw`. Đây là chỉ dấu inner call, không phải full execution trace. |
| MockUSDC logs | `Approval(reviewer, B escrow, 0)` khi allowance được tiêu; `Transfer(reviewer, B escrow, 1,000,000,000 raw)` |
| Escrow B log | `ContributionReceived(reviewer, requestedAmount=1,000,000,000, receivedAmount=1,000,000,000 raw)` tại log index `31` |
| Gas | `249,026` used × `2,475,413,522 wei` = `616,442,327,729,572 wei` = `0.000616442327729572 ETH`; bằng đúng reviewer ETH delta |

## Fixed-block accounting và isolation

[Post-Approve baseline](./evidence/phase2-sepolia-b/post-approve-rpc-snapshot-2026-09-28.json) block `11795617` và [post-Contribute RPC snapshot](./evidence/phase2-sepolia-b/post-contribute-rpc-snapshot-2026-09-28.json) block `11795671`:

| Getter | Trước | Sau | Kết luận |
| --- | ---: | ---: | --- |
| Reviewer MockUSDC | 1.000 | 0 mUSDC | `−1.000` khớp `Transfer` |
| Reviewer ETH / nonce latest=pending | `0.052977874909606824`, `9/9` | `0.052361432581877252`, `10/10` | Một transaction, gas delta khớp receipt |
| Allowance reviewer→B | 1.000 | 0 mUSDC | Quyền được tiêu hết, `Approval(0)` |
| Reviewer contribution B | 0 | 1.000 mUSDC | Khớp escrow event |
| B totalContributed / escrow token | `0 / 0` | `1.000 / 1.000 mUSDC` | Actual received bằng goal và token balance |
| B state / milestone 0 | Funding / Pending | Funding / Pending | Goal đạt **không tự activate** |
| B creator credit / withdrawn / refund | 0 | 0 | Chưa settle, chưa rút, chưa refund |
| Project A toàn bộ record/state/accounting | Funding/0, allowance A 0, token escrow A 0 | **identical từng trường** | On-chain isolation PASS |

Ảnh B do user gửi sau Reload/“Đọc lại từ chain” tại block `11795658` hiển thị đúng reviewer, MetaMask EIP-6963, Sepolia, escrow B, `Funding`, `1.000/1.000`, reviewer token/allowance `0`, contribution `1.000`, credit/refund `0`, milestone 0 Pending/300. Ảnh thuộc hội thoại, chưa có file gốc trong workspace. [Local indexer catch-up](./evidence/phase2-sepolia-b/post-contribute-indexer-2026-09-28.json) tới block `11795676` có 2 projects/3 activity: hai `ProjectCreated` và đúng một `ContributionReceived` cho B tại tx trên; không có activity mới của A. Đây là projection local, chưa phải hosted continuous indexer.

**Project A browser isolation completed later:** user gửi hai ảnh A sau Reload/“Đọc lại từ chain”, snapshot block `11795694`: full reviewer, `11155111 · Sepolia`, MetaMask EIP-6963, escrow A `0x07A301D4337da801B9FefC8f5c3249b009EcFdaB`, Funding `0/1.000`, credit/refund `0`, reviewer token/allowance/contribution `0`, milestone 0 Pending/400. Ví reviewer có khoảng `0.05236 ETH`; số dư ví chung đã giảm do B contribution, còn escrow A không nhận token. Ảnh crop không hiện ID A; Registry RPC ánh xạ escrow này tới A. [Fresh fixed-block RPC](./evidence/phase2-sepolia-b/post-contribute-a-browser-rpc-2026-09-28.json) tại `11795701` có wallets/Registry/A+B projects **identical từng trường** với snapshot `11795671`; B vẫn Funding, chưa Activate. [Local indexer catch-up](./evidence/phase2-sepolia-b/post-contribute-a-browser-indexer-2026-09-28.json) tới block `11795703` vẫn 2 projects/3 activity, new event chỉ thuộc B. A browser isolation PASS; ảnh gốc nằm trong hội thoại, không có file ảnh gốc ở workspace.

## Vì sao chưa mở Activate

Contract `activateProject()` là giao dịch **riêng** sau khi `totalContributed == fundingGoal`. Read-only `eth_call` từ creator `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce` hiện PASS, direct gas estimate `72,383`; creator ETH tại snapshot `0.044547086602380511`, pending nonce `19`. Simulation không chứng minh transaction sẽ được ký, mined hay ví creator trên browser đúng. A browser isolation PASS và user đã xác nhận chủ ý ký Contribute. Vẫn cần fresh RPC/nonce/state và browser provider/account **Creator** trên đúng trang B trước một Activate signature; xem [read-only activation preflight](./PHASE2_PROJECT_B_ACTIVATE_READ_ONLY_GATE_2026-09-28.vi.md). Không tự gửi giao dịch.

Frontend hiện tại chỉ gọi `contribute` qua `onClick` của nút “2. Contribute”; `execute(approve)` chỉ chờ receipt rồi refresh, không tự gọi `contribute`. Điều này loại một đường auto-chain trong code đang đọc, **không** xác định ai đã kích hoạt ví hoặc extension ở thời điểm transaction. Receipt và event chứng minh hiệu ứng on-chain, không chứng minh chủ ý của người dùng. User đã nhận ra và xác nhận chính mình ký giao dịch; xác nhận đó giải quyết blocker vận hành về ý định ký, không phải chứng cứ chain về click cụ thể. Phase 2 vẫn chưa PASS.
