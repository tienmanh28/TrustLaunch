# Giao diện web cho contract v2: kết quả kiểm trên fork (2026-12-23)

Contract v2 **chưa deploy lên Sepolia**. Mọi giao dịch dưới đây chạy trên bản fork Sepolia trong máy, dùng ví giả; không ký gì lên mạng thật.

## Cách chạy lại

```bash
cd frontend
bun run v2:fork-web -- --chain 11155111 --out <thư mục>      # fork, deploy v2 bằng trang ký B2, build hai website
bun run v2:fork-e2e -- --web <thư mục>/fork-web.json --part flow  --out <thư mục ảnh>
bun run v2:fork-e2e -- --web <thư mục>/fork-web.json --part pages --out <thư mục ảnh>
```

Dựng fork xong thì chạy ngay. Sau khoảng 25 phút, RPC công khai không còn giữ trạng thái của block mà fork bám vào:
trang báo lỗi đọc và khoá thao tác, còn script dừng với dòng `historical state … not available`.

## Luồng E2E trên bản Full DApp

Dự án A đi hết vòng đời. Dự án B đủ vốn nhưng không ai kích hoạt đúng hạn.

| # | Dự án | Bước | Kết quả | Giao dịch trên fork |
|---|---|---|---|---|
| 1 | A | Tạo dự án | receipt thành công | `0x9542d784…` |
| 2 | B | Tạo dự án | receipt thành công | `0xd8633d96…` |
| 3 | A | Góp tiền khi chưa enroll: web chặn | không có giao dịch | – |
| 4 | – | Creator nhận mUSDC thử | receipt thành công | `0xeb21ffa8…` |
| 5 | A | Enroll với Coordinator | receipt thành công | `0xd11937d7…` |
| 6 | B | Enroll với Coordinator | receipt thành công | `0x142f4866…` |
| 7 | A | Góp đủ vốn | escrow giữ 100 mUSDC | `0x9a5e5be8…` |
| 8 | B | Góp đủ vốn | escrow giữ 50 mUSDC | `0xb0540a86…` |
| 9 | A | Kích hoạt | receipt thành công | `0x03a167d9…` |
| 10 | – | Reviewer khoá stake | receipt thành công | `0xfb730e8e…` |
| 11 | A | Nộp bằng chứng | receipt thành công | `0x1d2f51e4…` |
| 12 | A | Mời reviewer | receipt thành công | `0x06ec6611…` |
| 13 | A | Reviewer nhận việc | receipt thành công | `0xb6856cb2…` |
| 14 | A | Reviewer duyệt milestone | receipt thành công | `0xe585e283…` |
| 15 | A | Chốt milestone | dự án ở trạng thái Completed | `0x938232eb…` |
| 16 | A | Creator rút tiền | ví nhận 100 mUSDC | `0x2b951c54…` |
| 17 | A | Reviewer nhận thưởng | ví nhận 10 mUSDC | `0xbb58e473…` |
| 18 | A | Mint credential, ví không liên quan bấm | chủ NFT là Creator | `0xc88fd894…` |
| 19 | B | Tua thời gian qua hạn kích hoạt | thời gian trên fork đã qua hạn | – |
| 20 | B | Mở hoàn tiền, ví không liên quan bấm | receipt thành công | `0x28918072…` |
| 21 | B | Người góp nhận lại tiền | ví nhận 50 mUSDC | `0x9ad31714…` |

## Đo giao diện

21 lần đo trong luồng và 90 lần đo từng trang, ở 1440, 768 và 390 px, trên cả hai bản build. Không có lần nào tràn ngang, vi phạm axe (WCAG 2.2 A/AA) hoặc lỗi console.
Bản Public không gọi ví lần nào.

| Màn hình (trái sang phải: 1440, 768, 390) | Ảnh |
|---|---|
| Escrow xem không cần ví, bản cũ có nhãn thay thế | [owner-sepolia.jpg](screens/owner-sepolia.jpg) |
| Danh sách dự án v1, lý do thay thế | [owner-sepolia-projects-registry-v1.jpg](screens/owner-sepolia-projects-registry-v1.jpg) |
| Dự án v2 quá hạn kích hoạt, nút mở hoàn tiền | [project-overdue.jpg](screens/project-overdue.jpg) |
| Form tạo dự án báo lỗi vượt trần 90 ngày | [create-over-limit.jpg](screens/create-over-limit.jpg) |

## Số POST tới RPC khi mở trang, chưa bấm Kết nối

Đo 3 vòng trên RPC công khai, cả 3 vòng cho cùng kết quả. Dữ liệu: [posts.json](posts.json).

| Trang | Trước | Sau |
|---|---|---|
| `/` | 0 | 0 |
| `/sepolia` | 0 | 4 |
| `/sepolia/projects` | 8 | 8 |
| `/sepolia/projects/0x5f738…be38` | 7 | 14 |
| `/sepolia/dashboard` | 0 | 0 |
| `/sepolia/reviewer` | 0 | 0 |
| `/credentials` | 0 | 0 |

`/sepolia` và trang dự án tăng vì trước đây hai trang này báo lỗi khi chưa có ví; giờ chúng đọc và hiện dữ liệu escrow.

## Lỗi tìm ra khi chạy luồng, đã sửa

- Bấm "Mint credential" thì hộp thoại xác nhận tự đóng sau khoảng 0,2 giây: kết nối ví làm trang đọc lại dữ liệu và tháo khối credential. Test: `SepoliaProjectPage.credential.test.tsx`.
- Hộp thoại mint ghi rằng đây là mô phỏng, trong khi bước đó gửi giao dịch thật. Test: `CredentialPanel.test.tsx`.

## Trang thử ví

Xem [WALLET_TEST.vi.md](WALLET_TEST.vi.md).
