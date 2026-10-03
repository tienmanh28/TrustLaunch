# Project B — Finalize milestone 0 read-only preflight

**Trạng thái:** Review 0 checkpoint CLOSED; `finalizeMilestone(0)` simulation PASS; **Finalize 0 signing gate CLOSED**. Không có transaction Finalize được gửi.

[Evidence JSON](./evidence/phase2-sepolia-b/finalize-0-browser-isolation-preflight-2026-09-28.json) được tạo bằng `frontend/scripts/preflight-project-b-finalize0-sepolia.ts` qua Sepolia RPC chỉ đọc. Chain `11155111`; kiểm tra tại head `11800355`, timestamp `1790596584` (2026-09-28 11:56:24 UTC). Browser snapshot B `11800255` và A `11800264` được đọc đúng từng block, đối chiếu toàn bộ project fields, milestone 0/1, Registry identity, escrow token và số liệu ví với Review 0 receipt. Cả hai khớp; ở head mới A vẫn Funding/Pending/0, B vẫn Active/Approved/1.000, creator credit/refund/withdrawable `0`, B escrow giữ `1.000 mUSDC`.

Action được mô phỏng: Creator `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce` → B escrow `0x4358D56F29aEDb5Ddb630669D830594E16d54F51`, `finalizeMilestone(0)`, `value=0`, calldata `0x4b959a4f0000000000000000000000000000000000000000000000000000000000000000`. `eth_call` PASS, direct `estimateGas=125280` tại head. Creator ETH `0.043517240488004407`, nonce latest/pending `21/21`; Reviewer nonce `11/11`. Gas price snapshot `0.957537547 gwei`. Contract cho phép bất kỳ caller finalize milestone đã Approved; Creator là sender dự kiến của E2E này.

Theo contract, sau một Finalize thành công dự kiến B milestone 0 Released, milestone 1 InProgress, currentMilestoneId `1`, totalReleaseCredited và creatorWithdrawable mỗi trường `300 mUSDC`; escrow token vẫn `1.000 mUSDC`, A giữ nguyên. Chỉ receipt và hậu kiểm sau một giao dịch thật mới xác nhận các thay đổi đó. Direct simulation/gas estimate không bao gồm outer smart-account execution hoặc MetaMask fee quote.

Trước khi cân nhắc chữ ký, cần browser Creator trên đúng EIP-6963 MetaMask provider, chain Sepolia, B escrow và milestone 0 Approved; bấm **Đọc lại từ chain**, kiểm tra không có state/nonce mới, rồi chạy lại script để có pre-sign head mới. Kết quả tại block `11800355` là preflight chuẩn bị, không mở signing gate và không cho phép tự gửi transaction.
