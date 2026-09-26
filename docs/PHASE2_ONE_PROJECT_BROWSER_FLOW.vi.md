# Nghiệm thu form tạo một dự án trên Anvil local

> **Cập nhật 2026-09-27:** Quy trình mới có API indexer và nút lưu metadata local ở [checkpoint browser mới](./PHASE2_BROWSER_CHECKPOINT_2026-09-27.vi.md). Tài liệu dưới đây giữ lại làm lịch sử; bước chép file metadata thủ công đã được thay bằng API local.

**Mục tiêu:** Bắt đầu từ Registry rỗng (`projectCount = 0`), tạo đúng **một dự án** qua form trình duyệt và xác nhận dữ liệu còn đúng sau Reload. Đây là thử nghiệm local; không cần tạo dự án thứ ba trên chain smoke cũ.

## Bước 1 — Anvil trống (terminal A)

Tại thư mục `contracts`:

```bash
anvil --host 127.0.0.1 --port 18545 --chain-id 31337
```

Giữ terminal này chạy. Nếu cổng đang bận, dừng Anvil cũ trước; script bước 2 yêu cầu block 0. Anvil in các development account và private key; **chỉ nhập private key phát triển vào một hồ sơ ví thử nghiệm**, không gửi key cho ai và không dùng ví chứa tài sản thật.

## Bước 2 — Chỉ deploy token và Registry (terminal B)

```bash
cd contracts
forge build
cd ../frontend
bun run setup:browser-anvil
```

Kỳ vọng JSON có `status: "ready"`, `chainId: 31337`, `registryDeploymentBlock: "2"`, `projectCount: "0"`, cùng `creator`, `reviewer`, `token`, `registry`. Ghi lại các địa chỉ và block. Script từ chối chạy nếu chain không còn ở block 0; nó **không** tạo dự án mẫu.

## Bước 3 — Chạy frontend (terminal C)

Thay địa chỉ và block dưới đây bằng JSON của bước 2 nếu khác:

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

Mở `http://127.0.0.1:3002/sepolia/projects`: trang phải ghi **Anvil local**, danh sách rỗng. Giữ terminal C chạy để phục vụ file metadata ở bước 5.

**Đã quan sát trong trình duyệt:** Người dùng gửi ảnh trang Registry Anvil local ở snapshot block `2`, `0 dự án`, trạng thái rỗng đúng như kỳ vọng. Điều này xác nhận cổng chuẩn bị trước khi ký; các bước ví, metadata và tạo dự án bên dưới vẫn chưa được nghiệm thu.

**Lưu ý điều hướng:** `/create` là form Demo Mode, có badge Demo Mode và ví/faucet mô phỏng; tuyệt đối không dùng nó làm bằng chứng tạo Registry. Người dùng đã mở nhầm route này sau khi thấy trang Registry rỗng. Route đúng là `http://127.0.0.1:3002/sepolia/create`. Header và footer đã được sửa để liên kết tạo dự án trong khu vực `/sepolia/*` mở route on-chain. Khi rời sang trang demo, dùng URL trực tiếp ở trên hoặc quay về danh sách Registry rồi bấm **Tạo dự án Anvil local →**.

## Bước 4 — Ví và thông số form

Trong hồ sơ ví thử nghiệm, thêm mạng RPC `http://127.0.0.1:18545`, chain ID `31337`, rồi nhập private key của account `creator` do Anvil in ở terminal A. Chọn account đó và mở `http://127.0.0.1:3002/sepolia/create`. Dùng địa chỉ `reviewer` từ JSON bước 2; reviewer phải khác creator. **Không nhập private key reviewer vào form**.

Điền form:

| Trường | Giá trị thử nghiệm |
|---|---|
| Slug | `browser-one` |
| Tiêu đề | `Browser one` |
| Mô tả | `Nghiem thu form Anvil local` |
| Reviewer address | `reviewer` từ bước 2 |
| Goal | `1000` mUSDC |
| Allocation milestone 1 / 2 | `400` / `600` mUSDC |
| Tiêu chí milestone 1 / 2 | `Ban giao bao cao 1` / `Ban giao bao cao 2` |
| Review period / Retry period | `172800` / `259200` giây |

Chạy ba lệnh dưới để lấy Unix seconds cho **funding deadline**, **submission deadline 1**, **submission deadline 2**; dán lần lượt vào form:

```bash
date -u -d '+7 days' +%s
date -u -d '+14 days' +%s
date -u -d '+21 days' +%s
```

## Bước 5 — Xuất bản đúng byte metadata local

Sau khi điền xong nội dung, bấm **Tải file metadata**. Chép nguyên file vừa tải vào `frontend/public/local-metadata/browser-one-metadata-v1.json`; tạo thư mục `local-metadata` nếu chưa có. Không mở rồi lưu lại bằng trình soạn thảo vì byte có thể thay đổi.

Dán URI này vào form:

```text
http://127.0.0.1:3002/local-metadata/browser-one-metadata-v1.json
```

Mở URI trong tab mới: phải thấy JSON. Nếu sửa tiêu đề, mô tả hoặc tiêu chí sau khi tải file, tải và chép lại file mới trước khi ký; hash được tính trên **đúng byte**.

## Bước 6 — Tạo và đối chiếu

Nhấn **Kiểm tra và tạo dự án**, đọc bảng xác nhận, ký trong ví phát triển trên chain `31337`. Chờ transaction hash, receipt và link Project ID. Nếu có hash nhưng giao diện báo không rõ kết quả, **không bấm gửi lại**: mở Project ID dự kiến và kiểm tra hash/receipt trên Anvil trước.

Mở link Project ID. Kỳ vọng metadata và tiêu chí được xác minh; escrow riêng ở trạng thái `Funding`, tổng góp `0 / 1.000 mUSDC`. Reload trang, kiểm tra Project ID/escrow/metadata/trạng thái vẫn giữ nguyên. Quay về danh sách: phải có **đúng một dự án**.

Ghi lại transaction hash, Project ID, escrow, ảnh thông báo metadata đã xác minh và ảnh danh sách sau Reload. Đây là phần cần người dùng thao tác ví/browser; các bước deploy và kiểm tra tự động có thể chạy trong repository.
