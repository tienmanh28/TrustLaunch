# Project B — gas budget và evidence readiness trước chữ ký

**Trạng thái lịch sử của budget checkpoint:** không gửi transaction. Read-only Sepolia preflight chọn B và reviewer wallet làm Contributor. Số dư tại **checkpoint lập budget**: creator `0.044547086602380511 ETH`, reviewer `0.003659573705840619 ETH`; giá gas RPC `0.982322464 gwei`. Hai ví đều là contract wallets. **Cập nhật sau đó:** reviewer đã có `0.053659573705840619 ETH` và hai report public PASS; xem [final faucet gate](./PHASE2_PROJECT_B_FAUCET_FINAL_GATE_2026-09-28.vi.md). Browser provider gate còn mở.

## Gas budget toàn workflow

Nguồn direct execution: Sepolia `eth_estimateGas` tại state hiện tại cho `faucet=97,776`, `approve=46,539`. Foundry `forge test --gas-report --match-contract MilestoneEscrowTest` PASS 22 tests và cho **max quan sát trong test local**: `contribute=110,940`, `activateProject=71,516`, `submitEvidence=88,214`, `approveMilestone=37,442`, `finalizeMilestone=124,204`, `withdrawReleasedFunds=80,688` gas; MockUSDC `faucet=96,809`, `approve=46,505`. Test gas không phải Sepolia smart-account receipt và có thể khác theo state/URI.

Để lập **ngân sách vận hành, không phải gas limit khuyến nghị để nhập ví**, làm tròn direct gas lên, cộng giả định `200,000` gas/transaction cho outer smart-account overhead, rồi cộng **50% margin**. Tính chi phí theo **5 gwei**, khoảng 5× giá gas snapshot; nếu wallet quote max fee cao hơn, ngân sách phải tính lại. Outer wallet/protection fee có thể khác; receipt và quote thực sẽ là evidence sau này. Không đặt custom gas limit chỉ từ bảng này vì MetaMask smart account đã có case UI gas limit khác outer transaction.

| Tx | Ví | Simulation hiện tại | Direct gas nguồn/rounded | Budget gas với overhead + margin | Cost tại 5 gwei |
| --- | --- | --- | ---: | ---: | ---: |
| `MockUSDC.faucet()` | reviewer | PASS | 97,776 → 100,000 | 450,000 | 0.00225 ETH |
| `MockUSDC.approve(B, 1.000)` | reviewer | PASS | 46,539 → 50,000 | 375,000 | 0.001875 ETH |
| `B.contribute(1.000)` | reviewer | Revert đúng state thiếu balance/allowance | Foundry max 110,940 → 125,000 | 487,500 | 0.0024375 ETH |
| `B.activateProject()` | creator | Chưa đủ goal; hiện revert | Foundry 71,516 → 75,000 | 412,500 | 0.0020625 ETH |
| `B.submitEvidence(0,hash,URI)` | creator | Chưa Active; input final cần CID | Foundry max 88,214 → 100,000 | 450,000 | 0.00225 ETH |
| `B.approveMilestone(0)` | reviewer | Chưa Submitted | Foundry max 37,442 → 50,000 | 375,000 | 0.001875 ETH |
| `B.finalizeMilestone(0)` | creator | Chưa Approved | Foundry max 124,204 → 125,000 | 487,500 | 0.0024375 ETH |
| `B.submitEvidence(1,hash,URI)` | creator | Chưa milestone 1 InProgress | Foundry max 88,214 → 100,000 | 450,000 | 0.00225 ETH |
| `B.approveMilestone(1)` | reviewer | Chưa Submitted | Foundry max 37,442 → 50,000 | 375,000 | 0.001875 ETH |
| `B.finalizeMilestone(1)` | creator | Chưa Approved | Foundry max 124,204 → 125,000 | 487,500 | 0.0024375 ETH |
| `B.withdrawReleasedFunds()` | creator | Chưa có credit | Foundry max 80,688 → 100,000 | 450,000 | 0.00225 ETH |

Tổng **reviewer: 2,062,500 budget gas = 0.0103125 ETH** ở 5 gwei; **creator: 2,737,500 gas = 0.0136875 ETH**. Mức vận hành tối thiểu khuyến nghị trước khi bắt đầu: **reviewer ≥0.020 ETH**, **creator ≥0.025 ETH**, để còn dự phòng quote biến động và phí ví. Đây là ngưỡng kế hoạch, **không bảo đảm** nếu max fee/outer gas vượt giả định; phải kiểm tra quote từng transaction và tính lại phần còn lại sau mỗi receipt. Tại checkpoint lập budget, creator cao hơn ngưỡng khoảng `0.01955 ETH`, reviewer thiếu khoảng `0.01634 ETH`; số dư reviewer **đã được bổ sung** ở checkpoint kế tiếp. Không gửi ETH thay người dùng.

## Hai report exact bytes

| Report local | Byte length | Keccak-256 | CIDv1 raw SHA-256 tính từ file local | Public URI/pin |
| --- | ---: | --- | --- | --- |
| [`milestone-0-report-v1.md`](./evidence/phase2-sepolia-b/milestone-0-report-v1.md) | 1,416 | `0xc1c08f19dbad87d8524bf301587bc4edea94bbc07a62628be143c4370df8e34f` | `bafkreif4tz4csmv7ll6fiw6r2ald3dg4ktgmhycybo37us7jhxmzlez7ue` | **PENDING** |
| [`milestone-1-report-v1.md`](./evidence/phase2-sepolia-b/milestone-1-report-v1.md) | 1,628 | `0x9d5ede1b3a43b55d32febd640e32ad8fe993c7c06ac83a72165d3a8d3bd3e61d` | `bafkreihsh27sn266yetqaji7guegcfkcl4hroupazp3dcnxpu7wumlkv6a` | **PENDING** |

Files là exact UTF-8 bytes trong repo; không chỉnh sửa sau khi pin. Report 0 chỉ nói về create/metadata/Reload/replay đã có. Report 1 chỉ nói về read-only financial preflight và architecture, **không** khẳng định fund/review/finalize/withdraw đã xảy ra. Criteria chỉ yêu cầu publish báo cáo milestone; report không cần giả lập tương lai. Hash on-chain khi submit sẽ là Keccak của exact report bytes, khác multihash SHA-256 trong CID.

Tại checkpoint ban đầu workspace không có quyền upload vào Pinata; CID mới là local. **Sau đó user đã upload từng file raw và cung cấp CID; cả hai được đọc công khai qua Pinata và Filebase, trả `PUBLIC_BYTES_VERIFIED_ON_TWO_GATEWAYS`** theo [final faucet gate](./PHASE2_PROJECT_B_FAUCET_FINAL_GATE_2026-09-28.vi.md). Không đưa private key/API token vào chat.

## Final read-only gate còn chờ

Chỉ sau khi reviewer đủ ETH budget và hai CID đã public verified: đọc lại chain ID từ **selected wallet provider**, account reviewer, pending nonce, ETH/mUSDC balance, faucet minted/cooldown và `eth_call faucet`; Registry/token/escrow B và state/deadlines, A state/isolation baseline; so wallet quote cho đúng token/function/value `0` và budget còn lại. Nếu tất cả PASS, chỉ đưa **một** transaction `MockUSDC.faucet()` cho reviewer ký. Sau receipt: kiểm tra `FaucetClaimed`/`Transfer`, token balance/faucet accounting, allowance/escrow unchanged, indexer behavior, A/B browser Reload và A isolation; dừng trước approve.

**Bài học:** budget toàn workflow tránh bắt đầu rồi kẹt giữa review/deadline. Token balance là lượng token ví sở hữu; allowance là quyền escrow được `transferFrom`, faucet chỉ tăng balance chứ không cấp allowance. CID/hash chứng minh byte lấy lại giống byte cam kết tại thời điểm kiểm tra, không chứng minh nội dung là thật hay được giữ lâu dài. Không tạo report giả cho state tương lai: receipt, event và accounting chỉ được ghi sau giao dịch thực.
