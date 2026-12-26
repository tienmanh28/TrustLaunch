# Changelog

Số phiên bản theo Semantic Versioning, áp dụng cho cả repo, giống LiqSentry và GovVote:

- PATCH (1.0.x): sửa lỗi, tài liệu, giao diện, cập nhật thư viện; không thêm tính năng.
- MINOR (1.x.0): thêm tính năng, cái cũ vẫn chạy như trước.
- MAJOR (x.0.0): triển khai lại contract (địa chỉ mới), hoặc đổi API hay SDK làm mã đang dùng phải sửa.

Một bản có nhiều loại thay đổi thì lấy bậc cao nhất. Thay đổi mới ghi vào Unreleased; khi phát hành thì chuyển xuống dưới số phiên bản. Bản đã phát hành thì không sửa nội dung nữa: có lỗi thì ra bản mới.

## [Unreleased]

### Added

- Mã nguồn bản thử Phase 4 ở [contracts/phase4](./contracts/phase4/README.md), khớp bytecode đang chạy trên Sepolia. Phase 4 vẫn PARTIAL.
- Đặc tả v3 ở [docs/V3_SPEC.vi.md](./docs/V3_SPEC.vi.md) và mô phỏng kinh tế có seed cố định ở [contracts/simulation](./contracts/simulation/v3_economics.py). Owner duyệt đặc tả ngày 26/12/2026; mọi chỗ đổi sau đó nằm ở mục 13 của đặc tả.
- Sáu contract v3 ở [contracts/src/v3](./contracts/src/v3), kèm bộ test riêng và script deploy nháp chỉ chạy trên máy. **Chưa deploy.** Phiên AI độc lập đã review và tìm ra 7 phát hiện, không có mức High; đây không phải audit. Website và địa chỉ đang dùng vẫn là v2.
  - Người thẩm định được bốc ngẫu nhiên từ một nhóm có cọc, chủ dự án không còn tự chọn.
  - Mỗi quyết định duyệt hoặc từ chối có 3 ngày công khai để khiếu nại. Hội đồng 3 người, cũng bốc ngẫu nhiên, bỏ phiếu kín rồi mở phiếu.
  - Quyết định bị lật thì người thẩm định mất cọc. Phần thưởng 40 mUSDC trả cho người đã trả phí gọi hội đồng, và người này không được ngồi hội đồng của vụ đó.
  - Cọc xong hoặc nạp bù xong phải đủ 7 ngày mới rút được.
- Mã nguồn v3 đã đóng băng: CI so bytecode của cả sáu contract với [v3-bytecode.json](./contracts/deployments/v3-bytecode.json). Script deploy từ chối chạy nếu chain, token hoặc wrapper Chainlink khác [bảng đã ghim](./contracts/deployments/v3-dependencies.json).
- CI build, test và đo độ phủ nhánh của v3 trong job riêng; chạy Slither (có phát hiện mức High là đỏ) và chứng minh Halmos cho 3 ngày công khai.

### Changed

- `scripts/verify_vendor_pins.py` kiểm cả file Chainlink và `ReentrancyGuard` mới thêm. Bytecode của v2 và Phase 5 không đổi.

## [2.1.0] - 2026-12-26

Contract giữ nguyên như 2.0.0 (PR #28). Chi tiết ở [docs/releases/v2.1.0.md](./docs/releases/v2.1.0.md).

### Added

- Bản tiếng Anh cho cả website và Full DApp, kể cả lỗi, thông báo và nhãn cho trình đọc màn hình. Trang chọn theo `?lang=en` hoặc `?lang=vi`, rồi lựa chọn đã lưu, rồi ngôn ngữ trình duyệt. Nút đổi ngôn ngữ ở đầu trang giữ nguyên bước đang làm và chữ đã gõ.
- Tài liệu tiếng Anh: [kiến trúc](./docs/ARCHITECTURE.md) (có sơ đồ contract, đường đi của tiền, vòng đời dự án), [mô hình bảo mật](./docs/SECURITY_MODEL.md), [giới hạn đã biết](./docs/KNOWN_LIMITATIONS.md), [hướng dẫn phát triển](./docs/DEVELOPMENT.md).
- CI kiểm mọi link trong các file Markdown, kể cả link cố định tới commit cũ, và mở mọi trang bằng tiếng Anh để tìm chữ tiếng Việt còn sót.
- Trang "Dùng thử" gom mọi bản mô phỏng vào một chỗ.

### Changed

- Repo còn dưới 25 file Markdown (trước là 274). Báo cáo và bằng chứng cũ chuyển khỏi `main`; [docs/ARCHIVE.md](./docs/ARCHIVE.md) có link cố định tới từng file.
- Menu của website còn 6 mục (trước là 21 mục trong 4 nhóm). Các trang con thành tab trong từng mục, tối đa 2 lần bấm là tới. Mọi đường dẫn cũ vẫn mở được.
- Ô nhập tiền từ chối số đọc được theo hai cách, như `1.000` hay `1,000` (một nghìn hoặc một), và giải thích cách viết lại.
- Trang nhắc chủ dự án từ sớm là cần tìm người thẩm định độc lập, và nói rõ chain chỉ lưu dấu vân tay của lý do từ chối, không lưu lời. Người góp vốn đang chờ thấy hạn gây quỹ và điều gì xảy ra nếu không đủ vốn.
- Ảnh xem trước khi chia sẻ link dùng tiếng Anh.
- CI của frontend chia thành các job chạy song song, không bỏ kiểm tra nào. Các GitHub Actions chạy bằng Node 24 và vẫn ghim theo mã commit.

### Fixed

- Trang của một đề xuất không tồn tại nay có tiêu đề và link quay lại.
- Trên điện thoại, khi đã nối ví, nút menu không còn che nút trạng thái ví.
- Website công khai không còn hiện nút "Tạo dự án" mà nó không thực hiện được.
- Gõ lại số tiền thì lời báo lỗi cũ của ô đó biến mất.

### Security

- `happy-dom` lên bản 21; `bun audit` không còn báo lỗ hổng nào.
- `bun run dev` và `bun run dev:portfolio` chỉ nghe trên máy của bạn (`127.0.0.1`), không mở ra mạng nội bộ.

## [2.0.0] - 2026-12-25

Contract v2 được deploy ở địa chỉ mới trên Sepolia (PR #25). Chi tiết ở [docs/releases/v2.0.0.md](./docs/releases/v2.0.0.md).

### Added

- Chế độ Người mới, nay là mặc định: chọn vai, làm theo từng thẻ, xem trước nội dung ví sẽ hiện và tiền đang ở đâu sau mỗi bước.
- Bản mô phỏng ba luồng ngay trên website, không cần ví, có cả nhánh từ chối và hoàn tiền. Form nào phải gõ chữ cũng có nút điền sẵn ví dụ; bản ký thật không có nút này.
- Dự án demo v2 đã chạy tới trạng thái Completed trên Sepolia, kèm link 15 giao dịch chính. Khi RPC công cộng lỗi, trang hiện bản chụp dữ liệu có ghi nhãn.
- Contract v2 giới hạn thời gian gây quỹ, milestone và thẩm định.
- Tiêu đề, mô tả riêng cho từng trang chính và ảnh xem trước khi chia sẻ link.
- Giấy phép MIT (`LICENSE`) và `SECURITY.md`.
- Có trên website từ tháng 11/2026, nay mới được đánh số phiên bản: sandbox token, vesting và quản trị (Phase 5), huy hiệu `CredentialNFT` và sáu trang lab (Phase 6).

### Changed

- Địa chỉ contract mới, ghi trong [v2.json](./contracts/deployments/11155111/v2.json). Contract v1 vẫn nằm trên Sepolia; website đánh dấu là bản cũ và chặn góp vốn vào đó.
- Website là một ứng dụng duy nhất. Ba luồng mô phỏng thay cho demo cũ chạy trong trình duyệt; link cũ vẫn mở được.
- Các màn hình và thuật ngữ trước đây nằm ở chế độ Chuyên gia.

### Fixed

- G2-H1 (HIGH), ở contract v2: dự án góp đủ nhưng chưa đăng ký có thể bị khoá tiền. Contract v1 vẫn còn lỗi này.
- M1 (MEDIUM), ở contract v2: hạn của các milestone có thể quá sát nhau. Contract v1 vẫn còn lỗi này.
- Quay lại trang từ cửa sổ khác không còn khoá ô nhập, xoá chữ đang gõ hay đóng hộp xác nhận.
- Chỉ báo thành công khi có event của contract TrustLaunch, kể cả với ví gói lệnh (EIP-7702).
- Lý do thẩm định nạp được từ file, nên hash không lệch vì dấu xuống dòng ở cuối.
- Gỡ các gateway IPFS đã hỏng.

### Security

- Website gửi `Content-Security-Policy` (chỉ chạy script của chính trang, không cho nhúng vào trang khác), `X-Content-Type-Options`, `Referrer-Policy` và `Permissions-Policy`.
- Cập nhật thư viện: `bun audit` từ 24 lỗ hổng (1 critical, 10 high) còn 2 high, đều ở thư viện chỉ dùng cho unit test.

## [1.0.0] - 2026-11-05

Bản phát hành đầu tiên. Chi tiết ở [RELEASE_NOTES.md](https://github.com/tienmanh28/TrustLaunch/blob/8cf8bea22c5a82590543b77ea0ab3c945575e242/RELEASE_NOTES.md).

[Unreleased]: https://github.com/tienmanh28/TrustLaunch/compare/v2.1.0...main
[2.1.0]: https://github.com/tienmanh28/TrustLaunch/compare/v2.0.0...v2.1.0
[2.0.0]: https://github.com/tienmanh28/TrustLaunch/compare/v1.0.0...v2.0.0
[1.0.0]: https://github.com/tienmanh28/TrustLaunch/releases/tag/v1.0.0
