# Phase 2 — full flow Registry → escrow trên Anvil, 2026-09-27

**Local integration PASS; không phải browser hoặc Sepolia acceptance.**

`FULL_FLOW=1 bun run smoke:registry-anvil` trên Anvil mới chain 31337 đã deploy MockUSDC và Registry, tạo hai project với hai escrow khác nhau, xác minh ID/role/metadata/criteria qua frontend gateway. Project A được góp tổng 1.000 mUSDC, kích hoạt, creator nộp evidence cho hai milestone, reviewer A duyệt, finalize từng milestone, creator rút 1.000 mUSDC. `projectState = 3 (Completed)`, `totalCreatorWithdrawn = 1000000000` raw units, escrow A còn 0. Project B vẫn `Funding`, đóng góp 0, escrow B còn 0. Registry không có quyền approve hoặc withdraw từ escrow.

Sau full flow, hai database SQLite mới replay từ Registry deployment block 2 đến block 17. Mỗi database có 2 project và 12 activity rows. So sánh cả `projects`, `activity`, `index_meta` cho kết quả giống nhau. Project A có 11 rows (create, 2 contribution, activation, 2 evidence, 2 decision, 2 finalize, withdrawal); B chỉ có 1 `ProjectCreated`. Đây là bằng chứng không trộn lịch sử/tiền giữa project và replay sau settlement.

Transaction hashes ở Anvil là tạm thời, biến mất khi restart chain; không dùng chúng làm bằng chứng Sepolia. Form browser chưa được ký trong run này. Checklist browser mới: [PHASE2_BROWSER_CHECKPOINT_2026-09-27.vi.md](./PHASE2_BROWSER_CHECKPOINT_2026-09-27.vi.md).
