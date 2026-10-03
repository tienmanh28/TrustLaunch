# Project B — Submit evidence 0 preflight

**Cập nhật sau đó:** user đã tự ký Submit 0 khi browser signing gate này còn chờ. [Receipt/event/RPC/indexer hiện PASS](./PHASE2_PROJECT_B_SUBMIT_0_RECEIPT_2026-09-28.vi.md); chờ A browser Reload để đóng post-transaction checkpoint. Phần bên dưới giữ trạng thái lịch sử trước chữ ký.

**Trạng thái:** Activate checkpoint CLOSED/PASS. Fresh read-only preflight và simulation `submitEvidence(0)` PASS. **SIGNING GATE CLOSED — chờ browser nạp file gốc và đối chiếu hash/URI/milestone 0.** Không có transaction được gửi; chưa hướng dẫn bấm Submit evidence hay ký MetaMask.

## Evidence và commitment

On-chain milestone 0 (allocation 300 mUSDC) có criteria hash `0xff1884b7b042f3e9483abe9068683ad2924a50825a246101b13f20fa226fee4b`, đúng Keccak-256 của UTF-8 `Publish the Phase 2 project B milestone 1 report`. Tên milestone trong report bắt đầu từ 1, contract ID bắt đầu từ 0.

Dùng nguyên file [`milestone-0-report-v1.md`](./evidence/phase2-sepolia-b/milestone-0-report-v1.md), 1.416 bytes. Report mô tả việc tạo B, metadata, browser Reload và local index replay đã kiểm chứng tại checkpoint trước; không khẳng định final settlement hay Phase 2 PASS. File được giữ nguyên, kể cả newline cuối.

- Keccak-256: `0xc1c08f19dbad87d8524bf301587bc4edea94bbc07a62628be143c4370df8e34f`.
- URI: `ipfs://bafkreif4tz4csmv7ll6fiw6r2ald3dg4ktgmhycybo37us7jhxmzlez7ue`.
- File đã được user pin; [fresh public exact-byte readback](./evidence/phase2-sepolia-b/submit-0-public-evidence-2026-09-28.jsonl) trên Pinata và Filebase. Không upload lại hay sửa nội dung.
- On-chain lưu evidence hash, URI, state/review deadline; `EvidenceSubmitted` chứa milestone ID, attempt, hash, URI và review deadline. Toàn bộ report nằm off-chain ở IPFS; CID dùng SHA-256 multihash, khác Keccak-256 truyền vào contract. Contract không tải IPFS hoặc tự thẩm định tính đúng của report.

## Fresh chain preflight và simulation

[Snapshot](./evidence/phase2-sepolia-b/submit-0-preflight-2026-09-28.json) block `11796876`: chain 11155111, Registry/token/A+B IDs/reverse lookup/roles/metadata đúng. B Active, currentMilestoneId 0, milestone 0 InProgress, evidence hash/URI rỗng, review deadline 0; submission deadline `2026-10-20 00:00 UTC` còn hợp lệ. B total contribution/escrow 1.000 mUSDC, reviewer contribution 1.000, reviewer allowance/token 0; creator credit/withdrawn/refund đều 0. A row-for-row unchanged, Funding/0 và hai milestone Pending.

Creator `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce`: nonce latest/pending `20/20`, ETH `0.044153170980835123`, token 900 mUSDC. Reviewer nonce `10/10`, ETH `0.052361432581877252`, token 0. Hai ví còn trên operating minimum đã lập. `eth_call` từ Creator tới B với đúng `[0, hash, URI]` PASS; direct `eth_estimateGas=157340`, gas price RPC `952366564 wei`. Direct estimate chưa gồm smart-wallet outer execution; không nhập con số này làm custom gas limit. Cập nhật budget một submit theo giả định cũ (200.000 overhead +50%, 5 gwei) thành 536.010 gas / 0.00268005 ETH, cao hơn dự toán 450.000 gas ban đầu. Số dư Creator còn đủ so với kế hoạch, vẫn kiểm tra wallet quote khi đến signing gate.

Target/inner target duy nhất: escrow B `0x4358D56F29aEDb5Ddb630669D830594E16d54F51`; sender Creator; function `submitEvidence(0, hash, URI)`; value `0 ETH`. Calldata đầy đủ lưu trong snapshot. Script `frontend/scripts/preflight-project-b-evidence-sepolia.ts` chỉ dùng public client và các RPC đọc/simulation; không có send method.

## Browser form cần kiểm tra trước khi mở chữ ký

UI Sepolia escrow đã bổ sung **Nạp file evidence gốc (UTF-8)**. File được đọc bằng `arrayBuffer()`, hash trực tiếp bytes gốc; nội dung chỉ đọc. File/hash bị xóa khi đổi project/milestone hoặc Reload. Không hash lại từ textarea và không trim/normalize newline/BOM. UI hiện tên file, byte count và Keccak-256. Tests 3/3 kiểm tra frozen report, newline/BOM/CRLF, invalid UTF-8/empty/oversize; frontend typecheck/build và preflight script typecheck PASS.

User quay lại **Project B**, giữ Creator/Sepolia, Reload → Đọc lại từ chain. Chọn file gốc trong workspace `docs/evidence/phase2-sepolia-b/milestone-0-report-v1.md`; không copy từ Markdown rendered hoặc gõ lại. Dán URI ở trên vào Evidence URI. Chờ đối chiếu ảnh/giá trị form: B escrow, Creator/Sepolia, milestone `0 · In progress`, allocation 300, file 1416 bytes, hash/URI đúng. Chưa bấm Submit evidence. Browser hash/URI này chưa được cung cấp nên signing gate vẫn CLOSED, dù CLI simulation PASS.

## Acceptance của transaction kế tiếp

Trước: B Active, milestone 0 InProgress. Sau receipt success: đúng sender/inner target, đúng một `EvidenceSubmitted(0,1,hash,URI,reviewDeadline)`, milestone 0 Submitted, reviewDeadline = receipt block timestamp +172800 giây, retryDeadline 0; milestone 1 Pending, B còn Active. B escrow/contribution/token/credit/refund không đổi; A row-for-row unchanged. Local indexer phải có 5 activity, thêm đúng một B EvidenceSubmitted. Sau đó browser Reload B và A, đối chiếu RPC/isolation, đóng checkpoint Submit 0 rồi mới chuẩn bị Reviewer approve 0.

Phase 2 chưa PASS. Financial E2E còn 7 transaction riêng: submit/review/finalize 0, submit/review/finalize 1, Creator withdrawal; sau đó final isolation/replay, hosted continuous indexer và acceptance audit. Không batch.
