# Audit trạng thái Phase — 2026-09-26

## Kết luận

> **Cập nhật 2026-09-27:** Đây là audit lịch sử tại ngày 26/09. Phase 1 đã PASS sau khi đối chiếu ảnh Reload, receipt/event, gate và runtime bytecode; xem [báo cáo nghiệm thu mới](./PHASE1_ACCEPTANCE_2026-09-27.vi.md). Phase 2 hiện là Phase đang mở.

**Phase đang mở: Phase 1. Không Phase nào được nghiệm thu hoàn chỉnh.** Phase 2 đã có code và kiểm tra Anvil song song, nhưng chưa được mở làm Phase phát hành vì Phase 1 còn thiếu bằng chứng browser của success flow. Phase 3–6 chưa triển khai.

Audit dựa trên `ROADMAP.md`, source và test trong worktree hiện tại, CI, manifest Sepolia, các báo cáo smoke và trạng thái Git. Đây là trạng thái worktree chưa commit; `main` đang đi trước `origin/main` 12 commit và có nhiều file sửa/chưa theo dõi. Không xem kết quả trong báo cáo lịch sử như phép kiểm tra browser mới của ngày audit.

## Đối chiếu nghiệm thu

| Phase | Đã có bằng chứng | Chưa đạt / chưa đủ bằng chứng |
|---|---|---|
| 1 | Escrow/MockUSDC triển khai Sepolia; receipt của success và refund flow, accounting cuối luồng, refund sau Reload; unit/fuzz/invariant test; frontend test/build | Success flow chưa có bằng chứng Reload và event/số dư từ UI cho các bước đã ký; browser/wallet version và các trạng thái wrong-network/role control theo smoke checklist chưa được ghi đủ. Vì vậy tiêu chí frontend tái tạo trạng thái sau Reload chưa nghiệm thu đầy đủ. |
| 2 | Registry factory, uniqueness/independence tests, frontend create/list/detail/RPC gateway; Anvil two-project read/isolation và một create qua RPC | Browser create bằng ví, direct-link refresh đầy đủ, create→fund→submit→settle E2E, indexer/database replay/idempotency/schema, metadata hosting, public Registry deployment. |
| 3–6 | Chỉ có thiết kế trong roadmap | Chưa có triển khai, test, deployment hoặc nghiệm thu. |

Phase 1 có code cho approve/contribute, evidence, decision/finalize, withdraw, refund và event history. Sepolia receipt xác nhận giao dịch thật. Phần còn thiếu là **quan sát frontend sau Reload cho success flow**, không phải giao dịch on-chain mới. Phase 2 có code chưa được nghiệm thu browser/integration/deployment như bảng trên.

## Gap ưu tiên và dependency

1. **Chặn đóng Phase 1:** Dùng browser/ví đang kiểm soát để mở escrow success đã hoàn tất, Reload, ghi URL/escrow, chain, ví, snapshot block, `Completed`, tổng tiền, hai milestone, lịch sử sự kiện và link explorer. Đối chiếu với 12 receipt trong `SEPOLIA_SMOKE_REPORT_2026-09-25.md`. Nếu checklist yêu cầu bằng chứng Reload *sau từng giao dịch* theo nghĩa thời điểm lịch sử, dữ liệu đó không thể tái tạo sau khi giao dịch đã qua; cần một run success mới có ghi nhận từng bước. Ghi browser/wallet version và trạng thái sai mạng/quyền vai trò.
2. **Test contract có thể đóng độc lập:** Bổ sung các nhánh nonzero evidence/URI, ví lạ không được withdraw, ví không góp không được refund. Đã làm trong `contracts/test/MilestoneEscrow.t.sol`; 19/19 test của suite đó đạt.
3. **Sau khi Phase 1 đạt:** Hoàn tất browser create của Phase 2; sau đó indexer replay, metadata hosting, end-to-end, public deployment và nghiệm thu direct link trước khi mở Phase 3.

## Kết quả kiểm tra trong worktree

- `forge fmt --check`, `forge build`, `forge test --summary`: đạt, **34/34** test sau khi bổ sung ba test (8 Registry, 19 escrow, 3 fuzz, 4 invariant).
- `bun run lint`, `bun run check:deployment-scripts`, `bun run test`, `bun run build`: đạt; frontend **27/27** test.
- `git diff --check`: đạt.
- CI có gate Foundry và frontend, nhưng không có bằng chứng CI remote của worktree chưa commit.
- Manifest Sepolia có MockUSDC và sample escrow, chưa có Registry. Browser report Anvil và RPC report ghi rõ giới hạn quan sát của chúng.

**Không đánh dấu Phase 1 hoàn thành và không mở Phase 3.** Checkpoint Git cho Phase chỉ nên tạo sau khi bằng chứng browser còn thiếu được đối chiếu và trạng thái tài liệu cập nhật tương ứng.
