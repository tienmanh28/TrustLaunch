# Phase 2 — checkpoint indexer sự kiện, 2026-09-27

**Trạng thái: milestone replay Anvil PASS; Phase 2 chưa nghiệm thu.**

## Vấn đề và thiết kế

Registry là nguồn sự thật về danh tính dự án. Event `ProjectCreated` công bố project ID, creator, escrow và cam kết metadata. Indexer đọc log theo từng khoảng block 500, ghi vào SQLite, rồi đọc log của các escrow đã biết để tạo dòng hoạt động theo dự án. Database chỉ là bản sao để tìm kiếm/hiển thị; tiền và quyền vẫn do contract giữ.

Mỗi database gắn `schemaVersion = 1`, chain ID và địa chỉ Registry. Cursor lưu block number và block hash. Lần chạy sau kiểm tra hash cũ trước khi nối tiếp; nếu chain đổi lịch sử thì dừng và yêu cầu dựng database mới. Một trang log và cursor được ghi trong cùng một SQLite transaction. Khóa `(tx_hash, log_index)` và `project_id` ngăn bản ghi trùng khi replay. Có thể xóa database và chạy `reindex:registry` từ deployment block để dựng lại.

## Cách chạy

Từ `frontend/`, đặt `INDEX_RPC_URL`, `INDEX_CHAIN_ID`, `INDEX_REGISTRY_ADDRESS`, `INDEX_DEPLOYMENT_BLOCK`, và tùy chọn `INDEX_DB_PATH`, rồi chạy `bun run reindex:registry`. Chỉ dùng RPC đọc; lệnh không ký giao dịch. Dùng một đường dẫn database mới khi muốn thử replay từ đầu. Không đưa URL RPC có secret vào tài liệu hoặc ảnh chụp.

## Bằng chứng hiện tại

- `bun run test:indexer`: 2 test PASS với event ABI-encoded: replay lặp và database mới cho projection giống nhau; database sai chain và hash cursor xung đột bị từ chối.
- `bun run lint` và `bun run build`: PASS sau thay đổi.
- Anvil smoke tạo hai project độc lập và một contribution 100 mUSDC vào project A. `reindex:registry` chạy hai lần vào hai database SQLite mới từ Registry deployment block 2 đến head block 7. Mỗi database có 2 project và 3 activity row (hai `ProjectCreated`, một `ContributionReceived`); so sánh đầy đủ ba bảng `projects`, `activity`, `index_meta` cho kết quả giống hệt. Chạy lại trên database thứ nhất từ cursor block 7 vẫn cho 2 project/3 activity, không ghi trùng. Đây là PASS của replay/idempotency **trên local Anvil**, chưa phải Sepolia deployment.
- Frontend vẫn đọc Registry trực tiếp từ RPC; chưa dùng projection SQLite. Đây là milestone hạ tầng trước bước integration.

## Bước tiếp theo

Nối read model vào frontend hoặc một dịch vụ API, giữ RPC verification cho số dư quan trọng. Thêm kiểm tra reorg/replay khi chain đổi lịch sử. Browser create form, metadata hosting, end-to-end và public deployment vẫn cần nghiệm thu riêng.
