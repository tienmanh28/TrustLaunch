# TrustLaunch — Visual fidelity, 08/10/2026

Chuẩn đối chiếu là hai ảnh người dùng đính kèm trong cuộc trò chuyện: desktop là chuẩn thiết kế chính, collage responsive là tham khảo cho các trang và màn hình nhỏ. Đã đối chiếu trực quan, không tuyên bố pixel-perfect hoặc điểm số pixel-diff với file mockup.

## Thay đổi

- Sidebar Dark Navy, workspace Glass Blue sáng, Chrome Violet `#5F2CFF`. Palette, kích thước shell, bo góc, khoảng cách và shadow dùng chung trong `frontend/src/visual-fidelity.css`; không thêm package font hoặc thay logo.
- Desktop có hero gọn, hình khối kính với shield, cột thông tin bên phải, thẻ chào mừng tím nhạt và khối dự án ngay dưới hero. Giảm cỡ chữ, padding và khoảng trống quá lớn so với baseline.
- Trang chủ hiển thị dự án thật từ Registry qua các API chỉ đọc hiện có. Chỉ hiển thị tiến độ hoặc metadata khi được xác minh; trạng thái lịch sử, chưa xác minh, lỗi và rỗng đều có thông báo. Không lấy tên, số liệu, funding hay địa chỉ ví từ mockup.
- Các dự án demo cũ vẫn nằm trong khu vực có nhãn Demo Mode. Không dùng số liệu demo làm thống kê nền tảng.
- Wizard giữ các bước, trường, validation và handler cũ; đổi thành hàng bước tròn và card nhập liệu trắng. Hướng dẫn chào mừng giữ nguyên hành vi lần đầu, đóng/mở lại và lưu preference, được đặt vào cột phải bằng portal.
- Thẻ discovery có artwork hình học từ hệ thống visual có sẵn, nút violet và thông tin kỹ thuật cũ. Header mobile dùng icon cho công cụ testnet với nhãn truy cập; địa chỉ ví không xuống dòng. Drawer vẫn hoạt động tại breakpoint cũ.

## So sánh trước/sau

[Mở gallery so sánh](evidence/visual-fidelity-2026-10-08/comparison.html). Gallery đặt ảnh trước/sau cạnh nhau; khung preview lấy phần đầu ảnh, liên kết mở screenshot toàn trang.

| Kích thước | Trước | Sau |
| --- | --- | --- |
| 1440px | [Trang chủ](evidence/visual-fidelity-2026-10-08/before/1440-home.png) | [Trang chủ](evidence/visual-fidelity-2026-10-08/after/1440-home.png) |
| 768px | [Trang chủ](evidence/visual-fidelity-2026-10-08/before/768-home.png) | [Trang chủ](evidence/visual-fidelity-2026-10-08/after/768-home.png) |
| 375px | [Trang chủ](evidence/visual-fidelity-2026-10-08/before/375-home.png) | [Trang chủ](evidence/visual-fidelity-2026-10-08/after/375-home.png) |

Baseline chụp trước khi sửa: 35 trạng thái. Bộ sau gồm 38 trạng thái, mỗi trạng thái có ảnh toàn trang và ảnh viewport: home, discovery demo/on-chain, my projects, reviewer, create, bước review, chi tiết demo, chi tiết dự án on-chain thực, onboarding, tools mở, hover/focus và drawer tablet/mobile.

## Đối chiếu và các sửa tiếp theo

| Hạng mục | Kết quả / điều chỉnh |
| --- | --- |
| Header và sidebar | Chiều rộng sidebar desktop 252px, header 78px; giữ logo thật, active navy/violet, vị trí “Cách hoạt động” trong menu chính. Mobile sửa lỗi địa chỉ ví bị xuống dòng và thu gọn tools thành icon. |
| Hero | Từ headline rất lớn và hero cao sang tiêu đề hai dòng trên desktop, khối kính violet, CTA gọn và nền xanh sáng theo ảnh chính. Mobile giảm chiều cao artwork để tiết kiệm không gian. |
| Cards | Border xanh nhạt, radius 14px, shadow nhẹ, artwork và nút violet; sau lượt đầu sửa grid để một dự án thực không để trống hai ô bên cạnh. |
| Typography / spacing | Giữ Space Grotesk và JetBrains Mono có sẵn; điều chỉnh thang tiêu đề và các nhãn trong token chung. Các nội dung giải thích cần thiết vẫn truy cập được. |
| Interaction | Kiểm tra bật/tắt Hướng dẫn/Nâng cao, mở/đóng onboarding và tools, focus ring, Escape đóng drawer, bước review của wizard. Không bấm nút gửi hoặc tạo transaction. |
| Tablet / mobile | Sidebar đổi thành drawer, home chuyển một cột, card và form không tràn ngang; giữ các trường và CTA đọc được tại 375px. |

## Khác biệt có chủ đích

1. Registry thực có một dự án trong lượt chụp, vì vậy không dựng ba dự án hoặc nhân bản thẻ như mockup. Metadata chưa xác minh dùng Project ID thật; không tự đặt tên hay hình chụp dự án.
2. Cột phải dùng thông tin mạng/escrow/reviewer và các liên kết hữu ích. Không hiển thị `28`, `1.42M USDC`, `1.2K`, `21` hoặc các activity hư cấu trong ảnh.
3. My projects và reviewer chụp ở trạng thái công khai/chưa kết nối ví. Không dựng số dư, nhiệm vụ hoặc portfolio để giống mockup. Ví ở các trang Demo Mode là mô phỏng có sẵn, không phải bằng chứng số dư on-chain.
4. Giữ Nghiên cứu kinh doanh, Demo/Testnet, Hướng dẫn/Nâng cao và thông tin về giao thức. Các điều khiển này khiến sidebar và khoảng cách trước hero khác đôi chút với mockup.
5. Artwork là SVG trong hệ thống visual của repo; không thay logo hoặc dùng hình quảng bá/ảnh dự án giả. Độ bóng của hình khối không hoàn toàn giống bitmap trong mockup.
6. Discovery on-chain giữ refresh, phân trang và disclosure hiện có; không sao chép các bộ lọc của màn hình demo thành điều khiển không hoạt động.
7. Cột phụ xuống dưới nội dung ở màn hình nhỏ. Các mô tả giao thức và footer được giữ, nên screenshot toàn trang dài hơn collage tham khảo.

## Xác minh

- TypeScript: [log](evidence/visual-fidelity-2026-10-08/typecheck.txt).
- Production build local: [log](evidence/visual-fidelity-2026-10-08/build.txt).
- Hồi quy frontend: **54 files, 535 tests PASS**, gồm 4 test mới kiểm tra dữ liệu trang chủ: không dựng metadata/funding khi xác minh lỗi, nhãn snapshot, lỗi discovery không thay bằng demo, và snapshot đến muộn không ghi đè dữ liệu live. [Log](evidence/visual-fidelity-2026-10-08/regression-tests.txt).
- Indexer: **7 tests PASS**. [Log](evidence/visual-fidelity-2026-10-08/indexer-tests.txt).
- Browser: **38 trạng thái không tràn ngang, 8 kiểm tra interaction PASS, 0 lỗi JavaScript, 0 yêu cầu bị chặn** tại 1440/768/375px. [Kết quả từng screenshot và interaction](evidence/visual-fidelity-2026-10-08/after/results.json). Script chặn RPC thay đổi trạng thái, POST ngoài RPC chỉ đọc và provider requests ngoài kiểm tra tài khoản/mạng; không có thao tác gửi hay ký được thực hiện.
- **107 tệp** blockchain, wallet, indexer, pinning, mocks, contracts Solidity, router và ProjectContext không thay đổi so với checksum đầu nhiệm vụ, không so với HEAD vốn có thay đổi trước đó. [Audit](evidence/visual-fidelity-2026-10-08/logic-preservation.json).

Không deploy production, không gửi transaction, không yêu cầu ký ví. Các đọc on-chain/IPFS phụ thuộc mạng; UI giữ thông báo chưa xác minh khi nguồn không khả dụng. Build local không phải bằng chứng production đã cập nhật.

Preview local: `http://127.0.0.1:3012/`. Chạy lại bằng chứng: `cd frontend && node scripts/visual-fidelity-browser.cjs after`; script dùng Playwright/Chromium đã có trong `/tmp/trustlaunch-project-c-browser`.
