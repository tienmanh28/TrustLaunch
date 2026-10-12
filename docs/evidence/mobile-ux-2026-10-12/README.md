# TrustLaunch — Mobile UX bugfix & regression audit

Ngày 12/10/2026. Worktree: `.worktrees/homepage-storytelling-2026-10-12`.

## A. ROOT CAUSE

- Pagination thực tế nằm tại `SepoliaProjectsPage`, không phải preview `HomeProjectDiscovery` của homepage ở HEAD hiện tại. Preview homepage chỉ hiển thị tối đa ba dự án và liên kết “Xem tất cả”. Directory đọc `page.total` từ Registry, phân trang 20 ID theo `start` (bigint). Hai nút được render vô điều kiện; khi total <= 20, cả hai cùng disabled. Không có filter hoặc query URL cho pagination trong implementation này. Total là tổng Registry, không phải số card đã enrich được. Snapshot lịch sử có thể xuất hiện trước kết quả live.
- Screenshot đầu là menu **Công cụ testnet**, dù mô tả gọi là wallet dropdown. Menu này `position:absolute; right:0; width:235px` neo vào trigger nằm bên trái nhóm controls; DOM ở 390px cho `left=-62.90625px`, `right=172.09375px`. Menu ví demo rộng 288px cũng chỉ neo phải, không collision handling; DOM 320px cho left=-22px, right=266px. Menu trạng thái ví on-chain có max-width nhưng thiếu collision handling theo vị trí trigger. Không có thư viện popover positioning trong dependencies.
- Trong browser verification phát hiện class `duration-150` trên menu demo làm browser nội suy `right/top` trong quá trình correction (transition mặc định all), dẫn tới panel tạm tràn. Bỏ animation classes không có primitive animation hoàn chỉnh này để positioning ổn định ngay khi mở.

## B. IMPLEMENTATION

Files thay đổi/thêm:

- `frontend/src/pages/SepoliaProjectsPage/SepoliaProjectsPage.tsx`: chỉ render nav khi total > 20, không để wrapper trống; hiển thị “Trang N / M”; khóa nút trong loading; clamp start về trang hợp lệ sau discovery đã resolve. Không clamp theo snapshot tạm thời trước live result.
- `frontend/src/pages/SepoliaProjectsPage/SepoliaProjectsPage.interactions.test.tsx`: mở rộng regression tests.
- `frontend/src/components/layout/useBoundedPopover.ts`: hook dùng DOM rect, visualViewport, ResizeObserver, resize/scroll listeners chỉ khi mở; ưu tiên neo phải, dịch khi collision, giới hạn chiều rộng/chiều cao, tính safe-area. Giữ absolute positioning trong stacking context hiện tại, không thêm portal hoặc dependency.
- `frontend/src/components/layout/HeaderPopovers.tsx`: dùng hook cho hai disclosure hiện có.
- `frontend/src/components/layout/Header.tsx`: dùng cùng hook cho ví demo; pointerdown hỗ trợ dismiss bằng touch; Escape trả focus về trigger chỉ khi menu demo đang mở; bỏ transition vị trí ngoài ý muốn.
- `frontend/src/guided-ux.css`: internal scrolling, wrapping, overscroll containment, safe-area tokens, SVG không bị co.
- `frontend/scripts/mobile-ux-regression.cjs`: browser regression có dữ liệu fixture chỉ đọc, DOM measurements và screenshots.
- `docs/evidence/mobile-ux-2026-10-12/`: logs, screenshots, báo cáo.

Conditional rendering sửa đúng điều kiện tồn tại của UI, giữ phân trang khi Registry tăng. Hook dùng một implementation cho ba panel; không che overflow toàn trang, không thu nhỏ chữ, không hardcode offset theo breakpoint, không sửa business logic.

## C. VERIFICATION

- Focused tests: **15/15 PASS** (14 pagination + 1 existing shared-popover interaction test).
- Pagination: 0, 1, 20, 21, 41 dự án; trang đầu/giữa/cuối; next/previous; count giảm còn 0/1/20/21; pending historical snapshot không reset live page; lỗi không render controls vô nghĩa. Không có filter UI để test riêng: count shrink được test qua refresh bất đồng bộ.
- Full frontend suite: **963/963 PASS, 87 files**. Lần chạy sandbox đầu tiên fail 5 test timezone do `spawnSync bun EPERM`; rerun ngoài sandbox PASS. Một số expected error logs vẫn được tests in ra, không có failing tests.
- Typecheck `tsc --noEmit`: PASS. `npm run lint`: PASS; script lint của repo chính là `tsc --noEmit`, không có ESLint riêng. `npm run build`: PASS; warning kích thước chunk của build còn tồn tại, không phải lỗi.
- Chromium: 320, 375, 390, 430, 768, 1024, 1440px; ba menu; actual boundingClientRect với tolerance 0.5px và margin 16px; không horizontal page overflow; labels/actions không có horizontal clipping. Wallet 320px sau sửa: left=16, right=304.
- Browser actions: connected/disconnected/reconnect; địa chỉ đầy đủ 42 ký tự được truncate ở trigger/panel; copy, faucet, simulated network toggle, disconnect; Escape/focus return, Enter/Tab, outside touch, repeated opening, resize khi mở, viewport 320x300 với internal scroll, route navigation dismiss.
- Browser pagination: 0/1/20/21/41 items; chuyển qua ba trang 20/20/1; refresh từ trang cuối xuống một item tự trả về trang hợp lệ; một trang không còn pagination-only spacing. Homepage/nav và footer được xem trong screenshots.
- Evidence: `focused.txt`, `tests.txt`, `typecheck.txt`, `lint.txt`, `build.txt`, `browser.txt`, `browser.json`, `before-*.png`, `after-wallet-*.png`, `after-tools-*.png`, `after-single-page-*.png`.
- Baseline screenshots/measurements tái hiện **positioning trước sửa bằng cách tắt hook qua browser route**, không thay đổi source hoặc checkout HEAD; không phải chụp production hay real device. Dữ liệu discovery trong browser là fixture; card/layout/provider UI vẫn là components thật. Không gửi blockchain transactions.

Chạy browser script từ frontend với Playwright được cài sẵn:

```bash
PLAYWRIGHT_MODULE=/path/to/playwright SMOKE_ORIGIN=http://localhost:4312 node scripts/mobile-ux-regression.cjs
```

Máy kiểm tra dùng Playwright có sẵn trong sibling worktree `.sitewide-qa/node_modules/playwright`, Chromium cache, và `LD_LIBRARY_PATH` tới `.sitewide-qa/browser-libs/root/usr/lib/x86_64-linux-gnu`; không thêm dependencies vào project. Dev server được mở tại port 4312 và đã dừng sau verification.

## D. REGRESSION ANALYSIS

HeaderPopover được dùng chung bởi testnet tools và on-chain wallet status; cả hai đã được kiểm tra với hook. Giữ native details/summary, ARIA và keyboard focus order; không giả lập ARIA menu đòi hỏi arrow-key interaction. Wallet demo callbacks và on-chain connection/provider logic giữ nguyên. Không thay đổi routes, blockchain readers/writers, contracts, secrets hoặc homepage storytelling.

Dev server có ghi nhận React warning về duplicate navigation key `/sepolia`; không nằm trong files sửa của task và không gây failing assertion. Build còn warning chunk size đã nêu.

WebKit/Safari không được cài trong môi trường này; **chưa xác minh iOS Safari hoặc thiết bị thật**. VisualViewport/safe-area code được thực thi trên Chromium, chưa được kiểm tra với bàn phím iOS thật/notch thật. Blockchain live availability và ví extension thật không nằm trong browser fixture run này; regression unit suite vẫn chạy các wallet/session tests hiện có.

## E. GIT SAFETY

- Branch: `ux/homepage-storytelling-2026-10-12`.
- HEAD: `3dee01c7547d85494a6d08f14e54c217b662c46d` (không đổi).
- Target worktree sạch trước task; hiện có 5 tracked files modified, 2 source/script files mới và evidence directory. Root worktree có nhiều thay đổi có sẵn; không sửa hoặc xóa chúng.
- Main reference: `bcad25f9241cdc6f30d6a6a329a0eaf855937ff8`; không checkout/sửa main.
- `git diff --check`: PASS. Diff chỉ gồm UI, UI regression tests và evidence nêu trên. Contracts/business logic không thay đổi.
- Không merge, commit, push hoặc production deployment. Tất cả thay đổi để lại trong target worktree cho owner review.

## F. FINAL VERDICT

- DEFECT A: **PASS**.
- DEFECT B: **PASS** trên Chromium với các viewport đã yêu cầu.
- OVERALL: **PASS** trong phạm vi đã kiểm tra; Safari/WebKit/real-device chưa xác minh.
