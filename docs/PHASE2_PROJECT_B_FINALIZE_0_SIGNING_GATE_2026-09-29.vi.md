# Project B — Finalize milestone 0 signing gate

**Trạng thái: PASS cho đúng một chữ ký `finalizeMilestone(0)` do user chủ động thực hiện.** Không có transaction Finalize được gửi bởi preflight. Không mở milestone 1 hoặc giao dịch khác.

## Browser và RPC pre-sign

User gửi ảnh Project B sau **Đọc lại từ chain** tại block `11801978`: MetaMask EIP-6963, Creator `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce`, Sepolia `11155111`, escrow B `0x4358D56F29aEDb5Ddb630669D830594E16d54F51`, Active/1.000 mUSDC, milestone 0 Approved/allocation 300 mUSDC, creator credit/refund 0. Ảnh gốc ở hội thoại. Cảnh báo UI “khác Reviewer” là thông báo vai trò chung; Creator đang chọn đúng cho bước này và contract không giới hạn caller của `finalizeMilestone`.

[Exact-block và fresh RPC evidence](./evidence/phase2-sepolia-b/finalize-0-pre-sign-2026-09-29.json) đọc B **và A** tại đúng block `11801978`, so mọi trường Registry/escrow/milestone/token/contribution/allowance/refund với baseline Review 0 receipt. Cả hai khớp. Head `11802024` (`1790616648`, 2026-09-28 17:30:48 UTC) vẫn khớp: A Funding/0/Pending, B Active/1.000/Approved, B escrow token 1.000, totalReleaseCredited/creatorWithdrawable/refund pool/refunded đều 0. B milestone 1 Pending. Creator nonce latest/pending `21/21`, Reviewer `11/11`; không có giao dịch ví mới kể từ Review 0. Creator ETH `0.043517240488004407`, lớn hơn budget vận hành 0.025 ETH và >2× phí direct estimate tại gas price snapshot.

## Action và simulation

Chỉ action được mở: Creator → escrow B, `finalizeMilestone(0)`, ETH value `0`, calldata `0x4b959a4f0000000000000000000000000000000000000000000000000000000000000000`. `eth_call` PASS; direct gas estimate `125280`, gas price snapshot `983790697 wei`, direct fee tham khảo `0.000123249298520160 ETH`. Ví Creator là smart account; MetaMask có thể dùng executor/outer transaction và báo fee khác. Phải kiểm tra inner target/call trong popup nếu outer target là executor. Nếu không thấy hoặc không xác minh được inner call, dừng và gửi ảnh popup để đối chiếu, không xác nhận.

## Expected state sau đúng một Finalize 0 thành công

Theo `MilestoneEscrow.finalizeMilestone`, milestone 0 `Approved → Released`, milestone 1 `Pending → InProgress`, currentMilestoneId `0 → 1`, Project B **vẫn Active**. Event B escrow phải là `MilestoneFinalized(0, 300000000 raw)`. `totalReleaseCredited` và `creatorWithdrawable` mỗi trường `0 → 300000000 raw` (300 mUSDC); `totalCreatorWithdrawn` vẫn 0. Đây là ghi credit, **không chuyển token**: B escrow vẫn giữ `1000000000 raw` (1.000 mUSDC), Creator token balance không tăng do bước này. `totalContributed` và reviewer contribution vẫn 1.000 mUSDC; refund pool/principal/refunded vẫn 0. Project A và token/allowance của A không đổi.

Allocation 0+1 là `300000000+700000000=1000000000 raw`, bằng contributed principal. Sau Finalize 0, credit 300 ≤ escrow 1.000 và credit+refund ≤ contributed 1.000. Contract cập nhật currentMilestoneId sang 1 nên gọi lại `finalizeMilestone(0)` sẽ revert; milestone 1 vẫn chưa Approved nên chưa thể finalize 1. Không có ERC-20 `Transfer` trong code path Finalize; `withdrawReleasedFunds` là transaction riêng chưa được mở.

## Giới hạn và checkpoint tiếp theo

Gate áp dụng cho **một** transaction đúng input trên. Trước khi xác nhận trong MetaMask, kiểm tra lại account Creator, Sepolia, target escrow B hoặc exact inner call nếu smart-account/executor, function/arg `finalizeMilestone(0)`, ETH value 0, và fee phù hợp số dư. Nếu dApp/browser state đổi hoặc có pending transaction mới, dừng và chạy lại preflight. Sau khi user gửi hash/receipt mới kiểm tra receipt/event → RPC accounting/balance/milestone → indexer → browser B/A; tới khi đó Finalize 0 checkpoint vẫn OPEN.
