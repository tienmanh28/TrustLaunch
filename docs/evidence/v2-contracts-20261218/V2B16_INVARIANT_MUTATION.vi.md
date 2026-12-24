# V2-B1.6: độ phủ và mutation của invariant (2026-12-23)

Trạng thái: PASS_CANDIDATE. Forge 1.8.4, 256 run × 64 bước. Mỗi cặp chạy riêng đúng một invariant (`--match-test`) trong bản sao của `contracts/`; `contracts/src` trong repo không bị sửa.

> **Ghi chú 2026-12-23 (sau review độc lập):** bảng mutation này không phải bằng chứng cho phần enroll của Coordinator.
> Review bỏ hai kiểm tra trong `registerProject` (chỉ nhận dự án `Funding`, và đúng chu kỳ 48h/48h) mà mọi test vẫn qua (F7).
> V2-B1.7 đã thêm test cho cả hai: [V2B17_DURATION_CAPS](./V2B17_DURATION_CAPS.vi.md). Các số bên dưới là của V2-B1.6.

## Độ phủ (probe 64 × 64)

| Chỉ số | Trước (B1.5) | Sau | Khoảng trên 6 seed | Mục tiêu |
|---|---|---|---|---|
| completed | 1 | 43 | 40–54 | ≥ 30 |
| withdrawCreator | 3 | 146 | 145–164 | ≥ 30 |
| reject | 3 | 51 | 44–61 | ≥ 30 |
| settleTimeout | 9 | 104 | 76–104 | ≥ 30 |
| escrowTimeout | 4 | 303 | 264–303 | ≥ 30 |
| claimRefund | 11 | 331 | 286–340 | ≥ 30 |
| Revert | 78,1% | 9,1% | 9,1–11,0% | < 40% |

Giới hạn: phần lớn dự án `completed` là 5 dự án dựng sẵn trong `setUp`. Dự án tạo trong chuỗi và đi tới `completed` chỉ có 4–10 mỗi 64 chuỗi.

## Mutation

| Mutation | Invariant | Trước khi sửa test | Sau khi sửa test |
|---|---|---|---|
| Bỏ hoàn tiền khi đủ vốn sau `activationDeadline` | I1 | đỏ | đỏ |
| như trên | NoStuck | đỏ | đỏ |
| Bỏ timeout của giai đoạn retry | NoStuck | đỏ | đỏ |
| `claimRefund` không đánh dấu đã nhận | I2 | đỏ | đỏ |
| như trên | I3 | **xanh** | đỏ |
| như trên | TokenLedger | **xanh** | đỏ |
| Hoàn toàn bộ vốn góp thay vì theo tỉ lệ | I3 | **xanh** | đỏ |
| như trên | TokenLedger | chưa chạy | đỏ |
| Creator rút hai lần | I3 | đỏ | đỏ |
| như trên | TokenLedger | **xanh** | đỏ |
| `claimRewards` không xoá số dư | TokenLedger | đỏ | đỏ |
| Bỏ kiểm khoảng cách M1 | I5 | **xanh** | đỏ |
| Khoảng cách M1 thiếu 1 giây | I5 | chưa chạy | đỏ |
| D0 chỉ cần sau `fundingDeadline` | I5 | **xanh** | đỏ |
| D0 được bằng `activationDeadline` | I5 | chưa chạy | đỏ |
| Khoá stake ngay ở `proposeReview` | StakeLocked | đỏ | đỏ |
| Không khoá stake ở `acceptReview` | StakeLocked | đỏ | đỏ |

Hai mutation StakeLocked và mutation timeout retry đỏ ngay ở trạng thái sau `setUp`, vì các dự án dựng sẵn đã đi qua đường đó. Đối chứng trên code gốc: cả 9 invariant xanh khi chạy riêng.
