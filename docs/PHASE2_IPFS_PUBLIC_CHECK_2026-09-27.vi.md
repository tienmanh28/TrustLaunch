# Phase 2 — kiểm tra hai CID IPFS public

**Kết quả mới: public exact-byte verification PASS với ánh xạ A/B đã được người dùng xác nhận.** Tin nhắn CID ban đầu đảo nhãn; người dùng sau đó xác nhận ánh xạ theo tên file Pinata. Public retrieval chứng minh availability tại thời điểm kiểm tra; không chứng minh dữ liệu sẽ được giữ vĩnh viễn. Không đổi Phase 2 acceptance state và không broadcast giao dịch.

Người dùng báo Pinata Public, nhãn A `305 B` và B `293 B`, đồng thời cung cấp hai CID. [Ảnh Pinata project A](./metadata/phase2-sepolia/Screenshot%202026-09-27%20200531.png) xuất hiện trong workspace cho thấy `project-a-v1.json`, `305 B` và CID rút gọn kết thúc `cgkt4`, phù hợp với CID được ghi nhãn B trong tin nhắn; ảnh này chưa hiển thị project B hoặc trạng thái `Pinned`. Kiểm tra trực tiếp qua `gateway.pinata.cloud` và gateway độc lập `ipfs.filebase.io` đều trả HTTP 200 cho từng CID. `ipfs.io` trả HTTP 429 và `dweb.link` trả HTTP 403 trong môi trường kiểm tra; không tính hai gateway đó là PASS. Cả hai gateway trả dữ liệu thành công đều khớp exact bytes với file canonical local, nhưng **CID được gán nhãn A chứa file B, CID được gán nhãn B chứa file A**.

| CID theo nhãn người dùng | Kết quả HTTP trên Pinata và Filebase | File khớp exact bytes | Kích thước | Keccak-256 |
| --- | --- | --- | ---: | --- |
| A: `bafkreiayzkcpz75hzqjzqs75h6auhnbfjflhg4uhcq6mkroy4en3zy3iri` | 200 / 200 | `project-b-v1.json` | 293 | `0xf80f1d763481f59bbc1b3006a8d45339b20e14cb3f1ee2d61950d4872dad6cdd` |
| B: `bafkreihmzvxabqu5mfv2xz32mrpfu644famalzfiebuej6oigrmegcgkt4` | 200 / 200 | `project-a-v1.json` | 305 | `0x66fd9e5920dfc3dd1b7e74e2926f68b7499cc002ba9fcaf90dcf3be2f20f3080` |

Hai chuỗi là CIDv1 Base32, phần multicodec/multihash giải mã thành `01 55 12 20` (CIDv1, `raw`, SHA2-256, 32 byte). Digest trong từng CID bằng SHA-256 của toàn bộ response body. Vì vậy đây là CID của **file raw**, không phải CID của directory có đường dẫn con. Keccak-256 trong bảng là commitment ứng dụng, khác SHA-256 multihash trong CID.

Ánh xạ theo **nội dung đã xác minh và tên file Pinata được người dùng xác nhận**:

- Project A: `ipfs://bafkreihmzvxabqu5mfv2xz32mrpfu644famalzfiebuej6oigrmegcgkt4`.
- Project B: `ipfs://bafkreiayzkcpz75hzqjzqs75h6auhnbfjflhg4uhcq6mkroy4en3zy3iri`.

Registry sẽ lưu URI dạng `ipfs://<file-CID>` cùng Keccak-256 của exact JSON bytes tương ứng, không lưu URL gateway hoặc directory path. Sau xác nhận mapping, chạy lại verifier chính thức với hai CID: cả hai trả `PUBLIC_BYTES_VERIFIED_ON_TWO_GATEWAYS` trên Pinata và Filebase, đúng 305/293 byte và hash kỳ vọng. Frontend và script verifier được cập nhật dùng hai gateway này sau khi `ipfs.io` trả 429 và `dweb.link` trả 403 ở môi trường kiểm tra; frontend vẫn giữ hai gateway cũ làm fallback sau. `bun run test` 54/54, lint, typecheck script và build PASS.

Pinata Public UI người dùng quan sát có hai file, CID và kích thước tương ứng nhưng không có trường `Pinned`. [Tài liệu Pinata về Public Files list](https://docs.pinata.cloud/sdk/files/public/list) mô tả list này là danh sách file được pin vào tài khoản và không liệt kê một thuộc tính `status`/`Pinned` trong response; [tài liệu List & Query Files](https://docs.pinata.cloud/files/listing-files) cũng hiển thị `name`, `cid`, `size` chứ không có trường đó. Vì vậy không yêu cầu người dùng tìm một nhãn UI không được giao diện/tài liệu cung cấp. Bằng chứng cụ thể là xác nhận Public list của người dùng cộng với truy xuất exact bytes trên hai public gateway; không có xác minh độc lập về retention dài hạn hoặc trạng thái nội bộ của Pinata. Browser pre-sign fetch/hash và Sepolia E2E vẫn chưa thực hiện. Phase 2 tiếp tục PENDING.

Sepolia Registry read-only preflight sau checkpoint này PASS tại block `11793573`: chain `11155111`, deployer `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce`, token Phase 1 `0xB6e887c91aEE5bF543545ccdF2Df717844ECd609` (6 decimals), escrow/token relation và receipt/code hợp lệ. Balance `58,706,173,414,319,927 wei`; constructor estimate `3,029,303` gas; kế hoạch gas limit 130% `3,938,094`, gas price 2× snapshot `1,902,830,142 wei`, max cost `7,493,523,965,229,348 wei`, `value=0`. Đây là ước tính tại snapshot, phải đo lại ngay trước chữ ký. Foundry signer dry-run chưa chạy vì bước đó cần `PRIVATE_KEY` của đúng deployer; không đọc hoặc dùng secret từ `contracts/.env`. Không có Registry Sepolia transaction hoặc manifest.
