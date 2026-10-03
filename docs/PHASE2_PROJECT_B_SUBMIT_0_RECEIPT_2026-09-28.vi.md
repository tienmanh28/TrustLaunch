# Project B — Submit evidence 0 receipt

**Trạng thái:** **SUBMIT 0 CHECKPOINT CLOSED — PASS**. Receipt/event/RPC/accounting/local indexer, B milestone Reload và A browser isolation sau Submit 0 đều khớp. Signing gate review milestone 0 vẫn CLOSED để kiểm tra browser Reviewer tại bước riêng.

## Giao dịch thực đã được xác minh

User xác nhận tự ký `submitEvidence(0)`, rồi Reload thấy Submitted. Transaction xảy ra khi [gate trước chữ ký](./PHASE2_PROJECT_B_SUBMIT_0_PREFLIGHT_2026-09-28.vi.md) còn chờ ảnh form file/hash/URI; lưu đây là thiếu sót evidence trình tự, không ghi ngược thành pre-sign browser PASS. User đã xác nhận ý định ký; không ký lại Submit 0.

[Receipt và snapshots đầy đủ](./evidence/phase2-sepolia-b/submit-0-receipt-verification-2026-09-28.json): tx `0x8e0cc2f023dd6e49cec04d132383263a2f365c2280e6b911c55841f4a054f8d0`, success block `11796939`, timestamp `1790555496` = `2026-09-28 00:31:36 UTC`. Sender Creator `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce`, nonce 20, value 0. Outer target smart-wallet executor `0xdb9b1e94b5b69df7e401ddbede43491141047db3`; packed inner call chứa **đúng escrow B + value 0 + toàn bộ calldata** đã mô phỏng, không chỉ selector. Gas used 246.014, effective gas price 2.584936194 gwei; ETH Creator giảm đúng receipt fee `0.000635930492830716 ETH`.

Receipt có đúng một event B `EvidenceSubmitted`, milestone ID `0`, attempt `1`, hash `0xc1c08f19dbad87d8524bf301587bc4edea94bbc07a62628be143c4370df8e34f`, URI `ipfs://bafkreif4tz4csmv7ll6fiw6r2ald3dg4ktgmhycybo37us7jhxmzlez7ue`, reviewDeadline `1790728296`. Deadline bằng timestamp receipt +172800 giây = `2026-09-30 00:31:36 UTC` = **07:31:36 30/09/2026 Asia/Bangkok**, đúng ảnh. Không có log token Transfer, Project A hoặc Registry trong receipt.

## State và accounting

Script đọc toàn bộ hai project ở block `11796938` (ngay trước), `11796939` (receipt) và `11796957` (fresh). Trước receipt khớp từng trường của preflight. Sau receipt chỉ bốn trường milestone B/0 thay đổi: state InProgress→Submitted, evidenceHash, evidenceURI, reviewDeadline. Current snapshot khớp receipt.

- B vẫn Active/currentMilestoneId 0, milestone 1 Pending; allocation 300/700 và deadlines/criteria không đổi. Retry deadline 0, rejectionCount 0.
- B escrow token và totalContributed `1,000,000,000 raw = 1.000 mUSDC`; reviewer contribution 1.000, allowance 0, token 0. Creator contribution/allowance 0, token 900 mUSDC.
- totalReleaseCredited/creatorWithdrawable/totalCreatorWithdrawn/refundPool/remainingRefundPool/remainingRefundPrincipal/totalRefunded đều 0; refundClaimed false ở hai ví.
- Project A row-for-row unchanged: Funding/0, escrow 0, milestone Pending 400/600, account contributions/allowances 0, credit/refund 0.
- Creator nonce latest/pending 21/21, ETH `0.043517240488004407`; reviewer 10/10, ETH `0.052361432581877252`. Token balances không đổi; không có pending transaction hai ví.

## Indexer và browser

[SQLite/API snapshot](./evidence/phase2-sepolia-b/post-submit-0-indexer-2026-09-28.json) cursor `11796961`: 2 projects/5 activity, một EvidenceSubmitted cho đúng B/tx/log index 267 và toàn bộ event args khớp receipt. A chỉ ProjectCreated; API qua Vite HTTP 200 cho list và activity A/B. Local watch/API đang chạy; hosted continuous vẫn chưa nghiệm thu. State/accounting lấy từ escrow RPC, SQLite chỉ projection event.

Ảnh user sau Reload cho B: milestone `0 · Submitted`, allocation 300, submission deadline 07:00 20/10/2026, review deadline 07:31:36 30/09/2026, hash/URI khớp chain. File picker/nội dung/URI input rỗng là đúng sau Reload; phần evidence on-chain vẫn hiện phía dưới. Crop không chứa account, escrow, snapshot block hoặc dashboard accounting; không gán các trường đó thành quan sát từ ảnh. Ảnh gốc nằm trong hội thoại, chưa có file trong workspace.

## Project A browser isolation và checkpoint closure

User đã Reload → “Đọc lại từ chain” trên A sau Submit 0 và cung cấp hai ảnh tại block `11796989`. Trang chi tiết hiển thị full Project ID `0x75610bab15b1cb674db46812973d520769b32995a4bde920a2c5e0de1d65730b`, escrow `0x07A301D4337da801B9FefC8f5c3249b009EcFdaB`, Creator và metadata hash/URI đúng Registry. Trang escrow cho thấy full ví Creator, Sepolia `11155111`, MetaMask EIP-6963 (1 candidate), Funding, 0/1.000 mUSDC, creator credit/refund pool 0, Creator token 900, allowance/contribution 0. User xác nhận milestone 0 Pending; panel milestone không nằm trong crop, nên phân biệt lời xác nhận với dữ liệu thấy trực tiếp từ ảnh. Ảnh gốc ở hội thoại, chưa có file trong workspace.

[RPC tại chính block browser 11796989](./evidence/phase2-sepolia-b/post-submit-0-a-browser-rpc-2026-09-28.json) kiểm tra Registry mapping và **toàn bộ** state A, hai milestone, token escrow, contribution/allowance/refundClaimed của Creator/Reviewer row-for-row với snapshot trước Submit. A Funding, total/escrow 0, milestone 0 Pending, mọi credit/refund 0. Browser/RPC isolation PASS. Không có transaction mới trên A.

**Kết luận:** đóng checkpoint Submit 0 sau đủ receipt/event/accounting/indexer/B+A browser isolation. Chuyển sang [Review 0 read-only preparation](./PHASE2_PROJECT_B_REVIEW_0_PREFLIGHT_2026-09-28.vi.md); cần Reviewer browser/provider/account gate và fresh recheck trước một chữ ký. Không yêu cầu ký ở checkpoint này.
