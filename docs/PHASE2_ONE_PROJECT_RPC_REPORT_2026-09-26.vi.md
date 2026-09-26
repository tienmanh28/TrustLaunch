# Kiểm tra một dự án trên Anvil bằng account phát triển — 2026-09-26

**Phạm vi:** Người dùng cho phép agent thực hiện các bước thay mình. Phiên Codex truy cập được Anvil RPC và Vite localhost nhưng không có công cụ điều khiển tab trình duyệt hoặc MetaMask. Vì vậy agent tạo **đúng một dự án** bằng account phát triển Anvil đã mở khóa qua RPC. Đây là kiểm tra giao dịch, metadata và gateway; **không phải** bằng chứng bấm form/ký ví trên trình duyệt.

## Bằng chứng

- Trước giao dịch: Anvil chain `31337`, block `2`, Registry `0xe7f1725e7734ce288f8367e1bb143e90bb3f0512` có `projectCount = 0`; ảnh của người dùng hiển thị danh sách rỗng tại snapshot block `2`.
- Metadata được ghi tại `frontend/public/local-metadata/browser-one-metadata-v1.json` (Git bỏ qua), Vite trả JSON `200`, byte đúng với bản hash trước giao dịch.
- Giao dịch `createProject` được mô phỏng trước và mined thành công: `0x71964f061810e6bd2a8ce5f2ab64778fd9e02d0a20b6e75ed091c03b36b06398`.
- Project ID `0xa674232c69da764f9a16e6c2371b2269da00a396f6255dac373a1a4077d02ab8`; escrow `0xCafac3dD18aC6c6e92c921884f9E4176737C052c`; metadata hash `0xd83ac307ee3e94d0230592d1287a3ca24aa58ee8908197c8ad1eeffd0ad69e9f`.
- Frontend RegistryGateway đọc danh sách có **đúng một ID**, đọc project/escrow và xác minh metadata cùng hai tiêu chí milestone khớp commit on-chain.
- `cast call` sau giao dịch: `totalContributed = 0`, `projectState = 0` (`Funding`). Direct route `/sepolia/projects/0xa674232c69da764f9a16e6c2371b2269da00a396f6255dac373a1a4077d02ab8` trả HTTP `200`; chưa có ảnh browser của route này.

Lần chạy đầu của script dừng trước transaction vì Vite tạm trả HTML fallback khi file metadata vừa được ghi. Sau khi Vite phục vụ JSON, chạy lại đạt. Script đã được sửa để chờ URL trả `application/json` trước khi so byte. Không có giao dịch ở lần chạy đầu.

## Trạng thái nghiệm thu

**PASS:** RPC create, receipt, Registry, metadata exact bytes, escrow ban đầu, direct route HTTP.

**CHƯA KIỂM TRA:** browser form, ví trình duyệt ký, trạng thái sau Reload trong browser. Dự án này đã tồn tại; không gửi lại slug `browser-one`. Nếu người dùng mở direct URL, đó là phép kiểm tra đọc duy nhất còn hữu ích trên chain này. Để nghiệm thu thao tác form thật, cần một chain Anvil mới và ví phát triển trong trình duyệt.
