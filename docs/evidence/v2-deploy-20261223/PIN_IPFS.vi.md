# Pin ba file demo lên IPFS bằng web Pinata

Làm xong việc này **trước** buổi ký. Nội dung công khai vĩnh viễn, và hash của nó được ghi lên chain.

| File | Byte | CID phải ra đúng | keccak256 ghi lên chain | Bước ký dùng tới |
|---|---:|---|---|---|
| `metadata.json` | 266 | `bafkreiaq7d4wyaz2xfxisujqxvjysr5xiefy6wr2zncfhcwwogp4j75wqq` | `0x9482f9f70cc29e1575d9c4642048e63e75e6cfd241ae28579b594f37a77911e8` | 3 |
| `evidence.md` | 912 | `bafkreidxdacr4oh4ys5nj6m7mb4ab3jhlj47ad65erfdf6opurtdktlqci` | `0xc20d07e38298676eeaac30c1c9093e81f46818008b7dc25c3828f5ec950d6c28` | 13 |
| `rationale.md` | 418 | `bafkreicg3yjx3gjcyywuwfue2uex47gzo6sd5q5itiqa5wrx3sjp3wp5gu` | `0x94c76d02b7752ac7da205967605c77d48134060604bdd000634d559acc82bfd8` | 16 |

`rationale.md` chỉ ghi hash lên chain, không ghi CID. Vẫn pin để người khác đọc và đối chiếu được.

## 1. Chuẩn bị

1. Chép ba file sang một thư mục Windows. **Không mở rồi lưu lại** bằng Notepad, Word hay VS Code: chỉ thêm một dấu xuống dòng là CID đã khác.
   ```bash
   # trong WSL, ở thư mục gốc của worktree
   mkdir -p /mnt/c/Users/tienm/TrustLaunch-backup/pin-v2
   cp contracts/deployments/demo-v2/pin/* /mnt/c/Users/tienm/TrustLaunch-backup/pin-v2/
   python3 scripts/verify_demo_pins.py --dir /mnt/c/Users/tienm/TrustLaunch-backup/pin-v2
   ```
2. So CID in ra với bảng trên. Phải giống từng ký tự. Script này tính bằng `hashlib`, không dùng code của dự án.

## 2. Pin trên web Pinata

Tên nút trên trang có thể đổi theo thời gian. Mấy điểm quan trọng: **Public**, tải **từng file**, không tải thư mục.

1. Mở `https://app.pinata.cloud` và đăng nhập.
2. Vào mục **Files**, chọn phần **Public**. File Private không đọc được từ gateway công khai.
3. Bấm nút thêm file, chọn **File Upload** (không chọn Folder: cả thư mục sẽ ra một CID khác).
4. Chọn `metadata.json` trong `C:\Users\tienm\TrustLaunch-backup\pin-v2`. Nếu trang hỏi phiên bản CID thì chọn **v1**. Bấm tải lên.
5. So CID Pinata hiện với bảng trên. Khác thì **dừng**, xem mục 4.
6. Làm lại bước 3 đến 5 cho `evidence.md` và `rationale.md`.

## 3. Kiểm sau khi pin

```bash
cd frontend
bun run v2:demo-files -- --published
```

Lệnh tải từng file theo CID từ ba gateway công khai (Pinata, Filebase, Orbitor) và so từng byte. Đạt khi cả ba file có `"ok": true`. File mới pin có thể cần vài phút mới tải được; chạy lại lệnh.

Kiểm bằng mắt: mở `https://gateway.pinata.cloud/ipfs/<CID>` trong cửa sổ ẩn danh. Đừng dùng `ipfs.io` hay `dweb.link` để kiểm: ngày 2026-12-23 cả hai trả HTTP 429 cho mọi lượt tải thường, kể cả file v1 đang pin tốt.

Trang ký tự làm lại phép kiểm này ở bước 3, 13 và 16, ngay trước khi đưa giao dịch cho ví. Nút ký khoá khi không gateway nào có file, hoặc khi một gateway trả nội dung khác.

## 4. Khi có trục trặc

| Hiện tượng | Nguyên nhân thường gặp | Cách làm |
|---|---|---|
| CID bắt đầu bằng `Qm` | tải lên với CID v0 | xoá file đó trên Pinata, tải lại với v1 |
| CID bắt đầu bằng `bafybei` | tải cả thư mục | xoá, tải từng file |
| CID `bafkrei…` nhưng khác bảng | file đã bị sửa hoặc lưu lại | chạy lại mục 1 để chép bản gốc, rồi tải lại |
| CID đúng, lệnh kiểm báo "Không tải được" | file để Private, hoặc gateway chưa thấy | đổi sang Public; đợi vài phút rồi chạy lại |
| Lệnh kiểm báo "khác file đã duyệt" | file trong repo đã đổi sau khi pin, hoặc gateway trả sai | **không ký**; báo lại cho Claude |
| Một bước đang ký bị khoá vì IPFS | gateway tạm lỗi | không cần tắt gì; đợi, rồi bấm **Kiểm lại** |

Không sửa ba file trong `contracts/deployments/demo-v2/pin/` sau khi đã pin. Sửa một byte là phải pin lại, commit lại và diễn tập lại.
