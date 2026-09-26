# Nghiệm thu Phase 1 — 2026-09-27

**Kết luận: PASS cho acceptance criteria trong ROADMAP.md.** Không phát sinh giao dịch Sepolia mới để bổ sung ảnh. Các giao dịch success và refund cũ được đối chiếu bằng receipt/event, test, trạng thái on-chain và ảnh browser sau Reload. Smoke checklist ghi riêng các ảnh trung gian chưa từng được chụp, theo [chính sách bằng chứng](./SEPOLIA_SMOKE_TEST.md#evidence-policy-for-an-already-completed-run).

## Nền tảng bằng chứng

- **Contract tests:** `forge fmt --check`, `forge build`, `forge test --summary` đạt: 37/37 test, gồm 22 unit escrow, 3 fuzz, 4 invariant và 8 registry test. Nhánh amount bằng 0, milestone chưa đến lượt, submit trùng, quyết định/finalize sai trạng thái và quyền rút/claim được kiểm tra tường minh.
- **Frontend tests:** `bun run lint`, `bun run check:deployment-scripts`, `bun run test`, `bun run build` đạt: 32/32 test. Quy tắc bật nút theo vai trò, deadline và trạng thái milestone có test riêng.
- **Source → deployed runtime:** `SEPOLIA_RPC_URL=<public RPC> bun run check:sepolia-bytecode` đạt. Source `MilestoneEscrow`, `MockUSDC` và `foundry.toml` không đổi so với commit `0bac4537a80b91cb477935fb0e9cefde80eec1a7` trong manifest. Runtime MockUSDC khớp artifact toàn bộ 2.050 byte; runtime MilestoneEscrow khớp artifact ngoài đúng các offset immutable do compiler công bố (8.058 byte). Cả bảy giá trị immutable khớp constructor arguments trong manifest; ABI xuất ra khớp artifact; receipt triển khai, địa chỉ và block khớp manifest. Đây là đối chiếu runtime mạnh, không phải nhãn source verification của explorer và không xác minh riêng constructor creation bytecode.
- **Sepolia success:** 12 receipt được đối chiếu sender/status/block/event; hai milestone `Released`, tổng góp và tổng creator đã rút đều 1.000 mUSDC, escrow còn 0. Ảnh browser sau Reload hiện đúng escrow, state `Completed`, cả hai milestone, event history và link explorer. Xem [báo cáo Sepolia](./SEPOLIA_SMOKE_REPORT_2026-09-25.md).
- **Sepolia refund:** escrow riêng góp 100 mUSDC, hết hạn, vào `Refundable`, contributor claim 100 mUSDC; receipt, accounting và ảnh browser sau Reload đạt. `eth_call` lặp claim trả `RefundAlreadyClaimed()`; không broadcast giao dịch lỗi.
- **Quyền trên deployed contract:** hai `eth_call` read-only từ địa chỉ lạ tới `submitEvidence` và `withdrawReleasedFunds` đều revert selector `0x82b42900 = Unauthorized()`; không có giao dịch mới.

## Đối chiếu từng acceptance criterion Phase 1

| # | Tiêu chí ROADMAP | Bằng chứng chính | Kết quả |
|---|---|---|---|
| 1 | Contributor approve và fund bằng MockUSDC | Receipt `Approval`, `ContributionReceived`, ERC-20 Transfer; browser contribution 1.000 mUSDC | PASS — on-chain + browser |
| 2 | Accounting bằng lượng token thực nhận | Event requested/received, ERC-20 balance delta Sepolia; unit test fee-on-transfer đo balance trước/sau | PASS — on-chain + contract test |
| 3 | Creator chỉ nộp evidence hash khác 0 cho milestone active | Hai receipt `EvidenceSubmitted` đúng creator/milestone; unit test zero hash, URI rỗng, milestone Pending và submit trùng | PASS — on-chain + contract test |
| 4 | Ví trái quyền không submit evidence hoặc rút tiền | Unit tests `Unauthorized`; `eth_call` từ ví lạ trên deployed escrow đều trả `Unauthorized()` | PASS — contract test + deployed eth_call |
| 5 | Decision hợp lệ finalize đúng một lần | Receipt duyệt/finalize hai milestone; unit test finalize lần hai revert | PASS — on-chain + contract test |
| 6 | Chuyển trạng thái sai revert custom error | Unit tests wrong milestone, submit trùng, duyệt sớm/trùng, finalize sớm/trùng, deadline | PASS — contract test |
| 7 | Creator không rút quá allocation | Receipt rút 400 + 600; accounting cuối; double withdrawal revert; invariant release bounds | PASS — on-chain + contract test |
| 8 | Contributor đủ điều kiện claim một lần; người khác/lặp lại revert | Refund Sepolia 100; duplicate `eth_call`; unit tests non-contributor và duplicate | PASS — on-chain + contract test |
| 9 | Conservation của tiền góp | Success và refund accounting cuối; fuzz và bốn invariant, gồm backing của release/refund | PASS — on-chain + property tests |
| 10 | Reload dựng lại authoritative state từ reads/events | Ảnh success/refund sau Reload; địa chỉ, số tiền, milestone, event và explorer link khớp chain; không dùng localStorage cho tài chính Sepolia | PASS — browser + RPC |
| 11 | Foundry suite và frontend build | Các gate tại mục trên | PASS — local gates |

## Giới hạn được chấp nhận

- Không có ảnh UI sau *từng* giao dịch trung gian của run success cũ. Các ảnh này không được ghi là đã quan sát; receipt/event và trạng thái cuối sau Reload đủ cho tiêu chí ROADMAP. Không thể hồi tạo ảnh ở thời điểm cũ.
- RPC công cộng hiện còn receipt/log nhưng từ chối `eth_call` ở một số block cũ do không có archive state; trạng thái trung gian dựa trên receipt/event và các snapshot đã ghi trong báo cáo. Không tuyên bố mọi storage slot lịch sử đã được đọc lại hôm nay.
- Source verification trên explorer chưa có API key. Runtime bytecode đã được đối chiếu độc lập với artifact, immutable và source commit; creation bytecode không được đối chiếu riêng.
- Browser/wallet version của lần chạy giao dịch cũ không được ghi. Điều này giảm khả năng tái lập chính xác môi trường cũ nhưng không thay đổi receipt hoặc state trên Sepolia.
- Phase 1 dùng một reviewer cố định và MockUSDC trên testnet. Chất lượng evidence và tính trung thực của reviewer vẫn cần con người đánh giá; challenge/staking thuộc Phase sau.

**Quyết định Phase:** Đóng Phase 1 theo ROADMAP. Phase 2 là Phase tiếp theo; không diễn giải code Phase 2 hiện có là đã nghiệm thu.
