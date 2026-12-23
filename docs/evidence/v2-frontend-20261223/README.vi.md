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

Mỗi lần đào một block, Anvil đọc RPC công khai ít nhất một lần, và RPC đó thỉnh thoảng không trả lời. Khi ấy cả fork đứng lại, hoặc giao dịch đang gửi bị báo lỗi. Ba lần chạy E2E ngày 2026-12-23 đã hỏng vì fork không trả lời ví giả: ở bước mời, bước nhận đánh giá và bước enroll. Log của lần thứ ba ghi rõ `failed to get storage … operation timed out`; hai lần đầu chưa có log, nhưng cố ý treo một yêu cầu thì ra đúng dấu hiệu của chúng. Từ đó fork đọc qua `scripts/v2-fork-source.ts`: quá 3 giây hoặc bị từ chối thì hỏi RPC tiếp theo trong `chains.json`.

Lần hỏng thứ tư (commit `1e3bd2ad`, sau bước nhận thưởng) xảy ra ngay giữa Anvil và trình đọc này: Anvil báo không nhận được trả lời, còn trình đọc không ghi lỗi nào. Nguyên nhân chính xác **chưa chứng minh được**; 2005 lượt đọc thật sau đó đều sạch. Trình đọc đã được chặn ở cả hai chỗ có thể hỏng: giới hạn thời gian không còn phụ thuộc vào việc lệnh đọc có chịu ngắt hay không, và mỗi yêu cầu dùng một kết nối mới. Nếu còn xảy ra, log của `v2-fork-web.ts` có dòng `fork read … dropped by Anvil` hoặc `answered after … ms`. Trong cả bốn lần, website báo không đọc được chain hoặc chưa rõ kết quả và khoá thao tác, không gửi lại giao dịch.

Khi E2E báo "No transaction after the click", đọc phần "Waiting for the fork". Có tên yêu cầu và số mili giây nghĩa là fork chưa trả lời; "nothing" nghĩa là không còn yêu cầu nào đang chờ, hãy kiểm tra cảnh báo trên trang.

Thêm `--only <chuỗi>` để chỉ đo những trang có đường dẫn chứa chuỗi đó.

## Luồng E2E trên bản Full DApp

Dự án A đi hết vòng đời. Dự án B đủ vốn nhưng không ai kích hoạt đúng hạn.
Cả hai được tạo ở chế độ hướng dẫn: chỉ nhập tên, mục tiêu và chọn ngày, còn reviewer, chu kỳ review và chu kỳ thử lại giữ mặc định.
Dịch vụ upload metadata không có trên fork nên script nộp metadata bằng đường chọn file thủ công.

| # | Dự án | Bước | Kết quả | Giao dịch trên fork |
|---|---|---|---|---|
| 1 | A | Tạo dự án | receipt thành công | `0xd25bfde0…` |
| 2 | B | Tạo dự án | receipt thành công | `0xb7fd3325…` |
| 3 | A | Góp tiền khi chưa enroll: web chặn | không có giao dịch | – |
| 4 | – | Creator nhận mUSDC thử | receipt thành công | `0xbc7e778b…` |
| 5 | A | Enroll với Coordinator | receipt thành công | `0x267f0171…` |
| 6 | B | Enroll với Coordinator | receipt thành công | `0x05a5e2ad…` |
| 7 | A | Góp đủ vốn | escrow giữ 100 mUSDC | `0x4286f961…` |
| 8 | B | Góp đủ vốn | escrow giữ 50 mUSDC | `0x1d3612ef…` |
| 9 | A | Kích hoạt | receipt thành công | `0x1d7a972e…` |
| 10 | – | Reviewer khoá stake | receipt thành công | `0xfb730e8e…` |
| 11 | A | Nộp bằng chứng | receipt thành công | `0x744acf29…` |
| 12 | A | Mời reviewer | receipt thành công | `0x33ad1481…` |
| 13 | A | Reviewer nhận việc | receipt thành công | `0x26633920…` |
| 14 | A | Reviewer duyệt milestone | receipt thành công | `0xce194c5b…` |
| 15 | A | Chốt milestone | dự án ở trạng thái Completed | `0x938232eb…` |
| 16 | A | Creator rút tiền | ví nhận 100 mUSDC | `0x2b951c54…` |
| 17 | A | Reviewer nhận thưởng | ví nhận 10 mUSDC | `0xbb58e473…` |
| 18 | A | Mint credential, ví không liên quan bấm | chủ NFT là Creator | `0x97392178…` |
| 19 | B | Tua thời gian qua hạn kích hoạt | thời gian trên fork đã qua hạn | – |
| 20 | B | Mở hoàn tiền, ví không liên quan bấm | receipt thành công | `0x28918072…` |
| 21 | B | Người góp nhận lại tiền | ví nhận 50 mUSDC | `0x9ad31714…` |

## Đo giao diện

60 lần đo trong luồng và 222 lần đo từng trang, ở 1440, 768 và 390 px, nền sáng và tối, trên cả hai bản build. Không có lần nào tràn ngang, vi phạm axe (WCAG 2.2 A/AA) hoặc lỗi console.
Bản Public không gọi ví lần nào.
Đo tự động không thấy được mọi lỗi trình bày, nên bộ ảnh còn được xem lại bằng mắt.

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
