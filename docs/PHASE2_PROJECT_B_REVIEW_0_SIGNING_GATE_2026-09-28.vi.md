# Project B — Review milestone 0 signing gate

**Trạng thái lịch sử tại pre-sign:** **PASS — đã mở đúng một user-signed Review 0** `B.approveMilestone(0)` sau browser/RPC reconciliation. Transaction đó sau này [success on-chain](./PHASE2_PROJECT_B_REVIEW_0_RECEIPT_2026-09-28.vi.md); **không ký lại Review 0**. `finalizeMilestone(0)` vẫn chưa mở trong checkpoint này.

## Browser evidence và đối chiếu tại đúng block

User xác nhận đã chỉnh quyền account của origin `172.24.127.65:3000`, rồi bấm “Đọc lại từ chain”. Hai ảnh trong hội thoại (file ảnh gốc chưa có trong workspace) cho Project B tại snapshot `11800141` thấy Sepolia Mode, reviewer được đánh dấu active, role Reviewer, escrow B `0x4358D5…d54F51`, state Active, `1.000/1.000 mUSDC` contributed/goal, creator credit/refund `0`, reviewer balance khoảng `0.05236 ETH`, token/allowance `0`, contribution `1.000 mUSDC`; milestone 0 `Submitted`, allocation `300 mUSDC`, review deadline **07:31:36 30/09/2026 UTC+7**, evidence URI `ipfs://bafkreif4tz4csmv7ll6fiw6r2ald3dg4ktgmhycybo37us7jhxmzlez7ue`, hash `0xc1c08f19dbad87d8524bf301587bc4edea94bbc07a62628be143c4370df8e34f`, nút **Reviewer approve** khả dụng. Ảnh crop không hiển thị full Wallet ở phần đầu; role và checkmark Reviewer được frontend tính từ `account === snapshot.reviewer`, và user xác nhận quyền site đã đổi sang Reviewer. Đây là browser evidence cho signer context tại snapshot, không thay kiểm tra cuối trong ví.

[RPC historical + fresh preflight](./evidence/phase2-sepolia-b/review-0-pre-sign-2026-09-28.json) đọc lại **đúng block `11800141`**: Registry map ID B→escrow B và creator đúng, mọi getter B cùng milestone 0 khớp snapshot mới; reviewer contribution `1,000,000,000 raw`, ETH `0.052361432581877252`, token/allowance `0`. RPC historical B Active/0 Submitted, review deadline, 300 mUSDC allocation, evidence URI/hash, total contributed 1.000, creator credit/refund 0 khớp ảnh. Fresh head block `11800157` lúc `2026-09-28T11:17:04.240Z`: A/B row-for-row và wallets/token/nonce vẫn khớp Submit 0 receipt baseline; B escrow token `1.000 mUSDC`, milestone 1 Pending, A Funding/0. Snapshot mới và đúng block ảnh nhất quán, không có review effect.

Report 0 gốc 1416 bytes có Keccak đúng on-chain; Pinata/Filebase đều HTTP 200 và trả exact bytes/hash. Reviewer cần tự đọc [report](./evidence/phase2-sepolia-b/milestone-0-report-v1.md) và đánh giá tiêu chí. Match hash xác minh tài liệu, không tự chứng minh nội dung đủ chất lượng. Trong testnet flow Reviewer đồng thời là Contributor; giới hạn independence đã ghi trong financial preflight.

Reviewer `0xA52992d10d8E9a6bb0689109E953F0BAb98CBF69`: nonce latest/pending `10/10`, ETH `0.052361432581877252`, token `0`. Deadline `1790728296`, tại head `1790594208`, còn hiệu lực. `eth_call approveMilestone(0)` từ Reviewer tới B PASS; direct gas estimate `37,807`, gas price snapshot `1,053,847,831 wei`. Direct estimate không tính MetaMask smart-account outer execution, không dùng làm custom gas limit.

## Một giao dịch được mở

1. Trên **Project B**, sau khi đọc report, kiểm tra lại Wallet Reviewer đầy đủ, `11155111 · Sepolia`, escrow B, milestone 0 Submitted, hash/URI/deadline và nút Reviewer approve. Bấm **Reviewer approve** một lần.
2. Trong MetaMask kiểm tra account Reviewer, chain Sepolia, **inner target B escrow** `0x4358D56F29aEDb5Ddb630669D830594E16d54F51`, function `approveMilestone(0)`, calldata `0xc438b40f0000000000000000000000000000000000000000000000000000000000000000`, value `0 ETH`. Outer target có thể là smart-account executor. Nếu account/chain/target/function khác hoặc không xem rõ, dừng tại popup và kiểm tra lại; không ký nhầm Reviewer reject, ERC-20 Approve hay finalize.
3. Sau **một** chữ ký, gửi full tx hash/receipt và dừng trước giao dịch khác. Nếu kết quả chưa rõ, tra chain trước khi thử lại, tránh lặp.

Expected post-state nếu receipt success: một `MilestoneDecisionRecorded(0,true,0)` từ B; milestone 0 `Submitted → Approved`, B vẫn Active và milestone 1 Pending. Evidence hash/URI/deadline, token escrow/contribution/balances, creator credit/refund không đổi; approve chưa chuyển hay credit mUSDC. Local indexer activity tăng từ 5 lên 6 sau catch-up. Project A phải không đổi. Chỉ sau receipt + browser A/B Reload + indexer/isolation verification mới chuẩn bị riêng `finalizeMilestone(0)`.

**Evidence boundary:** fresh preflight và browser snapshots mở signing gate cho đúng call/signer ở thời điểm này. Gateway vẫn đọc lại provider/account/chain và simulate trước write. Chưa có chữ ký, receipt, event hay Approved state trong checkpoint này.
