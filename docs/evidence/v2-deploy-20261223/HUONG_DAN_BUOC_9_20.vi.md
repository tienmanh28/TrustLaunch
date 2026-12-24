# Hướng dẫn làm bước 9–20 trên web (Sepolia)

Dùng thay cho hàng đợi ký, đã dừng ở bước 8 ngày 24/12/2026 ([chuyện gì đã xảy ra](./SU_CO_BUOC_8.vi.md)). Toàn bộ là token thử nghiệm.

## 1. Hạn chót (giờ Việt Nam)

| Việc | Hạn chót | Quá hạn thì sao |
|---|---|---|
| Bước 9, kích hoạt | **Chủ nhật 03/01/2027, 04:00** | Không kích hoạt được nữa, chỉ còn hoàn tiền |
| Bước 13, nộp bằng chứng | **Thứ Hai 04/01/2027, 04:00** | Milestone quá hạn, dự án chuyển sang hoàn tiền |
| Bước 14 và 15 | **24 giờ sau bước 13** | Không mời hoặc nhận đánh giá được nữa |
| Bước 16, duyệt | **48 giờ sau bước 13** | Reviewer đã nhận việc mà không quyết định thì bị phạt 10 mUSDC |

Bước 9–12 làm lúc nào trước hạn cũng được. **Chỉ bắt đầu bước 13 khi còn khoảng một giờ rảnh để làm liền tới bước 16.** Bước 17–20 không gấp.

## 2. Chuẩn bị

Trang chính thức và bản preview của PR #25 chỉ để xem, không gửi giao dịch. Phải mở bản đầy đủ trên máy của bạn. Mở WSL, chạy:

```bash
cd /home/tienm/blockchain/TrustLaunch/.worktrees/v2-frontend-20261223/frontend
bun run build:full && bun run preview:full --port 3000 --strictPort --host 127.0.0.1
```

Khi thấy `http://127.0.0.1:3000/`, để yên cửa sổ đó và mở bằng Chrome có MetaMask. Hai trang sẽ dùng:

- **Trang dự án:** <http://127.0.0.1:3000/sepolia/projects/0x9db2e7f89aab7a2f43534c1b2685fc4ac3888231c2ce987cfd8d3c1c27326a96>
- **Trang Reviewer:** <http://127.0.0.1:3000/sepolia/reviewer>

Trên cả hai trang, bấm **Nâng cao** ở đầu trang. Nút kết nối là **Kết nối ví thật** (trang dự án) và **Kết nối ví Reviewer** (trang Reviewer). Lần kết nối đầu, chọn cả ba ví trong MetaMask:

| Tên trong bảng | Địa chỉ |
|---|---|
| creator | `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce` |
| reviewer | `0x87Dd4D01056B295dEAe4396d8A7603175361A270` |
| deployer | `0x778e766f6A761914e1B5363108F4F2a3F732F008` |

Bước 13 và 16 cần hai file trong `C:\Users\tienm\TrustLaunch-backup\pin-v2`: `evidence.md` và `rationale.md`. Đừng sửa hay lưu lại hai file này.

## 3. Cách làm mỗi bước

1. Chọn đúng ví trong MetaMask, tải lại trang, kiểm địa chỉ ví trên trang.
2. Bấm nút của bước. Trong cửa sổ hiện ra, mở **Chi tiết Web3** (nếu có) để xem hợp đồng và tên hàm.
3. Bấm nút xác nhận của cửa sổ. MetaMask mở ra.
4. Kiểm trong MetaMask: mạng **Sepolia**, đúng ví, **không gửi ETH** (chỉ trả phí mạng), thay đổi số dư đúng như bảng ở mục 4.
5. Ký, rồi đợi dấu hiệu xong trên trang. Có dấu hiệu xong mới sang bước kế.

**MetaMask có thể hiện một trong hai dạng, cả hai đều dùng được:**

- **Dạng thường:** nơi nhận là hợp đồng trong bảng, kèm tên hàm hoặc mã hàm.
- **Dạng gói:** nơi nhận là `0xdb9B1e94B5b69Df7e401DDbedE43491141047dB3`, tên "Redeem Delegations". MetaMask làm vậy khi ô "Added protection" được bật. Lúc này tên hàm không hiện rõ, nên hãy dựa vào phần thay đổi số dư. Phí cao hơn một chút.

**Bấm Reject (chưa mất gì) nếu thấy:** mạng khác Sepolia; sai ví; có gửi ETH; token đi ra khác với bảng; nơi nhận không phải hợp đồng trong bảng và cũng không phải địa chỉ "dạng gói" ở trên.

## 4. Các bước

Nút xác nhận trong cửa sổ là **Tiếp tục đến ví**, trừ khi bảng ghi khác.

| Bước | Ví | Trang và nút bấm | Điền gì | MetaMask phải hiện | Dấu hiệu xong |
|---:|---|---|---|---|---|
| 9 | **creator** | Trang dự án → **Kích hoạt dự án** | Không | Escrow, `activateProject` (`0x3cb78fe0`). Token không đổi | "✓ Thao tác đã xác nhận"; dự án đang thực hiện |
| 10 | reviewer | Trang dự án → **Nhận 1.000 mUSDC thử** | Không | MockUSDC, `faucet` (`0xde5f72fd`). Nhận 1.000 mUSDC | "✓ Thao tác đã xác nhận" |
| 11 | reviewer | Trang Reviewer → mở **Quản lý tài sản bảo đảm** → **1. Cấp quyền mUSDC** | `100` | MockUSDC, `approve` (`0x095ea7b3`): cho Staking dùng tối đa **100** mUSDC | "Đã xác nhận" |
| 12 | reviewer | Cùng chỗ → **2. Stake mUSDC** | `100` | Staking, `stake` (`0xa694fc3a`). Trừ 100 mUSDC | "Đã xác nhận"; stake khả dụng 100 |
| 13 | creator | Trang dự án → **Nộp bằng chứng** | Xem 4.1 | Escrow, `submitEvidence` (`0xea75dde4`). Token không đổi | "✓ Thao tác đã xác nhận" |
| 14 | creator | Trang dự án, mục **Đánh giá milestone** → **Mời reviewer** → **Gửi lời mời đánh giá** | Địa chỉ ví reviewer | Coordinator, `proposeReview` (`0x7f432158`). Token không đổi | "✓ Thao tác hoàn tất" |
| 15 | reviewer | Trang Reviewer, thẻ **Lời mời đánh giá** → **Nhận đánh giá** → **Nhận đánh giá và khóa bảo đảm** | Không | Coordinator, `acceptReview` (`0x530a620c`). Token trong ví không đổi | "Đã xác nhận" |
| 16 | reviewer | Trang Reviewer, thẻ **Đánh giá milestone** → **Duyệt milestone** → **Duyệt milestone** | Xem 4.2 | Coordinator, `recordDecision` (`0x4f0cda30`). Token không đổi | "Đã xác nhận" |
| 17 | deployer | Trang dự án → **Chốt milestone** | Không | Escrow, `finalizeMilestone` (`0x4b959a4f`). Token không đổi | "✓ Thao tác đã xác nhận" |
| 18 | deployer | Trang dự án, mục **Credential hoàn tất dự án** → **Mint credential** → **Mint credential** | Không | CredentialNFT, `issue` (`0x0f75e81f`). NFT về ví creator, không về ví đang ký | "Đã xác nhận", hiện mã token |
| 19 | creator | Trang dự án → **Creator rút tiền (10 mUSDC)** | Không | Escrow, `withdrawReleasedFunds` (`0x90e48a62`). Nhận 10 mUSDC | "✓ Thao tác đã xác nhận" |
| 20 | reviewer | Trang Reviewer, mục **Phần thưởng reviewer** → **Nhận phần thưởng reviewer** → **Xác nhận: Nhận phần thưởng reviewer** | Không | Coordinator, `claimRewards` (`0x372500ab`). Nhận 10 mUSDC | "Đã xác nhận" |

Bước 9 dùng ví **creator**, khác với checklist cũ (deployer). Hợp đồng cho mọi ví kích hoạt, nhưng web chỉ cho Creator.

Bước 9, 17 và 18 ai cũng gọi được. Nếu trang cho thấy việc đó đã xong trước khi bạn bấm thì bỏ qua bước đó.

Địa chỉ hợp đồng để đối chiếu:

| Tên | Địa chỉ |
|---|---|
| Escrow | `0x74bCfA26BCC989bb72f185A16452f2cCBd9968f6` |
| MockUSDC | `0xB6e887c91aEE5bF543545ccdF2Df717844ECd609` |
| Staking | `0x1c7691F52e918240c6c60cF42848fa2E2D9ad746` |
| Coordinator | `0xb799944E3110574BB2D6A00dCE78B49ada914008` |
| CredentialNFT | `0xdaa6a38EC9AAB0b87A4279ED7219d499405eD5AF` |

### 4.1. Bước 13: nộp bằng chứng

1. Ở "Nạp file bằng chứng gốc (UTF-8)", chọn `evidence.md`.
2. Ở "Đường dẫn bằng chứng (URI)", dán:

```text
ipfs://bafkreidxdacr4oh4ys5nj6m7mb4ab3jhlj47ad65erfdf6opurtdktlqci
```

3. Trong cửa sổ xác nhận, mã hash bằng chứng phải là `0xc20d07e38298676eeaac30c1c9093e81f46818008b7dc25c3828f5ec950d6c28`. Khác thì bấm **Hủy** và chọn lại file.

### 4.2. Bước 16: duyệt

1. Đánh dấu vào ô xác nhận trong thẻ.
2. Mở `rationale.md` bằng Notepad, bấm Ctrl+A, Ctrl+C, rồi dán vào ô lý do.
3. Bấm **Duyệt milestone**. Trong cửa sổ, kéo xuống xem **Hash lý do**. Mã phải là `0x94c76d02b7752ac7da205967605c77d48134060604bdd000634d559acc82bfd8`.
4. Mã khác thì **đóng cửa sổ, đừng ký**. Thường là do thiếu dấu xuống dòng cuối: đặt con trỏ ở cuối ô, bấm Enter đúng một lần, rồi xem lại mã. Vẫn khác thì xoá hết và dán lại.

Cả hai mã được ghi vĩnh viễn trên chain.

## 5. Khi có trục trặc

| Thấy gì | Làm gì |
|---|---|
| Bạn đã bấm Reject | Chưa có gì được gửi. Bấm **Đọc lại từ chain**, rồi làm lại |
| "Ví đã gửi nhưng thao tác chưa được thực hiện" | Giao dịch vào block nhưng lệnh bên trong hỏng; chỉ mất phí mạng. Bấm **Đọc lại từ chain**, xem trạng thái, rồi mới thử lại |
| Nút trên trang dự án bị khoá sau một lỗi | Bấm **Đọc lại từ chain** |
| Trang chờ lâu, chưa biết đã gửi chưa | **Đừng ký lại.** Mở mục hoạt động trong MetaMask xem giao dịch đang chờ hay đã xong, rồi tải lại trang |
| Trang không đọc được Sepolia | RPC công khai đang bận. Đợi một phút rồi đọc lại |
| Không chắc | Dừng tay và gửi Claude mã giao dịch. Chờ không mất gì, miễn là còn trong hạn ở mục 1 |

Không chạy `--reconcile`, `--release` hay `--recheck` của trang ký cũ, và không xoá thư mục `.verification`.

Xong bước 20, bấm Ctrl+C ở cửa sổ WSL và báo Claude để đối chiếu lại toàn bộ trên chain.
