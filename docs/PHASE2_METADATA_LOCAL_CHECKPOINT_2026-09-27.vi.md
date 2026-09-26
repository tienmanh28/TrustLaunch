# Phase 2 — lưu metadata theo hash cho Anvil, 2026-09-27

**Milestone local PASS; Sepolia/public metadata hosting chưa nghiệm thu.**

Trước đây form chỉ cho tải file JSON để người dùng tự đưa lên HTTPS/IPFS. Trên Anvil, form hiện có nút lưu đúng byte JSON vào dịch vụ local, lấy URI, tải lại từ URI và so Keccak-256 trước khi cho giao dịch tạo dự án. Nếu người dùng sửa title, mô tả hoặc tiêu chí sau upload, bước submit tính lại hash và sẽ từ chối URI cũ. Metadata không giữ tiền; `metadataHash` trên Registry chỉ cam kết rằng byte đọc sau này giống byte creator đã ký.

Dịch vụ dùng `METADATA_DIR`, lưu file theo hash và không ghi đè nội dung khác. Nó từ chối JSON sai schema, file quá 64 KiB và file bị thay đổi so với tên hash. API chỉ lắng nghe localhost; Vite chuyển tiếp `/api/metadata` từ cùng origin khi `INDEXER_API_TARGET` được cấu hình. Không đưa secret vào frontend.

**Bằng chứng:** 2 test metadata store PASS (đúng byte, upload trùng, malformed, oversized, tampered). HTTP POST → GET readback local PASS với file 135 byte và hash `0x445ac0fa125ae0b04eab135acd51a328513b7cc9d1875d10e890b6fe92588469`. POST/GET qua Vite same-origin proxy cũng PASS với hash `0x07c61b9d245f83acfac2d352dd8fa0a586d865c7506cb38724fe43dfa246606c`. Frontend typecheck, tổng 39/39 Vitest, 2/2 indexer Bun tests và build PASS sau thay đổi.

**Giới hạn:** Đây là hosting local để nghiệm thu browser Anvil. Chưa có endpoint HTTPS công khai, IPFS pinning, chống lạm dụng cho public upload, hoặc bằng chứng browser form đã dùng nút mới. Không ghi nhận acceptance Phase 2 public deployment hay end-to-end PASS.
