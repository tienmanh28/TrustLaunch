# Kiểm tra Phase 2 trong trình duyệt bằng Anvil local

> **Cập nhật 2026-09-27:** Dùng [checkpoint browser mới](./PHASE2_BROWSER_CHECKPOINT_2026-09-27.vi.md) để kiểm tra API indexer, fallback và metadata local. Các bước dưới đây là quy trình cũ trước integration.

**Mục đích:** Kiểm tra danh sách Registry, link theo project ID, dữ liệu escrow riêng và form tạo dự án mà không cần deploy Registry lên Sepolia. Anvil chain ID `31337` chỉ được bật trong Vite dev; trang phải hiện **Anvil local**. Các địa chỉ/giao dịch ở đây biến mất khi dừng hoặc khởi động lại Anvil.

## 1. Chuẩn bị ba terminal

Terminal A, từ repo:

```bash
cd contracts
anvil --host 127.0.0.1 --port 18545 --chain-id 31337
```

Giữ terminal này chạy. Anvil hiển thị các **development account/key**; chỉ dùng chúng trên mạng local, không nhập ví thật hoặc khóa của Sepolia vào Anvil. Nếu cổng 18545 đã bận, dừng tiến trình Anvil cũ trước khi bắt đầu để smoke test có chain mới từ block 0.

Terminal B:

```bash
cd frontend
bun run smoke:registry-anvil
```

Chỉ chạy một lần trên chain mới. Kết quả phải có `"status": "passed"`, `chainId: 31337`, hai project và các checks về metadata/escrow isolation. Ghi lại `token.address`, `registry.address`, `registry.blockNumber`, hai `projects[].id` và `projects[].escrow`. Nếu chạy lại trên chain đã có giao dịch, script từ chối vì yêu cầu block 0; hãy khởi động lại Anvil thay vì dùng địa chỉ cũ.

Terminal C, thay ba giá trị mẫu bằng giá trị vừa in ra nếu khác:

```bash
cd frontend
env \
  VITE_ONCHAIN_CHAIN_ID=31337 \
  VITE_SEPOLIA_RPC_URL=http://127.0.0.1:18545 \
  VITE_SEPOLIA_MOCK_USDC_ADDRESS=0x5fbdb2315678afecb367f032d93f642f64180aa3 \
  VITE_SEPOLIA_REGISTRY_ADDRESS=0xe7f1725e7734ce288f8367e1bb143e90bb3f0512 \
  VITE_SEPOLIA_REGISTRY_DEPLOYMENT_BLOCK=2 \
  bun run dev -- --port 3002 --host 127.0.0.1
```

Tên biến `VITE_SEPOLIA_...` được giữ để tương thích cấu hình hiện tại; `VITE_ONCHAIN_CHAIN_ID=31337` chuyển ứng dụng sang Anvil local rõ ràng. Lệnh dùng biến môi trường của tiến trình, không sửa `.env.local` Sepolia. Mở địa chỉ Vite báo, thường là `http://127.0.0.1:3002`.

## 2. Kiểm tra đọc trong trình duyệt, không cần ví

1. Mở `http://127.0.0.1:3002/sepolia/projects`. Trang phải hiện **Anvil local**, snapshot block và **2 dự án**. Project ID trong danh sách phải khớp hai ID của Terminal B.
2. Mở dự án đầu. URL phải có ID đầu tiên. Escrow phải khớp `projects[0].escrow`, trạng thái `Funding`, tổng đã góp **100 / 1.000 mUSDC** và lịch sử có `ContributionReceived`. Tên mạng trong khối escrow phải là **Anvil local**, không phải Sepolia. Metadata của hai dự án smoke có URI giả, nên cảnh báo không tải được metadata là **kết quả dự kiến**; các số liệu on-chain vẫn phải hiện.
3. Tải lại toàn bộ trang bằng Reload. URL và escrow vẫn phải là dự án đầu, tổng đã góp vẫn là **100 / 1.000 mUSDC**.
4. Quay về danh sách, mở dự án thứ hai. Escrow phải khác dự án đầu, tổng đã góp **0 / 1.000 mUSDC** và không có `ContributionReceived` của dự án đầu. Tải lại trang và kiểm tra lần nữa.
5. Nếu ví trình duyệt đang ở Sepolia, trang phải báo **Sai mạng** và khóa giao dịch. Không cần ký giao dịch cho phần kiểm tra đọc này.

Ghi lại URL, snapshot block, hai project ID/escrow, số tiền trên từng trang, kết quả sau Reload và lỗi nguyên văn nếu có. Không dùng Etherscan để kiểm tra giao dịch Anvil; hash local chỉ tồn tại trong Anvil.

## 3. Tùy chọn: kiểm tra form tạo dự án local bằng ví phát triển

Chỉ thực hiện sau khi phần đọc đạt. Trong một hồ sơ ví dành riêng cho thử nghiệm, thêm mạng RPC `http://127.0.0.1:18545`, chain ID `31337`, rồi nhập **development key** của account creator do Anvil in ở Terminal A. Không dùng khóa ví thật. Dùng địa chỉ account phát triển thứ hai của Anvil làm reviewer.

1. Mở `/sepolia/create`. Trang phải ghi **Anvil local**. Nhập slug mới, ví dụ `browser-alpha`; title/description và hai tiêu chí milestone không được để trống.
2. Nhập goal `1000`, allocations `400` và `600`, reviewer là account phát triển thứ hai. Dùng Unix seconds cho funding deadline và hai submission deadline, tăng dần và nằm trong tương lai so với block Anvil. Trên Linux có thể lấy ví dụ bằng `date -u -d '+7 days' +%s`, `'+14 days'` và `'+21 days'`. Review period `172800`, retry period `259200`.
3. Bấm **Tải file metadata**. Chép **nguyên byte** file vừa tải vào `frontend/public/local-metadata/` (tạo thư mục nếu chưa có). Thư mục này được Git bỏ qua. Với slug ví dụ, URI là `http://127.0.0.1:3002/local-metadata/browser-alpha-metadata-v1.json`. Mở URI trong tab mới và kiểm tra trả file JSON. Nếu sửa nội dung form sau khi tải file, tải file mới và chép lại trước khi ký.
4. Dán URI vào form, bấm **Kiểm tra và tạo dự án**, đọc bảng xác nhận điều khoản, rồi ký bằng account phát triển trên chain `31337`. Chờ transaction `confirmed` và link project ID xuất hiện. Nếu ví không có chain 31337, chuyển mạng trong ví; ứng dụng sẽ chặn việc ký trên Sepolia.
5. Mở link mới, kiểm tra metadata và tiêu chí được báo khớp hash on-chain, escrow mới khác hai escrow smoke, trạng thái `Funding`, `0 / 1.000 mUSDC`. Reload trang và quay lại danh sách: lúc này phải có **3 dự án**.

Nếu form báo metadata không tải được, kiểm tra file có nằm đúng `frontend/public/local-metadata/`, URI có đúng host/cổng Vite và byte của file có khớp bản tải từ form. Nếu giao dịch đã có hash nhưng chưa rõ receipt, kiểm tra hash trên Anvil RPC trước khi thử lại cùng slug; không coi lỗi đọc UI là bằng chứng giao dịch chưa thành công.

## Giới hạn của phép thử

Kiểm tra này xác nhận luồng local trong trình duyệt. Nó **không** xác nhận Registry đã deploy Sepolia, metadata được lưu bền vững, hay Phase 2 đã hoàn thành. Việc chọn IPFS pinning hoặc HTTPS host có phiên bản cho metadata thật vẫn cần chốt; sau đó mới làm nghiệm thu testnet và indexer theo roadmap.
