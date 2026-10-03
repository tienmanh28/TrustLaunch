# Project B — Creator Withdraw signing gate

**Cập nhật 2026-10-03:** transaction thủ công đã được xác minh; [Creator Withdraw receipt/checkpoint](./PHASE2_PROJECT_B_CREATOR_WITHDRAW_RECEIPT_2026-10-03.vi.md) **CLOSED**. Phần bên dưới là signing gate và pre-state lịch sử trước giao dịch.

**CREATOR WITHDRAW SIGNING GATE OPEN cho đúng một giao dịch thủ công `withdrawReleasedFunds()` của Project B từ Creator; chưa ký/gửi giao dịch.** Finalize 1 browser/RPC checkpoint đã CLOSED. Browser evidence do user báo tại block `11832555`: selected wallet đầy đủ `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce` (đúng Creator), MetaMask (eip6963), `11155111 · Sepolia`, B Completed, contribution/goal `1.000/1.000 mUSDC`, creator credit `1.000`, refund pool `0`, UI transaction `Sẵn sàng`. Cảnh báo wallet khác Reviewer là expected cho Creator Withdraw. Đây là user-reported browser evidence, không phải quan sát browser độc lập của script.

[Exact-block historical RPC evidence](./evidence/phase2-sepolia-b/creator-withdraw-browser-exact-block-2026-10-03.json) PASS tại `11832555`, hash `0xe9dc4b7d19c12d67729f68bac6adf8c54184cbc9fb811db7a2da38294e077bf5`: Registry B→đúng escrow/Creator; escrow B Completed, goal/contribution/credit `1.000`, balance `1.000`, refund `0`, Released allocations `300+700`; accounting invariants PASS. Registry A→đúng escrow; A Funding, credit/contribution/escrow `0`, milestones Pending `400+600`. [Fresh read-only pre-sign evidence](./evidence/phase2-sepolia-b/creator-withdraw-pre-sign-2026-10-03.json) PASS tại head `11832572`, hash `0x522150194700aba117e503ad6523797caa2872081c113ca6000c49365203610f`: state/accounting và A isolation giữ nguyên; direct `eth_call`/`simulateContract` PASS. Không gửi transaction hoặc yêu cầu ký trong checkpoint này.

## Điều kiện và pre-state

`MilestoneEscrow.withdrawReleasedFunds()` yêu cầu `msg.sender == creator` và `creatorWithdrawable > 0`; lấy toàn bộ credit, đặt withdrawable về 0, tăng cumulative withdrawn rồi chuyển token cho Creator. Registry và escrow B đều ghi Creator `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce`, B escrow `0x4358D56F29aEDb5Ddb630669D830594E16d54F51`, mUSDC `0xB6e887c91aEE5bF543545ccdF2Df717844ECd609` (6 decimals). Contract code hiện diện.

B Completed, current milestone 1; milestone 0 và 1 đều Released với allocation lần lượt 300/700 mUSDC. Contribution và totalReleaseCredited đều 1.000 mUSDC; creatorWithdrawable 1.000, totalCreatorWithdrawn 0; refundPool, remainingRefundPool, totalRefunded đều 0. Escrow token balance 1.000, Creator token balance 900 mUSDC. Invariant `creatorWithdrawable + totalCreatorWithdrawn = totalReleaseCredited = 1.000` và `creatorWithdrawable + remainingRefundPool <= escrow token balance` PASS. A vẫn Funding, credit/escrow 0. Creator latest/pending nonce `24/24`, ETH `2.185017894530711319`.

## Simulation và expected post-state

Direct `eth_call`/`simulateContract` từ đúng Creator vào B escrow, `withdrawReleasedFunds()` calldata `0x90e48a62`, ETH value 0: **PASS**. Direct gas estimate `73,662`, gas price quan sát `1,112,450,343 wei`, Creator ETH đủ hơn 2 lần estimate. Simulation không bảo đảm future state hoặc MetaMask executor overhead.

Expected transfer `1,000,000,000 raw = 1.000 mUSDC` cho Creator; event `CreatorWithdrawal(Creator, 1000000000)`. B creatorWithdrawable `1.000→0`, totalCreatorWithdrawn `0→1.000`, escrow token `1.000→0`, Creator token `900→1.900`. TotalReleaseCredited và totalContributed giữ 1.000; refund pool 0; Completed và hai Released giữ nguyên; A không đổi. Sau giao dịch, `0 + 1.000 = totalReleaseCredited 1.000`; `0 + remainingRefundPool 0 = escrow balance 0`; `totalCreatorWithdrawn <= totalContributed`.

## Signing gate và bước thủ công tiếp theo

Không còn blocker tại checkpoint này. Bước thủ công tiếp theo, **chỉ khi user quyết định thực hiện giao dịch ở lượt sau**: trong Project B browser kiểm tra lại selected Creator `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce`, MetaMask EIP-6963, Sepolia `11155111`, B Completed và credit `1.000`; chọn Creator Withdraw, kiểm tra MetaMask target `0x4358D56F29aEDb5Ddb630669D830594E16d54F51`, calldata `0x90e48a62`, value `0`, rồi ký đúng một giao dịch. Nếu account/chain/target/amount hoặc state thay đổi, dừng và đóng gate để preflight lại. Gate này không cấp quyền cho transaction khác.
