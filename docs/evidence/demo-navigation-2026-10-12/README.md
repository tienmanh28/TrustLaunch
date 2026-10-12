# Demo storytelling & contextual navigation — 2026-10-12

## A. Phát hiện kiến trúc và nguyên nhân

CTA homepage trước đây mở `/activity`. ProjectContext lấy `MOCK_GLOBAL_ACTIVITIES`/`MOCK_PROJECTS` hoặc localStorage; hash thao tác mới được tạo bằng Math.random, timestamp trong fixtures là chuỗi minh họa, `CONFIRMED` là trạng thái mô phỏng. Đây không phải dữ liệu Sepolia được xác minh, dù tiêu đề cũ nói on-chain. Feed có trách nhiệm quan sát nhiều dự án demo nên được giữ nguyên route.

Router hiện có là React Router createBrowserRouter, lazy routes dùng Suspense. RouteScrollReset đặt manual restoration và luôn về đầu với route không hash. Nhiều return link push trang cha cố định, có thể bỏ qua trang đã xem hoặc tạo vòng lịch sử. Context homepage cũ thay thế entry bằng anchor và push lại khi Return; cơ chế mới dùng đúng history của browser.

## B–C. Audit dữ liệu và chọn ví dụ

- Feed `/activity`: mô phỏng trong browser. Không có xác nhận blockchain. Presentation nay ghi rõ nguồn này, badge Mô phỏng thay CONFIRMED, không gắn explorer cho hash giả.
- Journey `/demo/journey`: **một dự án thử nghiệm Sepolia thật**, Project B Phase 2. Không phải dự án kinh doanh hoặc khoản đầu tư. Goal 1.000 Mock USDC, decimals 6, allocation 300/700, hai milestone.
- Project ID `0xb99ca97d29de9f6bcff8096d4022536d88f58c47b9e503f5c1bd862e28977435`; escrow `0x4358D56F29aEDb5Ddb630669D830594E16d54F51`; legacy Registry `0xD41e0f22C003F6df0F6ff6A69b279A6d29dc2c3e`.
- Sources: `docs/PHASE2_PROJECT_B_SEPOLIA_PREFLIGHT_2026-09-27.vi.md`, `docs/PHASE2_PROJECT_B_CREATOR_WITHDRAW_RECEIPT_2026-10-03.vi.md`, receipt/event/historical RPC verification JSONs trong `docs/evidence/phase2-sepolia-b/`. Tests đối chiếu 9 hash, receipt success, block, escrow log; kiểm tra raw release credits 300000000/700000000 và withdrawal 1000000000, chain 11155111.
- Đây là **hồ sơ lịch sử đã được kiểm chứng đến 03/10/2026**, không phải phép xác minh live RPC mới trong lượt sửa UX. Không kết hợp các dự án khác thành lịch sử giả.
- Sau finalize cuối: Completed, creator credit 1.000; sau withdrawal: withdrawn 1.000, escrow 0, refund pool 0. Không có refund trong Project B.
- Failure/refund được tách rõ thành giả định. RefundPool = totalContributed − totalReleaseCredited; người góp gọi claimRefund theo tỷ lệ, có làm tròn. Khoản đã ghi nhận cho Creator rút không thuộc quỹ refund; tiền đã rút không tự động được thu hồi. First rejection cho retry, terminal rejection/timeouts theo điều kiện hợp đồng có thể mở Refundable.
- B dùng legacy reviewer trực tiếp; không mô tả weighted demo voting như quyết định của B, không gán staking Phase 3 cho dự án legacy.

## D. Nội dung và thiết kế

Hero trả lời loại ví dụ và token ngay đầu trang; snapshot ngắn; timeline dọc 9 bước của cùng B; actor/action/money consequence trong từng bước. Thứ tự: contribute → activate → submit 1 → approve 1 → finalize 1 → submit 2 → approve 2 → finalize 2 → withdraw. Approval chưa chuyển tiền; finalize tạo credit; withdrawal mới chuyển token.

Hash/block/event chỉ xuất hiện khi mở disclosure. Nhánh thất bại được gắn nhãn giả định, không có hash giả. Link tới dự án mở đúng `?registry=legacy` chỉ đọc; từ đó có báo cáo archived trong Evidence Viewer. Feed cũ vẫn mở được theo bookmark. Dark mode dùng data-theme và token màu TrustLaunch; touch targets summary ≥44px. Ảnh first-screen đã review trực tiếp.

## E. Navigation

Không cài router mới, không tạo stack thứ hai. Metadata boolean trên entry native chỉ cho biết có predecessor in-app được quan sát; PUSH đánh dấu, REPLACE giữ dấu, POP đọc metadata của entry đích. Back dùng navigate(-1), không push return URL. New-tab/modified clicks giữ Link semantics. Direct documents có key riêng, reload giữ key, tránh chia sẻ key default giữa các lượt mở URL.

ContextualBack thống nhất cho journey, activity, demo project/creator, on-chain project, legacy project và evidence. Khi không có predecessor, control ghi tên destination như Giải thích escrow / Danh sách dự án; breadcrumbs vẫn là điều hướng cấu trúc. Allowlist evidence fallback chỉ nhận các local route đã định nghĩa, thêm chính xác registry=legacy và từ chối tham số redirect khác.

## F–G. History và reading state

Browser checks trên build local:

- Homepage #smart-contract-escrow → Journey → Project B legacy → Evidence Viewer → Project B → Journey → Homepage: PASS, không bỏ trang.
- Homepage → Journey → Activity → Demo project → Creator, Back từng entry: PASS.
- A → B → C → Back B → E → Back B: PASS; Forward sau Back bình thường: PASS.
- Reload giữ quyền Back, scroll và disclosure của entry hiện tại: PASS.
- Đọc tại 1.000px → rời trang → Back phục hồi vị trí và disclosure: PASS.
- Search/filter trên activity và query/hash: PASS; reset nhiều filter thực hiện trong một REPLACE, không tạo entry thừa.
- Pagination fixture 41 dự án: trang 2 → detail → Back trang 2 với 20 cards: PASS.
- Evidence Hub mở/đóng không thêm history; browser Back rời underlying route và dọn overlay/inert, không cần double Back: PASS.

Scroll metadata keyed theo history entry, tối đa 80 entries trong sessionStorage, giữ x/y và disclosure. Restore theo POP; MutationObserver/ResizeObserver theo lazy/async content, dừng khi người dùng tương tác hoặc hết 10s; scroll instant không phụ thuộc smooth motion. Không ghi scroll=0 khi reader đang freeze body. Search/filter/tab dùng URL; pagination lưu state theo entry (tối đa 100 state keys), không lưu transaction/wallet secrets. Không bảo đảm phục hồi các form/transaction đang dở hoặc state chưa được tích hợp.

## H. Files

Các thay đổi trong lượt này được liệt kê chính xác ở `changed-this-task.json`. Chính: router/AppLayout/RouteScrollReset; taskFlow ContextualBack, HomeActivityLink, TaskContext, ProjectContextHeader; DemoJourneyPage và journey dataset/CSS; Activity/Explore/ProjectDetail/Founder/SepoliaProjects/LegacyRegistry/EvidencePage; evidenceViewer allowlist; tests và browser script.

Evidence Hub, Header/HeaderPopovers/useBoundedPopover, Modal và nguồn bài báo cũ giữ nguyên byte-for-byte theo source-before.json. Pagination UX cũ giữ nguyên behavior, chỉ thêm lưu trang theo entry. Source cũ chưa commit được giữ trong worktree; before.diff là snapshot trước lượt này.

## I–J. Validation và ảnh

- Focused: 92/92, 6 files.
- Full frontend: 963/963, 87 files. Không dùng baseline 969 làm target; tests return cũ đã thay bằng contract/history behavior mới.
- TypeScript/lint: PASS (`npm run lint` là tsc --noEmit).
- Production build, check:public-runtime và git diff --check: PASS.
- Journey: 14 theme/viewport combinations, 320/375/390/430/768/1024/1440px, không overflow; summary ≥44px, keyboard disclosure, reduced motion, theme heading màu theo token: PASS.
- Evidence Hub regression: 42 tổ hợp case/theme/viewport, focus trap, safe CTA, dismissal và scroll restoration: PASS (`evidence-hub/browser.json`).
- Mobile regression: 7 widths, tools/demo wallet/on-chain wallet status; pagination 0/1/20/21/41, resize, touch, focus, demo wallet actions: PASS (`mobile/browser.json`). Fixtures chỉ mô phỏng reads; không broadcast transaction.
- Native navigation/refund content được kiểm tra qua browser và tests; không chạy audit WCAG tự động toàn site.
- Screenshots: `journey-{light,dark}-{width}-top.png`, full-page tương ứng; `legacy-project-390.png`, `nested-evidence-390.png`; regression ở evidence-hub/ và mobile/.

## K. Giới hạn

Chỉ có Chromium installed, không có WebKit/iPhone thật. Browser QA chặn external RPC/IPFS để cô lập điều hướng; không xác nhận gateway luôn truy cập được. Dữ liệu B là archived verified evidence, không tái xác nhận số dư hiện tại. Warning duplicate sidebar key /sepolia, bundle >500KB và test log thử kết nối local port 3000 là các cảnh báo hiện có; tất cả test assertions pass.

## L. Git safety

Branch ux/homepage-storytelling-2026-10-12; HEAD 3dee01c7547d85494a6d08f14e54c217b662c46d; main vẫn bcad25f9241cdc6f30d6a6a329a0eaf855937ff8. Working tree vẫn dirty; không commit, push, merge, reset hoặc deploy. Không đổi contracts, blockchain transaction logic, credentials/env hoặc production. Preview f494c16b trước đó không chứa thay đổi journey/navigation mới này.

## M. Verdict và first-time review

Demo UX: PASS trên Chromium local; Navigation UX: PASS trên Chromium local; Overall: PARTIAL cho acceptance trên iPhone Safari chưa thực hiện.

Loại ví dụ/token và mục đích hiện ở hero; journey một dự án xuyên suốt; release/withdraw/refund phân biệt rõ; kỹ thuật được mở dần; Back đi theo entry vừa xem và vị trí được phục hồi trong các case đã kiểm tra. Hai theme và mobile/desktop đã review. Cần chủ dự án xác nhận trên iPhone Safari sau một lượt deploy riêng được cho phép.
