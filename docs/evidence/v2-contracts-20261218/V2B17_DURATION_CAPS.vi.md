# V2-B1.7: trần thời gian, khoảng dư 1 ngày và mốc tiền ra (2026-12-23)

Trạng thái: đã sửa ở v2, chờ deploy. Đây không phải audit và không phải kết luận nghiệm thu.

- Code và test: commit `87f1122c`, cha là `384aa7fa`. Chỉ `MilestoneEscrow.sol` đổi trong `contracts/src` (+27/−7 dòng).
- Công cụ: forge 1.8.4, solc 0.8.30 (`prague`, optimizer 200), fuzz 512 lần, invariant 256 × 64, Halmos 0.3.3, Slither 0.11.6.
- Hằng số, công thức và mốc tiền ra: [V2_SPEC §0.3 và §2.4.1](../../V2_SPEC.vi.md). Từng phát hiện F1–F8: [KNOWN_LIMITATIONS §11](../../KNOWN_LIMITATIONS.md#11-independent-review-2026-12-23-findings-f1f8).

## 1. Kết quả chính

| Việc | Kết quả |
|---|---|
| `forge fmt --check` | sạch |
| `forge test` đầy đủ | 382 qua, 0 thất bại, 34 suite (trước: 361, 32 suite). Forge 1.8.4 đếm mỗi nhóm invariant là một test; đếm từng hàm là 404 (trước: 381) |
| Mutation trên contract | 22/22 bị phát hiện |
| Halmos, `--solver z3` | 5/5 check qua, lặp lại 9/9 lần; 9/9 mutant bị phát hiện |
| Slither so với lần review | cùng danh sách phát hiện (50 đầy đủ, 7 với lệnh trong spec); độ phức tạp constructor 18 → 22 |
| PoC F2, F3, F4 của reviewer | không còn tái hiện, bị từ chối ngay ở constructor |
| PoC F1b của reviewer | **vẫn tái hiện**: kích hoạt được khi chưa enroll; tiền ra bằng timeout |

## 2. Test sát biên

Mọi test nằm trong `contracts/test/V2DurationBounds.t.sol`.

| Hằng số | Được chấp nhận | Bị từ chối | Test |
|---|---|---|---|
| `MAX_FUNDING_DURATION` | T0 + 90 ngày | + 1 giây | `test_Cap_FundingDuration_ExactAcceptedOneSecondOverRejected` |
| `MAX_PROJECT_DURATION` | mốc cuối = T0 + 730 ngày | + 1 giây | `test_Cap_ProjectDuration_ExactAcceptedOneSecondOverRejected` |
| `MAX_REVIEW_PERIOD` | 30 ngày | + 1 giây | `test_Cap_ReviewPeriod_ExactAcceptedOneSecondOverRejected` |
| `MAX_RETRY_PERIOD` | 30 ngày | + 1 giây | `test_Cap_RetryPeriod_ExactAcceptedOneSecondOverRejected` |
| `MILESTONE_BUFFER`, mốc đầu | `ad` + 1 ngày | − 1 giây | `test_Buffer_FirstMilestone_ExactAcceptedOneSecondUnderRejected` |
| `MILESTONE_BUFFER`, mốc sau | D[i−1] + 2R + Y + 1 ngày | − 1 giây | `test_Buffer_LaterMilestone_ExactAcceptedOneSecondUnderRejected` |

Khoảng dư đo trên đường xử lý muộn nhất (F2):

| Tình huống | Mốc sau còn lại |
|---|---|
| Mọi lời gọi đúng giờ | 1 ngày − 1 giây (công thức cũ: 0 giây) |
| Finalize trễ 12 giây | 1 ngày − 13 giây |
| Timeout trễ 1 giờ | 23 giờ − 1 giây |
| Tổng trễ đúng bằng 1 ngày − 1 giây | 0 giây, vẫn nộp được |
| Tổng trễ 1 ngày | quá hạn, dự án sang `Refundable` (giới hạn còn lại) |

## 3. Mutation

Mỗi mutation chạy trong bản sao của `contracts/`, với mọi suite trừ Integration (379 test). K01 và K02 chạy thêm với Integration.

| Mã | Mutation | Test thất bại (ví dụ) |
|---|---|---|
| K01 | bỏ trần góp vốn | `invariant_I1_FundingExitBound`; I1 của Integration |
| K02 | bỏ trần mốc cuối | `invariant_ExitBound_Passive`, `_Slowest`; `NoStuck` của Integration |
| K03 | bỏ trần review | `invariant_ExitBound_Passive`, `_Slowest` |
| K04 | bỏ trần retry | `invariant_ExitBound_Passive`, `_Slowest` |
| K05–K08 | `>` thành `>=` ở từng trần | test sát biên tương ứng |
| K09–K12 | nới từng trần thêm 1 giây | test sát biên tương ứng và một invariant về mốc tiền ra |
| K13 | khoảng dư mốc đầu về 1 giây | `test_Buffer_FirstMilestone_…` |
| K14 | khoảng dư mốc sau về 1 giây | `testFuzz_I5_…`, `testFuzz_M1_SpacingBoundary` |
| K15 | `<` thành `<=` ở kiểm khoảng cách | 18 test |
| K16 | khoảng dư 1 ngày − 1 giây | 9 test |
| K17 | trần 730 ngày áp vào mốc đầu thay vì mốc cuối | `invariant_ExitBound_Passive`, `_Slowest` |
| K18 | công thức bỏ một lần review | 7 test |
| N11 | bỏ kiểm độ dài dữ liệu Registry trả về | `test_N11_OversizedRegistryAnswerRejected` |
| N13 | bỏ kiểm chu kỳ trong `registerProject` | `test_F7_CoordinatorRefusesTermsOfProjectCreatedBeforeIt` |
| N14 | bỏ `nonReentrant` ở `claimRefund` | `test_N14_ClaimRefundIsGuardedAcrossContributors` |
| N19 | bỏ kiểm `Funding` trong `registerProject` | `test_F7_RefundableProjectCannotEnroll` |

Chạy thêm riêng cho mốc đầu với `invariant_I5_MilestoneFitsBeforeNextDeadline` của Integration: bỏ hẳn kiểm tra, hoặc nới 1 giây, đều làm invariant này thất bại.

K03 và K04 không làm Integration thất bại được, vì Coordinator thật buộc chu kỳ 48h/48h.

## 4. Invariant có con số

- `ExitBound.invariant.t.sol`: reviewer EOA, điều khoản bất kỳ mà constructor nhận. Handler còn **thử** tạo dự án vượt từng trần; nếu trần bị bỏ thì dự án đó được giữ lại và làm invariant thất bại.
- `Integration.invariant.t.sol`: Registry, Coordinator và Staking thật. I1 dùng mốc 90 và 97 ngày. `NoStuck` rút cạn mọi dự án hai lần, theo đường thụ động và đường chậm nhất, rồi so với công thức.
- Giới hạn: invariant là kiểm ngẫu nhiên, không phải chứng minh. Công thức còn dựa vào giả định có người gửi các lời gọi permissionless.

## 5. Halmos

- Năm check: hai check cho (a), kích hoạt và hoàn tiền khi đủ vốn không bao giờ cùng được; ba check cho (b), constructor áp đúng khoảng cách và các trần.
- **Phải dùng `--solver z3`.** Với Yices 2.6.4 (mặc định của Halmos), một số lần chạy báo thất bại: lần chạy đầu, 2 trong 6 lần chạy đủ khi máy đang tải nặng, và một số lần chạy từng phần.
  - Hai truy vấn gây thất bại đã được lưu lại. Yices trả `sat`, z3 trả `unsat` cho cả hai.
  - Với một truy vấn, model của Yices (`fundingDeadline = 0x400000`) vi phạm chính khẳng định trong truy vấn, kiểm được bằng số học thường.
  - Chín truy vấn khác mà Yices trả `unsat` thì z3 cũng trả `unsat`.
- Độ nhạy: các mutant K01–K04, K09, K13, K14, K16, K18 đều làm Halmos (z3) thất bại.
- Lệnh, chạy trong `contracts/`:
  ```bash
  FOUNDRY_DYNAMIC_TEST_LINKING=false FOUNDRY_OUT=cache/halmos-out FOUNDRY_CACHE_PATH=cache/halmos-cache \
    halmos --contract MilestoneEscrowWindowsHalmos --forge-build-out cache/halmos-out --loop 4 --solver z3
  ```

## 6. Test cũ phải đổi vì công thức mới

Không test nào bị xoá.

| File | Khẳng định cũ | Khẳng định mới |
|---|---|---|
| `RegressionH1M1.t.sol` | D0 = `ad` + 1 giây được chấp nhận (`test_Boundary_FirstDeadlineOneSecondAfterActivationDeadlineAccepted`) | `ad` + 1 ngày được chấp nhận; `ad` + 1 giây và `ad` + 1 ngày − 1 giây bị từ chối (`…OneDayAfter…`) |
| `RegressionH1M1.t.sol` | FD lớn nhất trả `InvalidMilestoneConfiguration(0)` | trả `FundingDurationTooLong`; khẳng định cũ vẫn được kiểm sau khi tua thời gian tới gần FD |
| `RegressionH1M1.t.sol` | khoảng cách tối thiểu 144 giờ + 1 giây | 7 ngày |
| `MilestoneEscrowDeadlineSpacing.t.sol` | khoảng cách tối thiểu `+ 1` giây; đường muộn nhất kết thúc đúng lúc D1 | `+ 1 ngày`; đường muộn nhất còn đúng 1 ngày − 1 giây |
| `MilestoneEscrowV2.fuzz.t.sol` | M1 `+ 1` giây; I5: kết thúc `≤ D1` | M1 `+ 1 ngày`; I5: kết thúc `+ 1 ngày − 1 giây ≤ D1` |
| `MilestoneEscrowWindows.halmos.t.sol` | (b): D0 > `ad`, bước `+ 1` giây | (b): D0 ≥ `ad` + 1 ngày, bước `+ 1 ngày`, thêm bốn trần |
| `Integration.invariant.t.sol` | I1: đủ vốn thì hoàn được sau `ad`; I5: D0 > `ad`; NoStuck: rút cạn được | I1: mốc 90/97 ngày; I5: D0 ≥ `ad` + 1 ngày; NoStuck: rút cạn trước mốc tính được, vẫn giữ mọi kiểm tra số dư bằng 0 |
| `MilestoneEscrowV2.invariant.t.sol` | I1: hoàn được sau `ad` | thêm mốc bằng số |

## 7. Kích thước và gas

| Contract | Runtime trước (B) | Runtime sau (B) | Còn tới 24.576 B |
|---|---|---|---|
| MilestoneEscrow | 8.603 | 8.699 | 15.877 |
| ProjectRegistry | 15.428 | 15.835 | 8.741 |
| ReviewCoordinator | 17.875 | 17.875 | 6.701 |
| CredentialNFT | 7.389 | 7.389 | 17.187 |
| ReviewerStaking | 5.941 | 5.941 | 18.635 |

- Gas trên Sepolia thật, hai RPC: bảng ở cuối [V2_SPEC §5.2](../../V2_SPEC.vi.md), dữ liệu ở [`v2b17-real-estimates.json`](../v2-spec-20261218/v2b17-real-estimates.json).
- Diễn tập 21 tx trên fork cục bộ: [`v2b17-rehearsal.txt`](../v2-spec-20261218/v2b17-rehearsal.txt). Không ký hay gửi gì lên Sepolia.
