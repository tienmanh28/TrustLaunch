# Phase 2 — tích hợp read model vào ứng dụng, 2026-09-27

**Milestone local: PASS cho API/discovery/activity và fallback tự động; Phase 2 chưa PASS.**

## Ranh giới dữ liệu

- **Registry/escrow trên chain:** danh tính chuẩn, địa chỉ escrow, token, điều khoản, trạng thái, số dư, quyền rút/hoàn. Direct link đến một project luôn xác minh `getProject`, ánh xạ escrow hai chiều và token bằng RPC ở cùng snapshot block. Escrow page tiếp tục đọc tài chính trực tiếp từ contract.
- **Event:** nguồn để tái dựng lịch sử. Event không tự chứa mọi storage value hiện tại; indexer chỉ ghi những event đã đọc.
- **SQLite/API:** danh sách project, creator, escrow và activity nhanh. Mỗi response có `schemaVersion`, chain ID, địa chỉ Registry và block đã index. API localhost chỉ đọc, không giữ ví hoặc private key.
- **Frontend:** dùng projection cho discovery nếu identity và tổng project khớp Registry RPC. Nếu indexer không có/chậm/sai chain, đọc danh sách trực tiếp từ Registry. Nếu RPC lỗi nhưng indexer có dữ liệu, hiển thị danh sách với nhãn *chưa xác minh*; trang chi tiết vẫn cần RPC. Activity từ indexer là bản sao phụ, có cảnh báo khi block index thấp hơn snapshot chain; lịch sử escrow RPC vẫn hiện bên dưới.

## Bằng chứng chạy

- Vite dev same-origin proxy `/api/indexer/projects` trả cùng JSON từ API localhost. API đọc database Anvil đã replay: `GET /api/indexer/projects` trả 2 project. Activity của project A có `ProjectCreated` và `ContributionReceived(100000000)`; project B chỉ có `ProjectCreated`. Không có dữ liệu contribution lẫn sang B.
- 5 frontend integration tests cho identity/count khớp, indexer offline, sai chain, chậm, RPC lỗi, cả hai lỗi và activity sai project. Mỗi nhánh có kết quả nguồn dữ liệu/tình trạng xác minh rõ ràng.
- `bun run lint`, `bun run test` (37/37), `bun run test:indexer` (2/2), `bun run build` PASS. Phase 1 Foundry source không đổi trong milestone này.
- Browser với indexer API đang chạy **chưa được quan sát**; đây không phải browser acceptance. API hiện yêu cầu chạy reindex định kỳ/thủ công và deploy server riêng cho production.

## Acceptance Phase 2

| Tiêu chí ROADMAP | Bằng chứng hiện tại | Trạng thái |
|---|---|---|
| Tạo hai project, tìm từ event | Anvil smoke tạo hai; indexer/API hiển thị hai | Local PASS; browser create còn mở |
| Trùng ID/tham số sai bị từ chối | Contract/Anvil test hiện có | Local PASS |
| Kế toán hai project độc lập | Anvil smoke; API activity tách project | Local PASS |
| Xóa DB và replay cho cùng projection | Hai SQLite mới giống ba bảng; re-run không trùng | Local PASS |
| Direct link đúng sau refresh | RPC gateway test và ảnh browser cũ của detail; read-model integration mới chưa có ảnh browser | Chưa đóng |
| Mock data tách On-chain Mode | Route/config riêng; browser evidence trước đó | Cần đối chiếu final |

**Tiếp theo:** metadata hosting/verification và browser create trên Anvil là dependency để nghiệm thu trọn luồng. Public Registry deployment và end-to-end create → fund → submit → settle vẫn mở. Không mở Phase 3.
