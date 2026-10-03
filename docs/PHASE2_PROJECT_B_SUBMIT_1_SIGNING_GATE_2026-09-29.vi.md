# Project B — Submit evidence milestone 1 signing gate

**Trạng thái: PASS cho đúng một chữ ký `submitEvidence(1, hash, URI)` do user chủ động thực hiện.** Không có transaction được gửi bởi preflight; không mở Reviewer decision, Finalize 1 hoặc Creator withdraw.

## Browser, file và RPC

User gửi ảnh Project B Creator `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce` trên MetaMask EIP-6963/Sepolia `11155111`, snapshot `11802146`: B Active/1.000, creator credit 300, refund 0, milestone 0 Released, milestone 1 In progress/700. UI file picker hiển thị `milestone-1-report-v1.md`, 1628 bytes và Keccak-256 `0x9d5ede1b3a43b55d32febd640e32ad8fe993c7c06ac83a72165d3a8d3bd3e61d`; user xác nhận full URI `ipfs://bafkreihsh27sn266yetqaji7guegcfkcl4hroupazp3dcnxpu7wumlkv6a` (ô input ảnh bị cắt ở rìa). Ảnh gốc ở hội thoại. Warning UI “khác Reviewer” là thông báo vai trò chung; Creator là đúng sender cho submit.

[Exact-block/fresh pre-sign evidence](./evidence/phase2-sepolia-b/submit-1-pre-sign-2026-09-29.json) đọc B đúng block `11802146`, A block `11802105`, và head `11802188` (timestamp `1790618616`), so toàn bộ Registry identity, escrow state, cả hai milestone, token balance, contribution/allowance/refund với post-Finalize baseline: PASS. B Active/current milestone 1 InProgress, evidence on-chain cho milestone 1 còn rỗng, review deadline 0, submission deadline `2026-11-03 00:00 UTC` chưa tới. Creator ETH `0.042968893743372445`, nonce latest/pending `22/22`; Reviewer `11/11`; không có transaction ví mới sau Finalize 0. Local report exact bytes và public Pinata/Filebase đều PASS 1628 byte/cùng hash.

## Action duy nhất và expected effect

Creator → B escrow `0x4358D56F29aEDb5Ddb630669D830594E16d54F51`, function `submitEvidence(1, 0x9d5ede1b3a43b55d32febd640e32ad8fe993c7c06ac83a72165d3a8d3bd3e61d, ipfs://bafkreihsh27sn266yetqaji7guegcfkcl4hroupazp3dcnxpu7wumlkv6a)`, ETH value `0`. Calldata exact trong evidence JSON, selector `0xea75dde4`. Direct `eth_call` PASS; gas estimate `157353` tại head. Smart-account outer executor/fee có thể khác direct estimate.

Sau receipt thành công kỳ vọng milestone 1 `InProgress → Submitted`, attempt 1, evidence hash/URI đúng bytes đã pin, review deadline = mined block timestamp + review period `172800s`; milestone 0 Released, Project B Active/currentMilestoneId 1, totalContributed 1.000, totalReleaseCredited/creatorWithdrawable 300, escrow token 1.000, refund pool 0 và Project A không đổi. Event B `EvidenceSubmitted(1,1,hash,URI,deadline)` đúng một lần; không có ERC-20 Transfer hoặc Creator withdrawal. Chỉ receipt và RPC hậu kiểm mới xác nhận effect thật.

## Kiểm tra MetaMask trước khi xác nhận

Account Creator, network Sepolia, target B escrow, inner call nếu outer target smart-account executor, đúng function/ID 1/hash/URI, ETH value 0, fee phù hợp số dư. Nếu popup không cho xác minh inner call hoặc input khác, dừng và gửi ảnh popup. Gate chỉ cho **một** transaction; không ký lại khi kết quả chưa rõ. Sau khi user gửi hash mới kiểm tra receipt/event → RPC accounting/A isolation → indexer → browser B+A trước khi đóng Submit 1 checkpoint.
