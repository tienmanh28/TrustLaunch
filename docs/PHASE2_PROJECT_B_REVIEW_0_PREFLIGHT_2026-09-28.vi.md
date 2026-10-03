# Project B — Review milestone 0 read-only preparation

**Trạng thái lịch sử:** read-only preflight + simulation PASS; signing gate từng CLOSED vì browser account blocker [P2-WALLET-ACCOUNT-004](./PHASE2_REVIEW_0_WALLET_ACCOUNT_SYNC_BLOCKER_2026-09-28.vi.md). Browser Reviewer tại block `11800141` và fresh historical/current RPC nay PASS; [Review 0 signing gate](./PHASE2_PROJECT_B_REVIEW_0_SIGNING_GATE_2026-09-28.vi.md) được mở cho đúng một user-signed `approveMilestone(0)`. Chưa có review transaction/receipt.

**Read-only refresh 28/09/2026 17:46 UTC+7:** [snapshot mới](./evidence/phase2-sepolia-b/review-0-fresh-preflight-2026-09-28.json) tại block `11800002` giữ nguyên cả A/B và balances/token/nonces so với Submit 0 baseline; B Active, milestone 0 Submitted, deadline `1790728296` vẫn còn hiệu lực. Reviewer nonce latest/pending `10/10`, ETH `0.052361432581877252`; report 1416 bytes khớp hash on-chain trên Pinata và Filebase; `eth_call approveMilestone(0)` PASS, direct gas estimate `37807`. Đây chỉ là snapshot mới; browser Reviewer gate vẫn PENDING và cần recheck lần nữa ngay trước chữ ký.

Theo financial success roadmap, transaction kế tiếp là **Reviewer → escrow B `approveMilestone(0)`**, value 0 ETH. Không phải ERC-20 Approve, không phải Creator finalize. Reviewer đọc report và quyết định chấp nhận tiêu chí; hash match/simulation không tự chứng minh chất lượng report. Reviewer đồng thời là Contributor trong testnet flow; giới hạn independence đã được ghi ở financial preflight.

**Browser update tại snapshot `11800024`:** user xác nhận reconnect đã bấm được nhưng không có popup và dApp vẫn Creator. Đây tiếp tục là FAIL của browser account gate; preflight PASS không thay thế signer evidence. Diagnostic mới ghi request outcome/accounts/provider và hướng dẫn sửa quyền site; xem case study ở trên. **Signing gate tiếp tục CLOSED** trong lúc chờ browser verification mới.

## Fresh preflight

[RPC + IPFS + simulation](./evidence/phase2-sepolia-b/review-0-preflight-2026-09-28.json), block `11796969`, chain `11155111`: Registry count/token/ID/reverse mapping và creator/reviewer đúng; A/B toàn bộ state, hai milestones, escrow balances, contribution/allowance/refundClaimed khớp Submit 0 verification. B Active/current milestone 0 Submitted, rejectionCount 0, milestone 1 Pending; escrow/contribution 1.000 mUSDC, creator credit/refund 0. A Funding/0 unchanged.

Report [`milestone-0-report-v1.md`](./evidence/phase2-sepolia-b/milestone-0-report-v1.md) 1416 bytes, Keccak/hash và URI đúng on-chain; Pinata + Filebase HTTP 200 và exact bytes/hash match trong lần preflight này. Tiêu chí `Publish the Phase 2 project B milestone 1 report` có hash đúng milestone; nội dung là báo cáo create/metadata/Reload/index replay trước đó, không khẳng định Phase 2 đã PASS hay tiền đã settle.

Reviewer `0xA52992d10d8E9a6bb0689109E953F0BAb98CBF69`, nonce latest/pending `10/10`, ETH `0.052361432581877252`, mUSDC 0. Creator nonce `21/21`, ETH `0.043517240488004407`, mUSDC 900. Hai ví đủ operating budget đã lập. Review deadline còn hiệu lực: `1790728296` = **07:31:36 30/09/2026 UTC+7**; contract cho approve khi timestamp không vượt deadline.

`eth_call approveMilestone(0)` từ Reviewer tới B **PASS**; direct gas estimate `37807`; gas price snapshot `987577127 wei`. Direct simulation không gồm smart-wallet outer execution; không dùng estimate làm custom gas limit. Call không chuyển mUSDC, ví Reviewer không cần token balance/allowance để review.

Target/inner target `0x4358D56F29aEDb5Ddb630669D830594E16d54F51`; args `[0]`, value `0`; calldata `0xc438b40f0000000000000000000000000000000000000000000000000000000000000000`. Script chỉ dùng public client/read/simulate/estimate, không send.

## Gate và expected post-state

Submit 0 browser isolation nay đã PASS. Trước khi mở một chữ ký: user đọc report, chuyển selected MetaMask account sang Reviewer, quay Project B và Reload/Đọc lại chain; kiểm tra full account, Sepolia, escrow B, current milestone 0 Submitted, hash/URI/review deadline, ETH balance và transaction Ready. Fresh recheck state/deadline/nonce/simulation sau browser evidence. Chưa yêu cầu user bấm nút hoặc ký ở checkpoint này.

Sau review receipt success: event `MilestoneDecisionRecorded(0,true,0)` từ B; milestone 0 Submitted→Approved, B vẫn Active, milestone 1 Pending. EvidenceHash/URI/review deadline, token balances/escrow/contributions và credit/refund không đổi; approve chưa tạo credit hoặc chuyển token. Indexer tăng tổng activity từ 5 lên 6, A unchanged. Sau browser Reload A+B/isolation, đóng Review 0 rồi mới chuẩn bị riêng `finalizeMilestone(0)`.

Phase 2 chưa PASS. Còn 6 transaction tài chính riêng: approve0, finalize0, submit1, approve1, finalize1, withdrawal; sau đó final isolation/replay, hosted continuous indexer và acceptance audit. Read-only preparation này không bỏ qua closure/signing gate của từng bước.
