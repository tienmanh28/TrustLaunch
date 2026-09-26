# Phase 2 — một checkpoint browser Anvil cho create, metadata và read model

**Trạng thái:** Chưa có kết quả browser của form sau thay đổi indexer/metadata. Chỉ dùng Anvil local; không có giao dịch Sepolia. Trong phiên hiện tại agent đã khởi động Anvil/Registry rỗng/API/Vite tại `http://127.0.0.1:3002`, với database `/tmp/trustlaunch-browser-20260927-index.sqlite`; người dùng có thể bắt đầu trực tiếp ở nhóm test browser. Sau khi nhận hash giao dịch, agent sẽ chạy reindex và kiểm tra catch-up, không cần người dùng tự chạy lệnh terminal.

## Ta đang kiểm tra gì và vì sao cần browser?

Test tự động đã tạo hai project, hoàn tất một escrow, replay event và kiểm tra API. Nó chưa chứng minh ví trình duyệt thật nhận đúng đề nghị ký từ **form** và sau Reload trang mới vẫn giải quyết đúng Project ID. Test này kiểm tra nối từ form → ví phát triển → Registry → escrow mới → event → indexer/Registry RPC → trang chi tiết. Chỉ cần **một** giao dịch `createProject` trên Anvil do bạn ký. Không cần fund hay settle lại trong browser, vì integration Anvil đã kiểm tra phần đó.

## Chuẩn bị local

1. Khởi động Anvil sạch ở terminal A: `anvil --host 127.0.0.1 --port 18545 --chain-id 31337`. Chỉ dùng account/key **phát triển** do Anvil in; không dùng ví chứa tài sản thật. Giữ Anvil chạy trong cả checkpoint.
2. Terminal B, trong `contracts/`: `forge build`. Sau đó trong `frontend/`: `bun run setup:browser-anvil`. Kỳ vọng `status: ready`, `projectCount: 0`, block Registry `2`. Ghi token, Registry, creator và reviewer từ JSON.
3. Terminal C, trong `frontend/`, tạo database ban đầu rồi chạy API. Thay Registry address theo terminal B nếu khác:

   ```bash
   INDEX_RPC_URL=http://127.0.0.1:18545 INDEX_CHAIN_ID=31337 INDEX_REGISTRY_ADDRESS=0xe7f1725e7734ce288f8367e1bb143e90bb3f0512 INDEX_DEPLOYMENT_BLOCK=2 INDEX_DB_PATH=/tmp/trustlaunch-browser-index.sqlite bun run reindex:registry
   INDEX_CHAIN_ID=31337 INDEX_REGISTRY_ADDRESS=0xe7f1725e7734ce288f8367e1bb143e90bb3f0512 INDEX_DB_PATH=/tmp/trustlaunch-browser-index.sqlite METADATA_DIR=/tmp/trustlaunch-browser-metadata bun run serve:indexer
   ```

   Lệnh đầu chỉ đọc log; API chạy trên `127.0.0.1:8787` và giữ terminal C mở. Nếu dùng lại Anvil mới, xóa **đúng** database `/tmp/trustlaunch-browser-index.sqlite` cũ trước lệnh reindex để tránh identity/cursor cũ.
4. Terminal D, trong `frontend/`, thay token/Registry theo terminal B rồi chạy:

   ```bash
   env VITE_ONCHAIN_CHAIN_ID=31337 VITE_SEPOLIA_RPC_URL=http://127.0.0.1:18545 VITE_SEPOLIA_MOCK_USDC_ADDRESS=0x5fbdb2315678afecb367f032d93f642f64180aa3 VITE_SEPOLIA_REGISTRY_ADDRESS=0xe7f1725e7734ce288f8367e1bb143e90bb3f0512 VITE_SEPOLIA_REGISTRY_DEPLOYMENT_BLOCK=2 INDEXER_API_TARGET=http://127.0.0.1:8787 bun run dev -- --port 3002 --host 127.0.0.1
   ```

   Vite phải báo đúng cổng `3002`; nếu nó tự chọn cổng khác, dùng cổng được in ra.

## Nhóm test duy nhất: một dự án qua form

1. Trong ví thử nghiệm, chọn mạng Anvil chain ID `31337`, RPC `http://127.0.0.1:18545`, chọn account `creator` từ terminal B. Mở `http://127.0.0.1:3002/sepolia/projects`: kỳ vọng **Anvil local**, `0 dự án`, nguồn `Indexer + Registry`. Điều này chứng minh database ban đầu và Registry rỗng khớp nhau.
2. Bấm **Tạo dự án Anvil local**. Điền slug `browser-one`, title `Browser one`, mô tả `Nghiem thu form Anvil local`, reviewer từ terminal B, goal `1000`, milestone allocations `400` và `600`, tiêu chí `Ban giao bao cao 1` và `Ban giao bao cao 2`, review/retry `172800`/`259200`. Lấy ba deadline Unix seconds trong tương lai, tăng dần, ví dụ `date -u -d '+7 days' +%s`, `'+14 days'`, `'+21 days'`.
3. Bấm **Lưu metadata local và kiểm tra hash**. Kỳ vọng trường URI tự điền `http://127.0.0.1:3002/api/metadata/0x....json`; mở URI trong tab khác phải thấy đúng title/tiêu chí. Test này chứng minh API lưu đúng byte và form đọc lại hash; URI local chỉ dùng cho Anvil.
4. Bấm **Kiểm tra và tạo dự án**. Đọc màn xác nhận: chain `Anvil local (31337)`, creator/reviewer, goal, hai allocations, metadata URI/hash. Chỉ khi đúng mới xác nhận và ký **một giao dịch Anvil** trong ví. Kỳ vọng transaction `confirmed` và link Project ID. Nếu đã có hash nhưng UI chưa xác định receipt, giữ hash và **không ký lại** cùng slug.
5. Mở Project ID. Kỳ vọng escrow mới ở `Funding`, `0 / 1.000 mUSDC`, metadata/criteria báo khớp hash. Reload trang: ID, escrow, metadata và trạng thái vẫn như cũ. Đây là bằng chứng direct link đọc từ Registry/escrow, không phụ thuộc state tạm của form.
6. Quay về danh sách **trước khi chạy lại indexer**: kỳ vọng `1 dự án` với thông báo indexer đang đồng bộ và nguồn `Registry RPC`. Test này chứng minh fallback khi projection chậm. Sau đó ở terminal C khác (hoặc mở terminal E) chạy lại đúng lệnh `reindex:registry` của bước chuẩn bị, Reload danh sách: vẫn `1 dự án`, nguồn `Indexer + Registry`. Trang chi tiết lúc này có `ProjectCreated` trong **Hoạt động được index**. Nếu hoạt động ghi block cũ và có cảnh báo, gửi nguyên văn; không suy diễn protocol sai.

## Bằng chứng cần gửi một lần

- JSON `status: ready` của setup (địa chỉ, không cần development private key).
- Hash giao dịch tạo dự án, Project ID, escrow address.
- Ảnh trang chi tiết **sau Reload** có metadata đã xác minh và state `Funding`.
- Ảnh danh sách trước reindex (RPC fallback) và sau reindex (`Indexer + Registry`), cùng ảnh activity `ProjectCreated` nếu hiển thị.
- Mọi lỗi nguyên văn. Không gửi seed/private key.

**PASS chứng minh:** form đã đi qua ví thật trong browser, Registry tạo escrow độc lập, metadata commitment được xác minh sau Reload, và indexer có thể bắt kịp/fallback đúng. **FAIL giúp khoanh vùng:** không thấy URI → API/proxy; ví không ký → provider/network; có hash nhưng không có Project ID → receipt/event/gateway; direct link sai → Registry RPC/routing; danh sách không đổi sau reindex → cursor/API/read model. Bằng chứng này đóng gap browser create/direct link/reconstruction cục bộ, nhưng chưa đóng public Sepolia deployment hoặc toàn bộ Phase 2.
