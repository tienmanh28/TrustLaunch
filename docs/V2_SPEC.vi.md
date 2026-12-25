# TrustLaunch v2: đặc tả sửa G2-H1 và M1 (chỉ thiết kế)

- Ngày: 2026-12-18. Nhánh: `docs/v2-spec-20261218`, tách từ `origin/main` `587c69da` (merge PR #24).
- Trạng thái: **ĐẶC TẢ, Owner đã quyết Q1–Q9 (2026-12-18), CHƯA TRIỂN KHAI.** File này không sửa `contracts/src` hay `frontend/src` và không ký, deploy hay push gì. Đây không phải kết luận nghiệm thu: không có mục nào ở đây là PASS.
- Phạm vi: sửa G2-H1 (`docs/KNOWN_LIMITATIONS.md` §9) và M1 (§1) với thay đổi contract nhỏ nhất, thêm kế hoạch triển khai lại miễn phí và lặp lại được. Không dùng proxy upgradeable và không thêm tính năng nào ngoài hai lỗi này.
- Cách gọi trong tài liệu: **V2-A** là đặc tả này. **V2-B** là bước cài đặt contract, test và frontend. **V2-C** là bước triển khai lên Sepolia, cần Owner ký.
- Bằng chứng đo trong lúc thiết kế nằm ở [`docs/evidence/v2-spec-20261218/`](https://github.com/tienmanh28/TrustLaunch/tree/8cf8bea22c5a82590543b77ea0ab3c945575e242/docs/evidence/v2-spec-20261218). Trong đó chỉ có địa chỉ, số liệu công khai và một prototype nháp. Đường dẫn máy cục bộ đã được thay bằng `<scratch>`.
- Công cụ: forge 1.8.4, solc 0.8.30 (`prague`, optimizer 200 runs), Slither 0.11.6, Anvil 1.8.4.

**Cập nhật 2026-12-23 (V2-B1.7).** Phần contract đã được cài trên nhánh `feat/v2-contracts-20261218` và đã deploy lên Sepolia ngày 2026-12-24. Sau review độc lập ngày 2026-12-23, Owner quyết thêm các trần thời gian (§0.3). Khi §0.3 khác một câu viết ngày 2026-12-18 thì §0.3 đúng.

Các mục cần Owner quyết đều có nhãn **[OWNER QUYẾT]**. Ngày 2026-12-18 Owner đã quyết Q1–Q9 (§0.1); bảng §8 ghi quyết định. Các mục **[OWNER QUYẾT]** mới phát sinh trong V2-B ghi ở báo cáo V2-B.

---

## 0. Quyết định của Owner và yêu cầu bổ sung (2026-12-18)

### 0.1 Quyết định Q1–Q9

| # | Quyết định | Ảnh hưởng tới đặc tả |
|---|---|---|
| Q1 | **Có**: `contribute` bắt Escrow đã enroll | §2.1 (a), cách kiểm theo yêu cầu R-3 ở §0.2 |
| Q2 | **Có**: `submissionDeadline[0] > activationDeadline`. Siết thành `≥ activationDeadline + 1 ngày` ngày 2026-12-23 (§0.3) | §2.1 |
| Q3 | **7 ngày**: `ACTIVATION_WINDOW = 7 days`. Demo không phải chờ cửa sổ này (R-1, §5.4) | §2.1 (c), §5.4 |
| Q4 | Tag annotated tên **`v1-sepolia-final`** | §3.1 |
| Q5 | Contributor của demo **là deployer** | §5.4 |
| Q6 | Giữ `contracts/deployments/sepolia/` cho v1, thêm `contracts/deployments/<chainId>/v2.json`, kèm **file chỉ mục** `contracts/deployments/index.json` ánh xạ chainId → phiên bản → đường dẫn manifest | §4.4, §5.6 |
| Q7 | Gas limit = `ceil(max(ước lượng 2 RPC) × 1,3)`; **mô phỏng (`eth_call`) với đúng gas limit đó**; nếu mô phỏng lỗi thì thử lại với × 1,5; vẫn lỗi thì dừng | §5.5 |
| Q8 | Aderyn **chạy một lần** trong V2-B, lưu evidence, không làm cổng CI | §2.7 |
| Q9 | **Có**, verify v1 trên **Sourcify** (không cần key) | §3.3 |

### 0.2 Năm yêu cầu bổ sung cho V2-B

**R-1. Lịch demo theo giờ thực trên Sepolia.** Demo trên Sepolia không tua được thời gian. V2-B phải tính từ code cuối cùng, cho từng giao dịch trong 19 chữ ký: thời điểm sớm nhất được gọi, ví ký, và thời gian phải chờ giữa các nhóm giao dịch. Phải trả lời rõ milestone có được duyệt và chốt trước deadline không, có trích `file:dòng`. Nếu demo phải chờ quá 1 ngày thì đề xuất phương án (kèm phân tích bảo mật) và đánh dấu **[OWNER QUYẾT]**, không tự đổi code.

**R-2. v1 chỉ đọc trên giao diện.** Contract v1 không có admin nên không chặn được trên chain. Giao diện (cả Portfolio Public lẫn Full DApp) phải:
- vẫn đọc và hiển thị project, Escrow, credential v1, có nhãn "v1, đã được thay thế";
- **chặn tạo dự án mới trên Registry v1** và **chặn góp tiền vào Escrow v1** (không hiện nút, và guard trong lớp gửi giao dịch fail-closed nếu địa chỉ đích thuộc manifest v1);
- vẫn cho các luồng rút tiền v1 đang mở (refund, withdraw, claim) để người dùng lấy tiền ra.
Thực hiện ở bước frontend (V2-B3), không thuộc V2-B1.

**R-3. Kiểm enroll trong `contribute` là STATICCALL tới Coordinator immutable.**
- Lời gọi đi qua interface `view` `IEnrollmentCoordinator.isEnrolledEscrow(address)` tới `reviewer`, là `immutable` gán trong constructor. Hàm gọi (`_requireEnrolled`) là `view`, nên solc phát opcode `STATICCALL`.
- Fail-closed: `contribute` bị từ chối trong mọi trường hợp Coordinator không trả về đúng `true`. Lỗi trả về có hai dạng (đính chính 2026-12-23, phát hiện F5):
  - Coordinator revert hoặc trả `false`: `EnrollmentRequired()`.
  - Coordinator trả dữ liệu sai định dạng (rỗng, 31 byte, hoặc bool = 2): revert với dữ liệu rỗng, vì lỗi giải mã không vào `catch`.
  - Không sửa code cho dạng thứ hai: không có tiền nào bị chuyển, và Coordinator thật không trả dữ liệu như vậy. Giao diện phải coi revert rỗng ở `contribute` và `activateProject` là "chưa đăng ký hoặc Coordinator lạ".
- Kiểm tra nằm **trước** `safeTransferFrom` (checks trước interactions).
- **Phân tích reentrancy:**
  1. Trong ngữ cảnh `STATICCALL`, EVM từ chối mọi thay đổi trạng thái (`SSTORE`, `LOG*`, `CREATE*`, `SELFDESTRUCT`, `CALL` có value) ở mọi khung con. Coordinator, kể cả một Coordinator giả do creator dựng, không thể gọi lại một hàm thay đổi trạng thái của Escrow hay token trong lúc kiểm.
  2. Nó chỉ đọc được trạng thái của Escrow đang ở giữa `contribute`. Lúc đó Escrow chưa ghi gì (kiểm tra nằm trước mọi `SSTORE` của `contribute`), nên không có trạng thái dở dang để lợi dụng.
  3. `contribute` vẫn giữ `nonReentrant`. Lời gọi ngoài duy nhất có thể chạy code lạ là `safeTransferFrom` của token, đã có từ v1 và được `nonReentrant` chặn. `activateProject` và `triggerFundingRefund` không có `nonReentrant`, nhưng cả hai chỉ đổi trạng thái sau khi đọc xong và không chuyển token.
  4. Rủi ro còn lại là từ chối dịch vụ: một Coordinator độc hại có thể revert hoặc đốt gas để `contribute` thất bại. Không mất tiền vì chưa có token nào được chuyển. Đây là mô hình tin cậy reviewer đã có ở v1 (KNOWN_LIMITATIONS §2): Escrow chỉ chấp nhận Coordinator có `registry() == msg.sender` lúc tạo.
- V2-B kiểm bằng test: Coordinator giả cố ghi trạng thái trong `isEnrolledEscrow` thì `contribute` revert `EnrollmentRequired()` và không có token nào bị chuyển.

**R-4. Mô phỏng đúng tx deploy ngay trước khi ký.** (Viết lại 2026-12-23 sau khi đọc EIP-7825 và EIP-8037; thay bản cũ có "phương án B".)
- Giới hạn 2^24 = 16.777.216 gas mỗi giao dịch (EIP-7825) **chỉ áp cho execution gas** trên mạng đã có Glamsterdam. State gas (tạo tài khoản, ghi slot mới, lưu code) được tính riêng theo EIP-8037 và không bị trần này. Xem §5.8.
- Vì vậy deploy v2 không cần tách contract, dù tổng gas của nó vượt 2^24 (§5.2).
- Ngay trước V2-C, preflight phải:
  - (a) Ước lượng lại gas bằng bytecode cuối trên 2 RPC, rồi tính gas limit dự định = ước lượng × 1,3. **Không** hạ gas limit về 2^24.
  - (b) **Cổng chặn:** mô phỏng đúng tx đó (cùng `from`, initcode, tham số constructor) với đúng gas limit dự định, trên **cả 2 RPC**. Mỗi RPC chạy cả `eth_estimateGas` và `eth_call`, đều truyền trường `gas`. Bất kỳ lời gọi nào lỗi thì **dừng**, không ký.
  - (c) Nếu lỗi, phân biệt trần gas của **nhà cung cấp RPC** cho lệnh mô phỏng với luật của mạng, bằng cách thử thêm RPC khác. Chỉ tính là mô phỏng được khi có ít nhất 2 nguồn độc lập.
- Phải có `eth_estimateGas` vì `eth_call` không áp trần. Đo ngày 2026-12-23: một tx đốt khoảng 21M gas tính toán vẫn qua `eth_call` trên mainnet, còn `eth_estimateGas` từ chối ở cả hai RPC, trên mainnet lẫn Sepolia. Cũng trên Sepolia, hai tx deploy được chấp nhận. Điều này khớp với cách tách gas của EIP-8037. Bằng chứng: [`v2b16-gas-limit-simulation.txt`](https://github.com/tienmanh28/TrustLaunch/blob/8cf8bea22c5a82590543b77ea0ab3c945575e242/docs/evidence/v2-spec-20261218/v2b16-gas-limit-simulation.txt).
- **Mạng chưa có Glamsterdam:** ước lượng riêng từ đầu, không dùng lại số của Sepolia. Chi phí lưu code ở đó thấp hơn nhiều (200 gas/byte thay vì 1.530), nhưng nếu mạng đã có EIP-7825 thì trần 2^24 áp cho **toàn bộ** gas của giao dịch, và giới hạn initcode là 49.152 byte.

**R-5. Test sát biên và mutation check.**
- Mỗi điều kiện thời gian mới có test ở đúng biên và biên + 1 giây: kích hoạt tại đúng `activationDeadline` thành công, tại `activationDeadline + 1` revert; refund khi đủ vốn tại `activationDeadline` revert, tại `activationDeadline + 1` thành công; công thức M1 tại đúng giá trị tối thiểu được chấp nhận, tại tối thiểu − 1 revert; mỗi trần ở §0.3 tại đúng trần được chấp nhận, tại trần + 1 giây revert.
- Mutation thủ công cho từng lớp chặn mới (đổi `>` thành `>=`, bỏ một kiểm tra, đảo điều kiện). Mỗi mutation phải làm ít nhất một test đỏ. Bảng mutation → test bắt được nằm trong báo cáo V2-B.

### 0.3 Quyết định sau review độc lập (2026-12-23)

Review tìm ra 8 điểm, F1–F8. Trong đó F3 (Medium) là: thời hạn không có trần, nên tiền có thể kẹt vô thời hạn. Owner quyết thêm năm hằng số trong `MilestoneEscrow`, kiểm ở constructor. Commit `87f1122c`.

| Hằng số | Giá trị | Điều kiện (T0 = thời điểm tạo) | Lỗi khi vi phạm |
|---|---|---|---|
| `MAX_FUNDING_DURATION` | 90 ngày | `fundingDeadline ≤ T0 + 90 ngày` | `FundingDurationTooLong(latest, actual)` |
| `MAX_PROJECT_DURATION` | 730 ngày | deadline của milestone **cuối** `≤ T0 + 730 ngày` | `ProjectDurationTooLong(latest, actual)` |
| `MAX_REVIEW_PERIOD` | 30 ngày | `reviewPeriod ≤ 30 ngày`, mọi loại reviewer | `ReviewPeriodTooLong(maximum, actual)` |
| `MAX_RETRY_PERIOD` | 30 ngày | `retryPeriod ≤ 30 ngày`, mọi loại reviewer | `RetryPeriodTooLong(maximum, actual)` |
| `MILESTONE_BUFFER` | 1 ngày | `D[0] ≥ activationDeadline + 1 ngày`; `D[i] ≥ D[i-1] + 2R + Y + 1 ngày` | `DeadlineSpacingTooShort(index, required, actual)` |

- R là `reviewPeriod`, Y là `retryPeriod`. Khoảng dư 1 ngày thay cho `+ 1` giây trước đây.
- Owner giữ đường reviewer EOA và không thêm tính năng nào khác.
- Với các trần này, mọi khoản tiền có mốc ra tính được bằng số: xem §2.4.
- Cách xử lý từng phát hiện F1–F8: [KNOWN_LIMITATIONS §11](./KNOWN_LIMITATIONS.md#11-independent-review-2026-12-23-findings-f1f8). Bằng chứng test, mutation, Halmos và gas: [V2B17_DURATION_CAPS](https://github.com/tienmanh28/TrustLaunch/blob/8cf8bea22c5a82590543b77ea0ab3c945575e242/docs/evidence/v2-contracts-20261218/V2B17_DURATION_CAPS.vi.md).

---

## 1. Gate 1: phụ thuộc giữa các contract đã deploy

### 1.1 Ai tạo ai, ai giữ địa chỉ của ai

```mermaid
graph TD
  U[MockUSDC<br/>Phase 1] -->|immutable fundingToken| R[ProjectRegistry]
  R -->|"new MilestoneEscrow (factory)"| E[MilestoneEscrow ×N]
  R -->|immutable registry| C[ReviewCoordinator]
  C -->|"new ReviewerStaking (factory)"| S[ReviewerStaking]
  C -->|immutable coordinator| N[CredentialNFT]
  R -->|"immutable registry (đọc qua coordinator.registry())"| N
  E -.->|immutable reviewer = Coordinator,<br/>enrollmentRegistry = Registry| C
  P5[Phase 5: ProjectToken, VestingVault,<br/>Governor, Timelocked, Bootstrap, Config] -.-|không phụ thuộc| R
```

| Quan hệ | Loại | Vị trí |
|---|---|---|
| Registry giữ MockUSDC | `IERC20 public immutable fundingToken`, gán trong constructor | `contracts/src/ProjectRegistry.sol:33`, `:56-59` |
| Registry tạo Escrow | `new MilestoneEscrow(...)` trong `createProject` | `ProjectRegistry.sol:81`, `:92-102` |
| Registry lưu Escrow | storage mapping `projects` | `ProjectRegistry.sol:35` |
| Escrow giữ token, creator, reviewer, enrollmentRegistry và các tham số | `immutable` | `contracts/src/MilestoneEscrow.sol:63-71` |
| Escrow kiểm tra Coordinator khi được tạo | gọi `registry()` trên reviewer, so với `msg.sender` | `MilestoneEscrow.sol:148-165` |
| Coordinator giữ Registry, token, Staking và policyHash | `immutable` | `contracts/src/ReviewCoordinator.sol:19-22` |
| Coordinator tạo Staking | `new ReviewerStaking(token, address(this))` | `ReviewCoordinator.sol:164-170`, `:168` |
| Staking giữ token và Coordinator | `immutable` | `contracts/src/ReviewerStaking.sol:20-21`, `:77` |
| CredentialNFT giữ Coordinator và Registry | `immutable`, Registry đọc một lần từ `coordinator_.registry()` | `contracts/src/CredentialNFT.sol:29-31`, `:52-57` |

Lưu ý ràng buộc theo vòng: Registry không biết Coordinator (Coordinator nhận Registry ở constructor). Vì thế mỗi Escrow chỉ biết Coordinator qua tham số `reviewer` truyền vào `createProject`.

### 1.2 So bytecode v1 với v2 (đo thực tế)

Cách so: build `main` (v1) và một bản nháp v2 (cherry-pick M1 cộng prototype H1 ở §2) bằng cùng compiler. So initcode, runtime, và runtime sau khi bỏ CBOR metadata. Bằng chứng: [`gate1-bytecode.txt`](https://github.com/tienmanh28/TrustLaunch/blob/8cf8bea22c5a82590543b77ea0ab3c945575e242/docs/evidence/v2-spec-20261218/gate1-bytecode.txt).

| Contract | Initcode giống | Runtime giống | Runtime giống khi bỏ metadata | Kết luận |
|---|---|---|---|---|
| MilestoneEscrow | không | không | không | code đổi |
| ProjectRegistry | không | không | không | code đổi (vì nhúng initcode của Escrow) |
| ReviewCoordinator | không | không | **có** | chỉ đổi metadata (import Escrow) |
| CredentialNFT | không | không | **có** | chỉ đổi metadata |
| ReviewerStaking | có | có | có | giữ nguyên |
| MockUSDC | có | có | có | giữ nguyên |
| Toàn bộ Phase 5 (6 contract) | có | có | có | giữ nguyên |

### 1.3 Danh sách deploy lại và giữ nguyên

**Phải deploy lại (V2-C):**
1. `ProjectRegistry`: code đổi.
2. `ReviewCoordinator`: giữ `registry` immutable nên phải trỏ sang Registry mới. Deploy lại Coordinator thì `ReviewerStaking` mới cũng được tạo theo. Bytecode Staking giống v1, nhưng nó là contract con bắt buộc, không ký riêng.
3. `CredentialNFT`: giữ `coordinator` và `registry` immutable của v1, nên phải có bản mới cho v2.
4. Mọi `MilestoneEscrow` mới: được tạo qua `createProject` trên Registry v2.

**Giữ nguyên:**
- `MockUSDC`: bytecode không đổi, Registry v2 nhận địa chỉ cũ qua constructor.
- Phase 5 sandbox: không phụ thuộc Phase 3 hay Escrow.
- Các contract v1 và Escrow v1 vẫn chạy. Chúng **không bị xoá được** (không có admin hay selfdestruct). Frontend sẽ gắn nhãn "superseded".

### 1.4 Số dư Mock USDC còn dùng được không

Có. Số dư nằm trong storage của MockUSDC, không nằm trong Registry. Registry v2 dùng đúng token đó.
- Đọc trên cả publicnode và Tenderly ở block 12357595-12357597, hai nguồn khớp nhau ([`gate5-balances.txt`](https://github.com/tienmanh28/TrustLaunch/blob/8cf8bea22c5a82590543b77ea0ab3c945575e242/docs/evidence/v2-spec-20261218/gate5-balances.txt)):
  - creator `0x3Ca4…71Ce` có 1.837,999999 mUSDC;
  - deployer `0x778e…F008` và reviewer `0x87Dd…A270` có 0.
- `faucet()` cho 1.000 mUSDC mỗi lần, cách nhau tối thiểu 1 ngày, tổng tối đa 10.000 mUSDC mỗi địa chỉ (`contracts/src/mocks/MockUSDC.sol:61`).
  - Deployer chưa dùng faucet.
  - Reviewer đã nhận 1.000 mUSDC; lần gần nhất là `lastFaucetAt` 1790281716, nên đã qua cooldown.
- Hai luồng giữ nguyên ở v1 và không được chuyển sang v2:
  - mUSDC đang nằm trong Escrow v1;
  - stake trong ReviewerStaking v1. Ở ba ví trên, principal, locked, pendingWithdrawal và rewardCredit đều bằng 0.
- Ai còn tiền ở v1 thì rút theo luồng v1.

---

## 2. Gate 2: thiết kế sửa contract

Toàn bộ thay đổi mã nguồn nằm trong **một file**, `MilestoneEscrow.sol`. Prototype nháp có +57/−13 dòng, đã gồm M1: [`escrow-v2-prototype.diff`](https://github.com/tienmanh28/TrustLaunch/blob/8cf8bea22c5a82590543b77ea0ab3c945575e242/docs/evidence/v2-spec-20261218/escrow-v2-prototype.diff). Registry, Coordinator, Staking và CredentialNFT không sửa mã nguồn; chúng chỉ đổi bytecode vì metadata và initcode nhúng (§1.2).

### 2.1 G2-H1: hạn kích hoạt

Nhắc lại lỗi (KNOWN_LIMITATIONS §9). Escrow Phase 3 có thể đã đủ vốn mà không bao giờ `Active` được:
- **Trường hợp A:** contributor góp trước khi creator enroll ở Coordinator, rồi creator không bao giờ enroll.
- **Trường hợp B:** chu kỳ review hoặc retry khác 48h, nên `registerProject` revert `UnsupportedProjectTerms`.

Khi đủ vốn, `triggerFundingRefund` revert `FundingGoalExceeded`, nên tiền bị khoá vĩnh viễn.

Thiết kế có ba lớp.

**(a) Chặn nguồn gốc trường hợp A: chỉ cho góp sau khi đã enroll.** Trong `contribute`, khi `enrollmentRegistry != address(0)`, gọi `_requireEnrolled()` (cùng logic try/catch fail-closed mà `activateProject` đang dùng). Escrow dùng reviewer cũ, với `enrollmentRegistry == 0`, không đổi hành vi. Q1: Owner đã quyết **có**. Cách gọi theo R-3 (§0.2).

**(b) Chặn nguồn gốc trường hợp B: kiểm tra điều kiện ngay khi tạo Escrow.**
- Trong nhánh Coordinator của constructor Escrow, đọc `REVIEW_PERIOD()` và `RETRY_PERIOD()` của Coordinator qua try/catch lồng nhau.
- Nếu khác `reviewPeriod_`/`retryPeriod_`, hoặc Coordinator không có hai hàm này, revert `UnsupportedCoordinatorTerms()`.

**(c) Lối thoát chung (defense in depth): `activationDeadline`.**

```
ACTIVATION_WINDOW   = 7 days                                    (hằng số)   Q3: 7 ngày
activationDeadline  = fundingDeadline + ACTIVATION_WINDOW       (immutable, tính trong constructor)

activateProject():       cho phép khi   state == Funding ∧ totalContributed == fundingGoal ∧ enrolled ∧ now ≤ activationDeadline
triggerFundingRefund():  now ≤ fundingDeadline                               → revert DeadlineNotReached      (như v1)
                         totalContributed <  goal                            → Refundable(FundingFailed)      (như v1)
                         totalContributed == goal ∧ now ≤ activationDeadline → revert ActivationWindowOpen
                         totalContributed == goal ∧ now >  activationDeadline → Refundable(ActivationDeadlineMissed)
```

- **Ai được gọi refund:** bất kỳ ai, như v1. `triggerFundingRefund` vẫn permissionless và giữ nguyên tên hàm, nên ABI và UI không đổi tên. Sau đó từng contributor tự rút phần của mình bằng luồng refund hiện có.
- **Chuyển trạng thái:** `Funding → Refundable` qua `_enterRefundable(reason)` có sẵn (`MilestoneEscrow.sol:396-402`). Không thêm trạng thái mới, chỉ thêm giá trị enum `RefundReason.ActivationDeadlineMissed` vào cuối enum, nên các giá trị cũ giữ nguyên.
- **Event:** dùng lại event `ProjectMadeRefundable` hiện có với reason mới. Không thêm event mới; indexer chỉ cần ánh xạ thêm một giá trị enum.
- **Hai cửa sổ không chồng nhau:** kích hoạt chỉ khi `now ≤ ad`, refund khi đủ vốn chỉ khi `now > ad`. Khi Escrow đã đủ vốn và đã enroll, ở mọi thời điểm có đúng một lối đi. Nếu đủ vốn mà không kích hoạt được thì phải chờ tới `ad + 1` mới có lối hoàn tiền.
- **Stake của reviewer:** không bị ảnh hưởng.
  - Stake chỉ bị khoá ở `acceptReview` (`ReviewCoordinator.sol:335`), mà bước đó cần Escrow `Active`.
  - Khi Escrow còn `Funding` thì không có stake nào bị khoá, nên không cần xử lý.
- **Ngân sách review của creator** (khoản đã kéo vào Coordinator lúc `registerProject`) được lấy lại bằng `closeProjectBudget` (`ReviewCoordinator.sol:405`), vì hàm này chấp nhận Escrow `Refundable`, rồi `claimProjectRefund` (`:422`). Test prototype đã chạy qua luồng này: hoàn đủ 20 mUSDC.
- **Ràng buộc mới cho mốc 0:** `submissionDeadline[0] ≥ activationDeadline + 1 ngày` (§0.3; bản 2026-12-18 chỉ đòi `> activationDeadline`).
  - Nếu không có ràng buộc này, một Escrow kích hoạt ở giây cuối có thể có mốc 0 đã quá hạn.
  - Kích hoạt đúng giây cuối thì creator vẫn còn ít nhất 1 ngày để nộp mốc 0. Bản cũ có thể chỉ còn 1 giây (F6).
  - Ràng buộc này cũng xử lý luôn G2-L1. Q2: Owner đã quyết **có**.
- **Tràn số:** `fundingDeadline` lớn tới mức cộng 7 ngày bị tràn `uint64` thì constructor revert `InvalidFundingConfiguration()`; nhỏ hơn mức đó nhưng quá 90 ngày thì revert `FundingDurationTooLong`. Trần 30 ngày của hai chu kỳ cũng loại trường hợp phép ép `uint64` của `reviewDeadline`/`retryDeadline` quay vòng (F4).

**Điều kiện của (a) và (b) (đính chính 2026-12-23, F1).** Hai lớp này chỉ có tác dụng khi địa chỉ `reviewer` **đã có code** lúc tạo Escrow. Địa chỉ CREATE của Coordinator sắp deploy tính trước được. Dự án tạo trong khoảng giữa lúc deploy Registry và lúc deploy Coordinator có `enrollmentRegistry = 0` vĩnh viễn, nên bỏ qua (a) và (b). Bước kiểm `projectCount()` ở §5.1 phát hiện trường hợp này, và các trần ở §0.3 bảo đảm tiền vẫn ra được.

Khi đã có (a) và (b), không ai góp được vào Escrow chưa enroll, và Escrow đã enroll thì ai cũng kích hoạt được (`activateProject` permissionless). Vậy (c) để làm gì? Đó là lối thoát có thời hạn cho mọi lý do khiến việc kích hoạt thất bại mà ta chưa lường trước, ví dụ Coordinator trả lời sai. Có (c) thì bất biến I1 (§2.4) đúng mà không phụ thuộc vào (a) hay (b).

### 2.2 Đặt kiểm tra điều kiện (terms) ở đâu: trong constructor Escrow, không ở Registry

| Tiêu chí | Constructor Escrow (chọn) | ProjectRegistry |
|---|---|---|
| Biết Coordinator? | Có, vì `reviewer_` là Coordinator và nhánh này đã gọi `registry()` (`MilestoneEscrow.sol:148-165`) | Không. Registry không giữ địa chỉ Coordinator, và thêm vào sẽ tạo phụ thuộc vòng khi khởi tạo (Coordinator cần Registry trước) |
| Đổi mã nguồn | Chỉ Escrow, vốn đã phải đổi | Thêm cả Registry |
| Phủ mọi factory | Có, mọi nơi gọi `new MilestoneEscrow` | Chỉ phủ Registry |
| Lỗi có kiểu | `UnsupportedCoordinatorTerms()`; thiếu API cũng trả lỗi có kiểu (đã sửa trong prototype) | — |

### 2.3 M1: khoảng cách giữa các deadline

- Nguồn: nhánh `v2/m1-deadline-regression`, gồm `022e8d20` (test hồi quy, ban đầu thất bại) và `10b68a2c` (sửa trong `MilestoneEscrow.sol`, +9 dòng). Nhánh này tách từ `8a7055cc`.
- Công thức hiện hành (§0.3): với `i ≥ 1`, `D[i] ≥ D[i-1] + 2·reviewPeriod + retryPeriod + 1 ngày`. Bản 2026-12-18 dùng `+ 1` giây. Nếu vi phạm thì revert `DeadlineSpacingTooShort(index, required, actual)`.
  - Đường hợp lệ muộn nhất là: nộp ở `D[i-1]`, reviewer hết hạn sau `R`, retry kéo dài `Y`, rồi review lần hai thêm `R`.
  - Đường này mất đúng `2R + Y + 1` giây, vì timeout chỉ chạy được từ `reviewDeadline + 1`. Với công thức mới, mốc sau còn **1 ngày − 1 giây** khi mọi lời gọi đều đúng giờ. Với công thức cũ thì còn 0 giây (F2).
- Với 48h/48h, khoảng cách tối thiểu là đúng 7 ngày.
- **Giới hạn còn lại:** khoảng dư bị trừ bởi **tổng** độ trễ của các lời gọi timeout và finalize. Trễ tổng cộng quá 1 ngày − 1 giây thì mốc sau vẫn quá hạn, và ai cũng đẩy được dự án sang `Refundable`.
  - `processMilestoneTimeout` và `finalizeMilestone` đều permissionless, nên creator tự gọi được mà không phải chờ ai.
  - Với dự án dùng Coordinator, creator cũng nên nộp sớm hơn hạn chót.
- Cách đưa vào V2-B: cherry-pick không tự commit (`git cherry-pick -n 022e8d20 10b68a2c`) rồi commit lại với message mới.
  - Đã thử: áp dụng sạch lên `587c69da`.
  - Lý do không cherry-pick thẳng: message gốc của `10b68a2c` có chuỗi skip của Cloudflare. Quy định cấm ghi chuỗi đó vào commit message, và trên `main` nó sẽ chặn build ngoài ý muốn.
- Ghép với H1: điều kiện `i ≥ 1` ở trên là của M1. Mốc 0 dùng ràng buộc `≥ activationDeadline + 1 ngày` ở §2.1.

### 2.4 Bất biến (V2-B viết thành invariant/fuzz test của Foundry)

| # | Bất biến | Cách kiểm |
|---|---|---|
| I1 | Tiền trong Escrow `Funding` có đường ra không muộn hơn một mốc tính bằng số (T0 là lúc tạo, t là lúc đang xét): thiếu vốn thì hoàn được từ `max(t, T0 + 90 ngày) + 1 giây`; đủ vốn mà chưa kích hoạt thì từ `max(t, T0 + 97 ngày) + 1 giây`. Từ `activationDeadline + 1`, bất kỳ ai cũng đưa Escrow `Funding` sang `Refundable` được. Khi đã `Active`, có đường timeout và refund (v1) hoặc đường `Completed`. | Handler gồm contribute, activate, refund và warp. Ở `t > ad`, nếu còn `Funding` thì `triggerFundingRefund` phải thành công. |
| I2 | Không ai rút quá phần đã góp: tiền refund của mỗi contributor ≤ số đã góp. | Ghi lại số góp và số rút theo từng actor. |
| I3 | Bảo toàn: `totalCreatorWithdrawn + totalRefunded ≤ totalContributed`, và số dư token của Escrow ≥ phần còn nợ (creator được rút cộng quỹ refund còn lại). | Invariant trên state của Escrow và `balanceOf`. |
| I4 | Hai cửa sổ không chồng nhau: không có `t` nào mà cả `activateProject` và refund khi đủ vốn cùng thành công. | Fuzz `t` quanh `ad` (`ad-1`, `ad`, `ad+1`). |
| I5 | M1 không tái diễn: nếu creator nộp đúng hạn và mọi lời gọi timeout/finalize được gửi ngay khi có thể, mốc `i` kết thúc trước `D[i+1]` ít nhất 1 ngày − 1 giây. | Fuzz R, Y và dãy D mà constructor chấp nhận; mô phỏng đường muộn nhất. |
| I6 | Mốc tiền ra: từ **mọi** trạng thái tới được, Escrow tới `Refundable` hoặc `Completed` không muộn hơn công thức ở §2.4.1. | `ExitBound.invariant.t.sol` (reviewer EOA, điều khoản bất kỳ) và `NoStuck` trong `Integration.invariant.t.sol` (Coordinator thật). |

#### 2.4.1 Công thức mốc tiền ra

Xét một Escrow tạo lúc T0, đang ở trạng thái bất kỳ tại thời điểm t. Giả sử từ t trở đi, có người gửi mỗi lời gọi permissionless (`triggerFundingRefund`, `processMilestoneTimeout`, `finalizeMilestone`) ngay giây đầu tiên contract cho phép. Khi đó Escrow tới `Refundable` hoặc `Completed` không muộn hơn:

```
mốc tiền ra = max(t, T0 + MAX_PROJECT_DURATION) + 2·MAX_REVIEW_PERIOD + MAX_RETRY_PERIOD + 2 giây
            = max(t, T0 + 730 ngày) + 90 ngày + 2 giây
```

| Trường hợp | Mốc muộn nhất |
|---|---|
| Không ai gọi trễ, chu kỳ tối đa 30/30 ngày | T0 + 820 ngày + 2 giây |
| Không ai gọi trễ, chu kỳ 48h/48h của Coordinator | T0 + 736 ngày + 2 giây |

- **Vì sao có `max(t, …)`:** contract không tự chạy. Nếu trước đó không ai gọi gì thì đồng hồ tính lại từ lúc có người gọi.
- **"Ra được" nghĩa là gì:** tiền chuyển sang trạng thái mà chủ của nó tự rút được. Contributor vẫn phải tự gọi `claimRefund`, creator tự gọi `withdrawReleasedFunds`.
- **Stake của reviewer:** cộng thêm 48 giờ chờ rút của `ReviewerStaking`, tính từ lúc yêu cầu rút.
- **Hai mốc trong bảng là chặt:** hai unit test đi đúng tới từng giây của chúng (`test_ExitBound_ReachedExactlyAtTheCaps`, `test_ExitBound_ReachedExactlyWithCoordinatorTerms`).
- **Invariant đỏ khi bỏ trần:** bỏ riêng từng trần trong bốn trần thì ít nhất một invariant hoặc test về mốc tiền ra thất bại. Bảng mutation ở [V2B17_DURATION_CAPS](https://github.com/tienmanh28/TrustLaunch/blob/8cf8bea22c5a82590543b77ea0ab3c945575e242/docs/evidence/v2-contracts-20261218/V2B17_DURATION_CAPS.vi.md).

### 2.5 Các kịch bản tấn công và kết luận

| Kịch bản | v1 | v2 (theo thiết kế, bằng chứng từ prototype) |
|---|---|---|
| Creator không bao giờ kích hoạt hoặc enroll | Trường hợp A khoá tiền vĩnh viễn | Không góp được trước khi enroll (Q1), với dự án tạo khi Coordinator đã có code (F1, §2.1). Nếu đã enroll thì ai cũng kích hoạt được. Bất kỳ lý do nào khiến việc kích hoạt thất bại đều có lối ra từ `ad+1` (`test_Regression_H1_FundedNotActivatedRefundableAfterActivationDeadline`). |
| Contributor refund sớm | Revert trước `fundingDeadline` | Revert `DeadlineNotReached` trước FD. Nếu đủ vốn thì revert `ActivationWindowOpen` tới hết `ad`. Không có đường rút riêng khi còn `Funding`. |
| Front-run ở deadline | — | Hai cửa sổ không chồng nhau (I4). Ở `ad` chỉ kích hoạt được, ở `ad+1` chỉ refund được. Ai gửi trước thì không quan trọng, vì giao dịch còn lại revert và trạng thái vẫn nhất quán. Validator chỉ dịch được timestamp trong phạm vi slot 12 giây, nên chỉ đổi được ai thắng đúng tại biên, không rút được tiền sai. |
| Creator kích hoạt ở giây cuối | — | Hợp lệ tại `now == ad` (`test_Regression_H1_ActivationAtLastSecond`). Mốc 0 ≥ `ad` + 1 ngày (§0.3) nên creator luôn còn ít nhất 1 ngày để nộp. Nếu creator đặt D0 sát mức tối thiểu mà không nộp kịp thì người chịu rủi ro là chính creator (timeout dẫn tới refund cho contributor), không phải contributor. |
| Reviewer bỏ dở | Có đường timeout, nhưng M1 có thể làm mốc sau hết hạn trước | Khi còn `Funding` thì không có reviewer nào tham gia. Khi `Active`, đường timeout và retry của v1 giữ nguyên. M1 chừa 1 ngày − 1 giây cho mốc sau trên đường muộn nhất; tổng độ trễ của timeout và finalize vượt mức đó thì mốc sau vẫn quá hạn (F2, §2.3). Stake chỉ khoá sau `acceptReview`. |
| Đăng ký Escrow với điều kiện mà Coordinator từ chối | Trường hợp B: tạo được, góp được, rồi khoá | Revert ngay ở `createProject` (`test_Regression_H1_UnsupportedTermsRejectedAtCreation`), nếu Coordinator đã có code. |
| Đặt thời hạn cực xa hoặc chu kỳ cực dài (F3, F4) | Tiền kẹt vô thời hạn | Revert ngay ở constructor (§0.3; `test_F3_CanonicalFarDeadlinesRejected`, `test_F4_F1a_HugeOrWrappingPeriodsRejected`). |
| Tạo dự án trỏ tới địa chỉ Coordinator **trước khi** Coordinator được deploy (F1) | Bỏ qua kiểm enroll | Vẫn bỏ qua được kiểm enroll và chu kỳ, nhưng tiền ra được theo §2.4.1. Bước deploy kiểm `projectCount()` (§5.1), giao diện gắn nhãn cảnh báo (§4.5). |

Đây là kết luận từ phân tích thiết kế và từ test chạy trên prototype nháp (§2.6). Nó **không** phải nghiệm thu và **không** phải audit.

### 2.6 Bốn test known-issue thành test hồi quy

`contracts/test/KnownIssues.t.sol` hiện kiểm hành vi lỗi: 4/4 qua trên `main` (forge 1.8.4).
- Trên `main` của v2, file này được thay bằng bản hồi quy, kiểm hành vi đúng.
- Bản kiểm hành vi lỗi chỉ còn chạy ở worktree của tag v1 (§3).
- Prototype: [`KnownIssues.v2-regression.t.sol.txt`](https://github.com/tienmanh28/TrustLaunch/blob/8cf8bea22c5a82590543b77ea0ab3c945575e242/docs/evidence/v2-spec-20261218/KnownIssues.v2-regression.t.sol.txt).

| Test v1 (kiểm lỗi) | Test v2 (hồi quy) |
|---|---|
| H1 góp trước khi enroll | `test_Regression_H1_ContributeBeforeEnrollmentReverts` |
| H1 điều kiện không hợp lệ (72h) | `test_Regression_H1_UnsupportedTermsRejectedAtCreation` |
| H1 đủ vốn nhưng không refund được | `test_Regression_H1_FundedNotActivatedRefundableAfterActivationDeadline` (biên `ad`/`ad+1`, event, Alice nhận đủ 100 mUSDC, creator lấy lại 20 mUSDC ngân sách) |
| M1 deadline sát nhau | `test_Regression_M1_TightDeadlinesRejectedAtConstruction` |
| (mới) | `test_Regression_H1_ActivationAtLastSecond`, `test_Regression_H1_UnderfundedRefundUnchanged`, `test_Regression_H1_FirstDeadlineMustFollowActivationDeadline` |

Kết quả trên prototype nháp, ngoài repo (forge 1.8.4):
- 7 test hồi quy cộng 4 test khoảng cách của nhánh M1: 11/11 qua.
- Toàn bộ suite: 332 qua, 8 thất bại ([tóm tắt](https://github.com/tienmanh28/TrustLaunch/blob/8cf8bea22c5a82590543b77ea0ab3c945575e242/docs/evidence/v2-spec-20261218/gate2-prototype-fulltest-summary.txt)).
  - 8 thất bại tương ứng 5 test riêng biệt. 3 test bị đếm hai lần vì `D2MWaitingWindowTest` kế thừa `ReviewCoordinatorTest`.
  - Cả 5 test cố ý dựa vào hành vi cũ (góp trước enroll, chu kỳ 72h, Coordinator cũ không có `REVIEW_PERIOD`). V2-B viết lại chúng:
    - `testAtomicRegistrationFailureAndActivationRequiresEnrollment`
    - `testRawActivationCannotBorrowAnotherEscrowsAcknowledgement`
    - `testUnsupportedPeriodsCannotEnroll`
    - `D2OfflinePreparation.testD2CreationAndHigh1Guards`
    - `ProjectRegistry.testOldCoordinatorWithoutProofFailsClosed`: bản tóm tắt ghi revert không kiểu vì lượt chạy đó trước khi thêm `_termsMatch`; prototype hiện revert `UnsupportedCoordinatorTerms()`.
- Cả 4 invariant suite hiện có đều qua.

### 2.7 Ước lượng cho V2-B

**Số đo thật sau V2-B1.7 (`87f1122c`).** Các ước lượng bên dưới là của ngày 2026-12-18, giữ làm lịch sử.
- `MilestoneEscrow.sol` ở V2-B1.7: +27/−7 dòng so với `384aa7fa`. Không file nào khác trong `contracts/src` đổi.
- Runtime: Escrow 8.699 B (còn 15.877 B tới giới hạn EIP-170 là 24.576 B), Registry 15.835 B (còn 8.741 B), Coordinator 17.875 B, Staking 5.941 B, CredentialNFT 7.389 B.
- `forge test`: 382 qua, 0 thất bại, 34 suite (Forge 1.8.4 đếm mỗi nhóm invariant là một test; đếm từng hàm là 404).
- Slither: danh sách phát hiện giống lần review (7 với lệnh dưới đây, 50 khi không lọc). Khác biệt duy nhất là độ phức tạp của constructor, 18 → 22.
- Halmos phải chạy với `--solver z3`. Yices 2.6.4, solver mặc định, đôi khi trả phản ví dụ vi phạm chính truy vấn. Chi tiết ở [V2B17_DURATION_CAPS](https://github.com/tienmanh28/TrustLaunch/blob/8cf8bea22c5a82590543b77ea0ab3c945575e242/docs/evidence/v2-contracts-20261218/V2B17_DURATION_CAPS.vi.md).

- **Contract:** 1 file, khoảng +57/−13 dòng (`MilestoneEscrow.sol`). Runtime trên prototype: Escrow 8.603 B, Registry 15.350 B, Coordinator 17.875 B, CredentialNFT 7.389 B, đều dưới 24.576 B.
- **Test:** khoảng 22 test (7 hồi quy, 4 khoảng cách, 5 viết lại, 1 invariant suite mới cho I1-I4, 2 fuzz cho I4 và I5), khoảng 450-600 dòng test.
- **Frontend:** khoảng 10 file (§4).
- **Phân tích tĩnh:**
  - Slither: chạy cùng lệnh trên v1 và v2: `slither . --filter-paths "lib/|test/|script/" --exclude-informational --exclude-optimization --exclude-low`.
    - Tiêu chí: không có phát hiện mới mức ≥ Medium.
    - Đo trên prototype: v1 có 7, v2 có 7, nội dung giống nhau ([v1](https://github.com/tienmanh28/TrustLaunch/blob/8cf8bea22c5a82590543b77ea0ab3c945575e242/docs/evidence/v2-spec-20261218/gate2-slither-v1.txt), [prototype](https://github.com/tienmanh28/TrustLaunch/blob/8cf8bea22c5a82590543b77ea0ab3c945575e242/docs/evidence/v2-spec-20261218/gate2-slither-prototype.txt)).
    - `reentrancy-no-eth` ở `contribute` là cảnh báo đã có từ trước và được `nonReentrant` chặn.
  - Aderyn: Q8, Owner đã quyết chạy một lần trong V2-B (nếu cài được miễn phí), lưu kết quả vào evidence, không làm cổng CI.

---

## 3. Gate 3: giữ v1 và v2 cùng kiểm chứng được

### 3.1 Tag trước khi sửa src

- Tag `v1.0.0` hiện có (`4f451b64`, 2026-11-05, PR #5) có trước Phase 5 và 6, nên **không** tái tạo được CredentialNFT v1 hay bộ Phase 5.
- Cần tag mới trên commit `main` cuối cùng trước commit sửa `contracts/src` đầu tiên của V2-B. Commit đó hiện là `587c69da`; nếu đặc tả này được merge thì là commit merge của nó, vì chỉ đổi docs, không đổi bytecode.
- Tên: `v1-sepolia-final` (Q4, Owner đã quyết), tag annotated. Owner cho phép push riêng tag này trong V2-B1.

### 3.2 Script verify và tài liệu

- `frontend/scripts/verify-credential-publication.ts`:
  - Hiện ghim địa chỉ CredentialNFT v1 `0xF4AC…c9a5` và đọc `contracts/out` của `main`. Sau khi sửa src, `main` không tái tạo được v1 nữa.
  - V2-B tách thành script `verify-deployment.ts --manifest <file>` đọc manifest theo chain id (§5.5).
  - v1 chạy từ worktree của tag `v1-sepolia-final`: `git worktree add ../v1-sepolia-final v1-sepolia-final`, rồi build như KNOWN_LIMITATIONS §6. Phase 3 build không remapping; CredentialNFT build mặc định.
  - v2 chạy từ `main`.
- `frontend/src/preflight/credentialDeploy.test.ts` (`:115` ghim initcode keccak `0x37dade22…`) **sẽ thất bại trên `main`** ngay khi sửa src. V2-B chuyển việc ghim v1 sang lệnh verify theo tag, và chỉ ghim lại hash v2 sau khi V2-C deploy xong.
- Tài liệu: README, `EVIDENCE_INDEX.md` và KNOWN_LIMITATIONS trỏ v1 tới tag `v1-sepolia-final` và v2 tới `main`.

### 3.3 Verify trên Etherscan và Sourcify

- Cập nhật 2026-12-23: cả 7 contract v1 đã `exact_match` trên Sourcify; link ở [bằng chứng V2-B2](./evidence/v2-deploy-20261223/README.md).
- Hiện trạng lúc viết spec (đọc API Sourcify v2 ngày 2026-12-18): 7 contract v1 đều chưa verify. Danh sách: MockUSDC, Registry, Coordinator, Staking, CredentialNFT, ProjectToken, TimelockedGovernor.
- Không kiểm được Etherscan vì API trả 429 (vượt giới hạn mỗi giờ). V2-C cần kiểm lại.
- **Sourcify:** không cần key: `forge verify-contract --verifier sourcify`. Ưu tiên chạy trước.
- **Etherscan:** cần API key miễn phí do Owner tự tạo.
  - Key chỉ nằm trong biến môi trường của phiên shell (`ETHERSCAN_API_KEY`), không ghi vào repo hay `.env` được commit.
  - Gửi verify là hành động ra ngoài, cần Owner cho phép.
- **Những gì phải khớp:**
  - solc `0.8.30` chính xác, `evm_version = prague`, optimizer bật 200 runs, không dùng via-IR;
  - remappings và đường dẫn nguồn, vì metadata có chứa chúng: Phase 3 v1 không remapping; CredentialNFT v1, Phase 5 và toàn bộ v2 dùng remapping mặc định;
  - constructor args ABI-encoded;
  - CBOR metadata hash. Muốn "full/exact match" thì metadata phải giống hệt; nếu chỉ khớp phần code thì Sourcify ghi là partial match.
- Escrow do Registry tạo có immutable riêng. Etherscan thường tự nhận "similar match" sau khi verify một Escrow, nhưng đây là kỳ vọng, chưa kiểm.

---

## 4. Gate 4: frontend v2

### 4.1 Khối escrow đọc được khi không có ví

**Phát hiện:** trên website công khai, khối escrow không hiện gì cho tới khi người xem bấm Kết nối ví.
- `SepoliaEscrowPage.tsx:191` gọi `gateway.authorizedAccount()` trước `gateway.read()` (`:194`).
- Ở chế độ owner, `selectWalletProvider` (`walletProvider.ts:100-102`) gọi `requireOwnerWalletReadConsent` (`ownerWalletPolicy.ts:7-9`). Hàm này ném một lỗi thường, không phải `WalletUnavailableError`.
- `authorizedAccount` (`gateway.ts:97-106`) chỉ nuốt `WalletUnavailableError`, nên lỗi bị ném tiếp và phần đọc bị bỏ.

**Thiết kế:**
- Ở chế độ owner, khi chưa có consent, gọi `gateway.read(undefined)` qua public RPC.
  - `read(account?)` đã hỗ trợ không có account (`gateway.ts:138-215`).
  - Bỏ qua bước so ví trước và sau khi đọc.
- Hành động vẫn cần ví. Trên website công khai mọi giao dịch đã bị `isOwnerReview()` tắt; Full DApp giữ nguyên luồng ví.

**Đánh giá lại `ownerWalletPolicy.ts:8`: giữ nguyên.** Quy tắc "không khám phá ví khi chưa bấm" là đúng và đang được `browser/website-public.e2e.ts` kiểm. Chỗ cần sửa là nơi gọi: đọc không qua ví. Thêm một test e2e: route escrow hiện dữ liệu mà không có yêu cầu ví nào.

### 4.2 Số RPC cho khối chỉ đọc

- Đọc một snapshot ghim theo block qua Multicall3 `0xca11…ca11`. Pool transport gồm PublicNode, Tenderly và dRPC (`rpcTransport.ts:160`). Batch dùng `rpcBatch.ts`: tối đa 8 lời gọi, chờ 8 ms.
- Ước lượng khoảng 5-6 POST cho một snapshot:
  1. `eth_chainId`;
  2. `eth_blockNumber`;
  3. một batch gồm `getBlock`, 2 lần `getCode` và multicall 16 view;
  4. multicall danh sách milestone;
  5. 1-2 multicall cho guard.
- Không tính `eth_getLogs` cho lịch sử. Trang project (PR #24) đo được 7 POST.
- v2 thêm `activationDeadline` vào cùng multicall nên không tốn thêm POST.

### 4.3 Hiển thị v1 và v2

- Manifest có trường `release: "v1" | "v2"` và `status: "superseded" | "current"`. Với v1 thêm `supersededBy` và `knownIssues: ["G2-H1", "M1"]`, kèm liên kết tới KNOWN_LIMITATIONS §1 và §9.
- Escrow, project và credential của v1 vẫn đọc được, có huy hiệu "v1, đã được thay thế (H1/M1)". v2 là mặc định.
- `contributionGuard.ts` (guard UI cho H1, fail-closed) giữ nguyên cho Escrow v1. Với v2, contract đã tự chặn.
- Hiển thị `activationDeadline` và hai cửa sổ "có thể kích hoạt tới …" / "có thể refund từ …".
- Yêu cầu bổ sung từ review ngày 2026-12-23 nằm ở §4.5.

### 4.4 Địa chỉ lấy từ manifest theo chain id

- Hiện tại `config.ts:1-3` import cố định `phase3Deployment.json`, `deployments/sepolia/registry-manifest.json` và `deployments/sepolia/manifest.json`.
- V2-B thêm `contracts/deployments/<chainId>/v2.json`. Q6 (Owner đã quyết): giữ `sepolia/` cho v1, thêm thư mục theo chain id cho v2, và thêm `contracts/deployments/index.json`:
  ```json
  {"schemaVersion": 1, "chains": {"11155111": {"v1": "sepolia/manifest.json", "v2": "11155111/v2.json", "current": "v2"}}}
  ```
- Một loader `deployments.ts` chọn manifest theo `chainId` và kiểm schema. Bản build công khai chỉ nhúng manifest của các chain được phép, để `check:public-runtime` vẫn chặn RPC Anvil.

### 4.5 Yêu cầu bổ sung cho V2-B3 (2026-12-23)

Đã hiện thực ở V2-B3 và V2-B4; contract v2 đã deploy lên Sepolia ngày 2026-12-24. V2-B3 là bước frontend, không phải mục "B3" của phương án B ở §5.8.5.

**(1) Form tạo dự án áp đúng các trần của contract (§0.3), trước khi mở ví.**

| Trường | Điều kiện |
|---|---|
| Hạn góp vốn FD | sau thời điểm hiện tại, tối đa 90 ngày |
| Hạn nộp mốc đầu D0 | `≥ FD + 7 ngày + 1 ngày` |
| Hạn nộp mốc `i ≥ 1` | `≥ D[i-1] + 2R + Y + 1 ngày` |
| Hạn nộp mốc cuối | tối đa 730 ngày từ thời điểm hiện tại |
| Chu kỳ review, chu kỳ nộp lại | mỗi chu kỳ tối đa 30 ngày; với Coordinator là đúng 48h/48h |

- "Thời điểm hiện tại" lấy từ `timestamp` của block mới nhất, không lấy từ đồng hồ máy. Khi giao dịch được đưa vào block muộn hơn thì hai trần 90 và 730 ngày chỉ nới ra, nên không cần trừ hao. Riêng FD phải còn ở tương lai lúc đó.
- Mặc định của form (V2-B4): reviewer là Coordinator trong manifest; hai chu kỳ đọc từ Coordinator và không sửa được; ngày của mỗi mốc được gợi ý sẵn (mức tối thiểu + 2 ngày, 23:59 giờ địa phương) và đi theo hạn huy động khi người dùng chưa tự chọn. Ngày nhập theo giờ địa phương, form hiện sẵn mốc sớm nhất và muộn nhất, có trừ 30 phút cho thời gian ký. Unix giây chỉ để đọc, trong phần chi tiết kỹ thuật. Chọn reviewer khác chỉ có ở chế độ Nâng cao, kèm cảnh báo rằng web sẽ khóa góp vốn.
- Đọc năm hằng số từ code dùng chung một chỗ và có test so với artifact, để giao diện không lệch contract.
- Thông báo lỗi nêu giá trị tối thiểu hoặc tối đa bằng ngày giờ. Giải mã đủ năm lỗi ở §0.3.
- Khuyên creator đặt D0 cách mức tối thiểu vài ngày, và gọi timeout/finalize sớm (F2).
- Hiện trạng cần sửa: `frontend/src/blockchain/registry.ts` (`minimumNextMilestoneDeadline`, `buildRegistryCreateInput`) còn dùng `+ 1` giây, tính mốc đầu từ FD thay vì từ `activationDeadline`, và chỉ có trần `UINT64_MAX`. Form hiện tại cho qua những điều khoản mà contract v2 từ chối; giao dịch sẽ revert, không mất tiền góp.

**(2) Nhãn cảnh báo cho dự án có reviewer không phải Coordinator (F1, F8).**
- Chỉ coi dự án là "dùng Coordinator của TrustLaunch" khi **cả hai** điều kiện đúng: `reviewer()` bằng địa chỉ Coordinator trong manifest, **và** `enrollmentRegistry()` bằng địa chỉ Registry trong manifest.
- Chỉ kiểm `enrollmentRegistry != 0` là không đủ, vì một Coordinator giả cũng qua được. Chỉ kiểm `reviewer` cũng không đủ, vì dự án có thể được tạo trước khi Coordinator có code.
- Mọi dự án khác, kể cả khi đọc lỗi, phải có nhãn cảnh báo ở danh sách, trang chi tiết và trước nút góp vốn. Ví dụ: "Người duyệt không phải Coordinator của TrustLaunch: không có stake, không có bước đăng ký."
- Indexer lưu cả hai địa chỉ và dùng cùng quy tắc.

**(3) Hai script cục bộ từng lệch với contract v2: đã sửa ở V2-B2 (2026-12-23).** Cả hai đặt FD = now + 7 ngày và D0 = now + 14 ngày, tức là D0 = `activationDeadline`, thiếu 1 ngày.
- `contracts/script/DeployPhase3.s.sol` (`runLocalRehearsal`): D0 = now + 15 ngày. Đoạn "đã góp đủ nhưng chưa enroll" cũng đổi: v2 từ chối ngay ở `contribute` với `EnrollmentRequired()`. Đã chạy được.
- `frontend/scripts/create-one-project-anvil.ts`: D0 = now + 16 ngày, D1 = now + 25 ngày. Đã chạy được trên Anvil mới.

---

## 5. Gate 5: kế hoạch triển khai miễn phí, lặp lại được

### 5.1 Thứ tự deploy

0. **Preflight** (chỉ đọc, 2 RPC):
   - chainId 11155111;
   - nonce deployer đúng giá trị đã duyệt (hiện là 16);
   - số dư đủ;
   - code hash của MockUSDC khớp manifest;
   - keccak initcode khớp artifact build từ commit đã ghim.
1. `V2CoreDeployment(MockUSDC)`, deployer, nonce N. Constructor của contract phụ này tạo `ProjectRegistry(MockUSDC)` rồi `ReviewCoordinator(REG)` trong **cùng một giao dịch**; Coordinator tự tạo `ReviewerStaking`. Địa chỉ đọc từ event `V2CoreDeployed` trong receipt.
   - Cách này thay cổng chặn F1 cũ (deploy hai giao dịch rồi đọc `projectCount()`): không còn khoảng hở để ai tạo dự án trước khi Coordinator có code. Một phần lỗi thì cả giao dịch revert.
   - Contract phụ không có owner, không có hàm ghi, không giữ tiền; sau constructor nó chỉ cho đọc ba địa chỉ. Runtime của ba contract giống từng byte so với khi deploy riêng ([bằng chứng](./evidence/v2-deploy-20261223/README.md)).
2. `CredentialNFT(COO)`, deployer, nonce N+1. Constructor đòi Coordinator và `coordinator.registry()` đã có code.
3. Cổng chờ: hàng đợi khoá tới khi hai giao dịch trên nằm trong block `finalized` ở cả hai RPC, rồi chạy kiểm sau deploy (bước 4). Trên Sepolia thường mất khoảng 15 phút.
4. Kiểm trên 2 RPC: runtime bytecode khớp bản build local (che các ô immutable, rồi kiểm từng immutable), `projectCount() == 0`, và 7 liên kết dưới đây. Đạt hết thì mới ghi manifest, với địa chỉ lấy **từ receipt**, không dùng địa chỉ dự đoán:
   - `COO.registry()==REG`
   - `COO.token()==USDC`
   - `STK.coordinator()==COO`
   - `STK.token()==USDC`
   - `NFT.coordinator()==COO`
   - `NFT.registry()==REG`
   - `REG.fundingToken()==USDC`
5. Demo (§5.4).

### 5.2 Gas: eth_estimateGas trên Sepolia thật, qua cả publicnode và Tenderly

Ba cách lấy số liệu:
- Đo trực tiếp nếu không phụ thuộc gì.
- Nếu tx phụ thuộc contract chưa có, dùng **state override**:
  - đặt runtime code vào địa chỉ CREATE dự đoán (deployer nonce 16 và 17, Staking là Coordinator nonce 1);
  - với deploy thì override thêm nonce của deployer, để tránh `contract address collision`.
- Các tx còn lại lấy `gasUsed` khi diễn tập trên fork, nhân 1,01. Tỉ lệ giữa ước lượng thật và fork đo được là khoảng 1,008.

Hai RPC cho kết quả giống hệt nhau ở mọi tx ([`gate5-real-estimates.json`](https://github.com/tienmanh28/TrustLaunch/blob/8cf8bea22c5a82590543b77ea0ab3c945575e242/docs/evidence/v2-spec-20261218/gate5-real-estimates.json)).

| # | Tx | Ký | Gas | Nguồn |
|---|---|---|---|---|
| 1 | deploy ProjectRegistry | deployer | 24.129.858 | thật |
| 2 | deploy ReviewCoordinator | deployer | 37.787.997 | thật + override |
| 3 | deploy CredentialNFT | deployer | 11.968.755 | thật + override (khớp đúng số của Phase 6) |
| 4 | createProject | creator | 14.966.942 | thật + override |
| 5 | approve Coordinator | creator | 129.168 | thật |
| 6 | registerProject | creator | 781.409 | fork × 1,01 |
| 7 | faucet | contributor (deployer) | 366.110 | thật |
| 8 | approve escrow | contributor | 129.168 | thật (approve) |
| 9 | contribute | contributor | 386.880 | fork × 1,01 |
| 10 | activateProject | contributor | 250.055 | fork × 1,01 |
| 11 | faucet | reviewer | 168.798 | thật |
| 12 | approve staking | reviewer | 129.168 | thật (approve) |
| 13 | stake (100 mUSDC) | reviewer | 378.031 | fork × 1,01 |
| 14 | submitEvidence | creator | 275.387 | fork × 1,01 |
| 15 | proposeReview | creator | 1.913.117 | ước lượng trên fork × 1,01 |
| 16 | acceptReview | reviewer | 1.408.166 | ước lượng trên fork × 1,01 |
| 17 | recordDecision (approve) | reviewer | 458.969 | ước lượng trên fork × 1,01 |
| 18 | finalizeMilestone | deployer | 271.933 | fork × 1,01 |
| 19 | CredentialNFT.issue | deployer | 721.640 | fork × 1,01 |
| (20) | withdrawReleasedFunds, tuỳ chọn | creator | 184.622 | ước lượng trên fork |
| (21) | claimRewards, tuỳ chọn | reviewer | 92.491 | ước lượng trên fork |

Tổng 19 tx bắt buộc là **96.621.551 gas**.

Lưu ý: chi phí gas trên Sepolia hiện cao bất thường so với mainnet; một `approve` tốn khoảng 128k. Anvil 1.8.4 fork từ Sepolia tái hiện được mức này: CredentialNFT đo 11,87M trên fork và 11,97M trên mạng thật.
- Hai giao dịch deploy có tổng gas vượt 2^24 = 16.777.216. Phần vượt là state gas, không bị trần 2^24 (§5.8).
- Đã kiểm trên chain: trong 151 block gần nhất có 452 tx mined với gas limit trên 2^24, cao nhất 75.010.000.
- Tx `0x07438ddc…7c9d` dùng 56.083.240 gas với status 1, xác nhận trên cả hai RPC. Như vậy trần 2^24 không áp cho **tổng** gas của giao dịch trên Sepolia.
- Block gas limit là 199.804.499. Xem rủi ro R2 ở §9.

**Đo lại ngày 2026-12-23 với bytecode V2-B1.7 (`87f1122c`), block 12392059.** Publicnode và Tenderly cho cùng một số ([`v2b17-real-estimates.json`](https://github.com/tienmanh28/TrustLaunch/blob/8cf8bea22c5a82590543b77ea0ab3c945575e242/docs/evidence/v2-spec-20261218/v2b17-real-estimates.json)). `eth_estimateGas` và `eth_call` với đúng gas limit × 1,3 đều thành công trên cả hai RPC.

| Tx | V2-B1 | V2-B1.7 | Chênh | Gas limit × 1,3 |
|---|---|---|---|---|
| deploy ProjectRegistry | 24.251.460 | 24.885.762 | +634.302 | 32.351.491 |
| deploy ReviewCoordinator | 37.787.997 | 37.787.997 | 0 | 49.124.397 |
| deploy CredentialNFT | 11.968.755 | 11.968.755 | 0 | 15.559.382 |
| createProject (1 milestone) | 14.967.138 | 15.115.824 | +148.686 | 19.650.572 |

Bốn số này thay cho dòng 1–4 của bảng trên. So với bảng đó, tổng 19 tx tăng khoảng 0,9M gas (chưa tới 1%), nên kết luận về số dư ở §5.3 không đổi.

**Đo lại ở V2-B2 (2026-12-23).** Dòng 1 và 2 của bảng đầu nay gộp thành một giao dịch `V2CoreDeployment`: ước lượng **63.293.232**, gas limit × 1,3 = **82.281.202**. Publicnode, Tenderly, thirdweb và ethpandaops cho cùng số ước lượng; `eth_call` và `eth_estimateGas` với đúng gas limit đó thành công. dRPC và 1rpc từ chối mô phỏng ở mức này, phù hợp với trần riêng của nhà cung cấp. Trang ký ước lượng lại trước mỗi chữ ký, nên các số ở đây chỉ dùng để lập ngân sách.

Nội dung demo thật dài hơn dữ liệu của các lần diễn tập trước, nên diễn tập B2 cho ước lượng cao hơn bảng đầu ở sáu tx: createProject 15.328.631, registerProject 804.719, contribute 406.832, stake 398.094, **submitEvidence 604.260** (bảng đầu ghi 275.387), recordDecision 467.715. Ngân sách ở §5.3 lấy số lớn hơn của mỗi tx.

### 5.3 Quy ra ETH, hệ số an toàn 3×, so với số dư

- Giá đo ngày 2026-12-18 trên cả hai RPC ([`gate5-feehistory.txt`](https://github.com/tienmanh28/TrustLaunch/blob/8cf8bea22c5a82590543b77ea0ab3c945575e242/docs/evidence/v2-spec-20261218/gate5-feehistory.txt)):
  - base fee của 1024 block gần nhất: thấp nhất 22 wei, trung vị 27 wei, cao nhất 58 wei;
  - tip p90: trung vị khoảng 1 gwei, cao nhất 2,5 gwei.
- Lập ngân sách ở ba mức: giá quan sát được, khoảng 1 gwei (mức tip MetaMask thường đề xuất), và **3 gwei** (stress).
- Chi tiết ở [`gate5-cost-table.txt`](https://github.com/tienmanh28/TrustLaunch/blob/8cf8bea22c5a82590543b77ea0ab3c945575e242/docs/evidence/v2-spec-20261218/gate5-cost-table.txt).

| Ví | Số dư hiện tại (2 RPC khớp) | Gas (gồm tx tuỳ chọn) | Chi phí ở 3 gwei | **× 3** | Đủ? |
|---|---|---|---|---|---|
| deployer kiêm contributor `0x778e…F008` | 0,812161541 ETH | 76.012.396 | 0,228038 ETH | **0,684112 ETH** | Đủ, dư khoảng 0,128 |
| creator `0x3Ca4…71Ce` | 0,814355753 ETH | 18.250.645 | 0,054752 ETH | **0,164256 ETH** | Đủ |
| reviewer `0x87Dd…A270` | 1,051622162 ETH | 2.635.623 | 0,007907 ETH | **0,023721 ETH** | Đủ |

**Ngân sách theo hàng đợi V2-B2** (`v2:deploy --check`, block 12392550, phí trần 100.000.048 wei/gas = 2 × base fee + tip sàn 0,1 gwei; tổng gas limit đã nhân 1,3 và gồm 2 tx tuỳ chọn):

| Ví | Số dư (ETH) | Tổng gas limit | Phí tối đa (ETH) | × 3 (ETH) | Đủ? |
|---|---|---|---|---|---|
| deployer | 0,812161541 | 100.630.045 | 0,010063009 | 0,030189028 | Đủ |
| creator | 0,814355753 | 24.653.875 | 0,002465389 | 0,007396166 | Đủ |
| reviewer | 0,991417561 | 3.463.765 | 0,000346377 | 0,001039130 | Đủ |

Kết luận của bảng 2026-12-18: **không cần faucet ETH** ở mọi mức tới 3 gwei × 3. Ở giá quan sát được (khoảng 39 wei), toàn bộ demo tốn chưa tới 0,00001 ETH. Bảng 2026-12-18 tính theo gas dùng thật. Tính theo **gas limit** của hàng đợi V2-B2 thì deployer chỉ đủ hệ số 3× cho cả buổi khi phí trần không quá khoảng **2,69 gwei**. Trang ký kiểm hệ số 3× riêng cho từng bước, nên bước 1 bị khoá khi phí trần vượt khoảng 3,29 gwei (§5.5).

mUSDC cần cho demo, tất cả lấy được bằng faucet hoặc số dư hiện có:
- contributor góp 10 mUSDC, lấy từ faucet 1.000 mUSDC;
- reviewer stake 100 mUSDC, lấy từ faucet;
- creator nạp ngân sách review 20 mUSDC (2 × 1 milestone × 10), lấy từ số dư 1.838 mUSDC.

### 5.4 Demo tối thiểu: 1 project tới `Completed` và mint CredentialNFT

Tham số:
- GOAL 10 mUSDC, 1 milestone;
- `fundingDeadline` = now + 3 ngày;
- `D0` = FD + 8 ngày. Đây là **đúng mức tối thiểu** của v2 (`activationDeadline` + 1 ngày = FD + 7 + 1 ngày). Mức này tính theo FD nên không phụ thuộc lúc ký; đặt lớn hơn cũng được;
- chu kỳ review và retry 48h.

`activateProject` không phải chờ FD: chỉ cần đủ vốn và đã enroll. Diễn tập không cần tua thời gian, nên **cả demo có thể làm xong trong một phiên**.

Thứ tự ký của V2-B2 (khác cột # của §5.2 vì hai tx deploy đầu đã gộp): 1 V2CoreDeployment, 2 CredentialNFT, 3 createProject, 4 approve Coordinator, 5 registerProject, 6 faucet, 7 approve Escrow, 8 contribute, 9 activateProject, 10 faucet, 11 approve Staking, 12 stake, 13 submitEvidence, 14 proposeReview, 15 acceptReview, 16 recordDecision, 17 finalizeMilestone, 18 issue; tuỳ chọn 19 withdrawReleasedFunds, 20 claimRewards. Reviewer phải stake (tx 12) trước `proposeReview` (tx 14).

| Ví | Số chữ ký bắt buộc | Tx |
|---|---|---|
| deployer kiêm contributor | 8 | 1, 2, 6, 7, 8, 9, 17, 18 |
| creator | 5 | 3, 4, 5, 13, 14 |
| reviewer | 5 | 10, 11, 12, 15, 16 |
| **Tổng** | **18** | 20 nếu làm thêm tx 19 và 20 |

- Q5: Owner đã quyết contributor là **deployer**. Cách này không cần ví mới và không cần nạp ETH, đổi lại mất một bước tách vai trò khi trình bày.
- Verify Etherscan/Sourcify không cần chữ ký. Push tag hoặc release không cần ký on-chain, nhưng cần Owner cho phép.

### 5.5 Hàng đợi ký nhiều tx trong MetaMask

Mở rộng mẫu Phase 6 (`frontend/scripts/serve-credential-deploy.ts`, `frontend/src/preflight/credentialDeploy.ts`): trang local `127.0.0.1`, ví chọn qua EIP-6963 với `rdns io.metamask`. Với **mỗi** tx trong kế hoạch:

1. Kế hoạch là file JSON đã duyệt, gồm: signer, to hoặc initcode keccak, calldata, nonce kỳ vọng, gas limit và mức phí trần.
2. Trước khi gửi:
   - `eth_accounts` phải đúng signer; nếu không, yêu cầu Owner đổi account trong MetaMask.
   - nonce `pending` trên **cả 2 RPC** phải bằng nonce kỳ vọng.
   - `eth_call` và `eth_estimateGas` trên **cả 2 RPC** đều thành công.
   - Hai RPC phải cùng block và cùng base fee (như `deployFees` của Phase 6).
3. `gas = ceil(max(estimate_A, estimate_B) × 1,3)` (Q7, Owner đã quyết).
   - Mô phỏng `eth_estimateGas` và `eth_call` trên cả 2 RPC **với đúng gas limit đó** (lý do cần cả hai: R-4). Nếu mô phỏng lỗi thì tính lại với × 1,5 và mô phỏng lại; vẫn lỗi thì dừng, không gửi.
   - Lý do: khi diễn tập, `proposeReview` gửi với gas tự ước lượng thì thất bại (status 0, dùng 1,88M gas) dù mô phỏng thành công; gửi lại với 2× ước lượng thì thành công.
   - Trần là block gas limit.
4. Phí: `maxFeePerGas = 2·baseFee + tip`. Dừng nếu chi phí tối đa × 3 vượt số dư.
5. Gửi qua MetaMask (`eth_sendTransaction`). Không dùng `cast send --browser`.
6. Receipt kiểm trên **cả 2 RPC**: status 1, `to`/`contractAddress` và `from` đúng, gasUsed ≤ gas, log hoặc state kỳ vọng có mặt (ví dụ `projectState` sau tx 17, `ownerOf`/`locked` sau tx 18).
7. Trạng thái hàng đợi được ghi xuống đĩa sau mỗi tx, nên tiếp tục được nếu bị ngắt giữa chừng. Mỗi tx có một nút "ký" riêng; không có chế độ gửi hàng loạt.

Hiện thực ở V2-B2: `frontend/scripts/v2-deploy.ts` (server), `frontend/src/preflight/v2Queue.ts` (máy trạng thái), `v2Deploy.ts` (kế hoạch), `v2DeployClient.ts` (trang). Quy tắc chính là **không bao giờ đưa lại cho ví một bước có thể đã gửi**:
- Trạng thái `ARMED` được ghi xuống đĩa *trước* khi trang nhận giao dịch. Tắt máy ở bất kỳ lúc nào sau đó thì bước vẫn khoá.
- Mất hash thì server tìm giao dịch theo nonce trên chain rồi so nội dung với bản đã duyệt. Khác nội dung thì dừng hẳn phiên.
- Ví từ chối (mã 4001) chỉ mở lại bước khi nonce chưa đổi trên cả hai RPC.
- Hai lối thoát chỉ có ở dòng lệnh, do Owner chạy: `--release <n> --i-checked-wallet-activity` (đã tự xem mục Activity của ví và chắc rằng giao dịch không có ở đó; phải qua 15 phút và nonce chưa đổi), và `--reconcile` (ví đã gửi giao dịch ngoài hàng đợi).
- `activateProject`, `finalizeMilestone` và `issue` ai cũng gọi được. Nếu người lạ gọi trước, hàng đợi nhận kết quả đó và sang bước kế khi cả hai RPC thấy cùng trạng thái, đủ số xác nhận và mọi phép kiểm sau bước đều đúng (V2-B3).
- `contribute` (bước 8) cũng mở cho mọi người (V2-B4). Người lạ góp trước một phần thì bước 8 chỉ góp phần còn thiếu, đọc lại trên cả hai RPC ngay trước khi đưa giao dịch cho ví. Đã đủ vốn thì bước 8 được ghi là "người khác đã làm" và ví không ký gì. Người lạ chen vào sau khi ta đã ký thì giao dịch của ta revert, chỉ mất phí gas, và hàng đợi tính lại phần thiếu.
- Ba bước ghi hash của file lên chain (3 `metadata.json`, 13 `evidence.md`, 16 `rationale.md`) chỉ mở nút ký khi file đó đã công khai: trang ký tải theo CID từ gateway công khai và so từng byte (V2-B4). Không gateway nào có file, hoặc một gateway trả nội dung khác, thì khoá. Ba file nằm riêng trong `contracts/deployments/demo-v2/pin/` và được đọc nguyên byte.
- Hạn chế nhỏ còn lại: nếu đã đủ vốn từ trước bước 6, ví deployer vẫn ký bước 6 (nhận mUSDC thử) và 7 (cấp quyền). Hai giao dịch này thừa nhưng vô hại.

### 5.6 Script deploy và manifest theo chain id (đổi testnet bằng một lệnh)

- `contracts/deployments/chains.json` khai báo cho mỗi chain: tên, explorer, **hai** RPC công khai độc lập, địa chỉ MockUSDC, ba ví kèm nonce đã duyệt, và các giới hạn (tip sàn, trần phí, số xác nhận). MockUSDC phải có sẵn; hàng đợi chưa hỗ trợ deploy MockUSDC trên chain mới.
- Lệnh, chạy trong `frontend/`:
  ```bash
  bun run v2:deploy -- --chain <chainId> --check          # chỉ đọc: số dư, nonce, mô phỏng bước 1 trên RPC thật, ba file demo trên IPFS
  bun run v2:demo-files -- --published                    # chỉ đọc: tải ba file demo theo CID và so từng byte
  bun run v2:deploy -- --chain <chainId>                  # diễn tập trên fork Anvil riêng (mặc định)
  V2_DEPLOY_LIVE=1 bun run v2:deploy -- --chain <chainId> # mạng thật, chỉ MetaMask, cần Owner cho phép
  bun run v2:verify-deployment -- --chain <chainId>       # kiểm lại contract đã deploy theo manifest
  bun run v2:verify-source -- --chain <chainId> --target v1|v2   # tạo hồ sơ verify; chỉ gửi khi có --submit
  bun run v2:wallet-test -- --chain <chainId> --live      # thử ví trước khi deploy: 0 ETH tới chính ví đó, gas limit của bước 1
  ```
- Fork và mạng thật chạy **cùng** kế hoạch và cùng trang. Hai chế độ nhận hai loại ví loại trừ nhau: fork không nhận MetaMask, mạng thật chỉ nhận MetaMask.
- Chế độ thật từ chối chạy nếu source, bytecode ghim, `chains.json`, nội dung demo hoặc script ký khác bản đã commit, hoặc nonce ví khác số đã duyệt.
- Manifest: `contracts/deployments/<chainId>/v2.json` và `<chainId>/abi/`, cùng `index.json` trỏ v1/v2 theo chain. Thư mục `sepolia/` của v1 giữ nguyên.
- Trạng thái và log thô ghi vào `.verification/v2-deploy/` (gitignored); bằng chứng công khai vào `docs/evidence/v2-deploy-<ngày>/`.

### 5.7 Diễn tập trên fork Anvil (đã làm trong V2-A, với prototype nháp)

- Fork Sepolia tại block 12357605. Deployer có nonce 16, nên địa chỉ trên fork trùng địa chỉ CREATE dự đoán trên mạng thật.
- Đã chạy đủ 21 tx; log ở [`gate5-rehearsal.txt`](https://github.com/tienmanh28/TrustLaunch/blob/8cf8bea22c5a82590543b77ea0ab3c945575e242/docs/evidence/v2-spec-20261218/gate5-rehearsal.txt).
- Kết quả:
  - project tới `projectState = 3` (`Completed`);
  - credential thuộc creator, `locked = true`;
  - creator rút được tiền đã giải ngân;
  - reviewer nhận reward.
- Đây là diễn tập trên fork với bytecode nháp. **Không** phải bằng chứng trên Sepolia. V2-C phải diễn tập lại với bytecode cuối cùng của V2-B.
- Bổ sung V2-B1 (2026-12-18): đã diễn tập lại 21 tx trên fork với bytecode `eb8325d4`.
  - Không tua thời gian; mọi tx dùng gas limit = ước lượng × 1,3.
  - Kết quả giống lần trước: `projectState = 3`, credential `locked = true`.
  - Toàn bộ chuỗi chạy trong 26 giây; tx cuối còn cách D0 khoảng 11 ngày.
  - Log: [`v2b1-rehearsal.txt`](https://github.com/tienmanh28/TrustLaunch/blob/8cf8bea22c5a82590543b77ea0ab3c945575e242/docs/evidence/v2-spec-20261218/v2b1-rehearsal.txt). Đây vẫn không phải bằng chứng trên Sepolia.
- Bổ sung V2-B1.7 (2026-12-23): đã diễn tập lại 21 tx trên fork tại block 12392060 với bytecode `87f1122c`.
  - Không tua thời gian; mọi tx dùng gas limit = ước lượng × 1,3; 21/21 thành công.
  - D0 = `activationDeadline` + 86.400 giây, đúng mức tối thiểu mới. `projectState = 3`, credential `locked = true`.
  - Toàn bộ chuỗi chạy trong 19 giây; tx cuối còn cách D0 khoảng 11 ngày. Các trần mới không ảnh hưởng demo 19 chữ ký.
  - Log: [`v2b17-rehearsal.txt`](https://github.com/tienmanh28/TrustLaunch/blob/8cf8bea22c5a82590543b77ea0ab3c945575e242/docs/evidence/v2-spec-20261218/v2b17-rehearsal.txt). Đây vẫn không phải bằng chứng trên Sepolia.
- Bổ sung V2-B2 (2026-12-23): đã diễn tập trọn hàng đợi 20 bước **qua trang ký** với ví giả trên fork, contract phụ nguyên tử, kèm 18 tình huống xấu.
  - Kết quả: `projectState = 3`, NFT thuộc creator, 46 phép kiểm sau deploy khớp, không bước nào bị gửi trùng.
  - Bảng tình huống: [`README.md`](./evidence/v2-deploy-20261223/README.md). Đây vẫn không phải bằng chứng trên Sepolia.

### 5.8 Giới hạn 2^24 và phương án B (không còn cần)

**Kết luận (2026-12-23): không cần phương án B.** Đọc trực tiếp trên `eips.ethereum.org` ngày 2026-12-23:

| EIP | Trạng thái trên trang | Điều liên quan |
|---|---|---|
| [EIP-7825](https://eips.ethereum.org/EIPS/eip-7825) | Final | Gas limit của một giao dịch tối đa 2^24 = 16.777.216. |
| [EIP-8037](https://eips.ethereum.org/EIPS/eip-8037) | Last Call | Tách execution gas và state gas. "the transaction gas limit set in EIP-7825 only applies to execution-gas". Tổng `tx.gas` có trần khác là 4.294.967.295. Lưu code tốn 1.530 gas/byte, tính vào state gas. |
| [EIP-7954](https://eips.ethereum.org/EIPS/eip-7954) | Last Call | Code tối đa 65.536 byte (trước là 24.576), initcode tối đa 131.072 byte (trước là 49.152). |
| [EIP-7773](https://eips.ethereum.org/EIPS/eip-7773) | Last Call | Glamsterdam gồm EIP-8037 và EIP-7954. Sepolia: 2026-10-06 13:53:36 UTC. Mainnet: trang chưa ghi ngày. |

- Trang EIP-7773 chỉ ghi lịch, không xác nhận fork đã chạy. Số đo trên Sepolia khớp với việc fork đã chạy: chi phí lưu code khoảng 1.530 gas/byte (§5.8.2), và tx có tổng gas trên 2^24 vẫn thành công (§5.8.1).
- Trên mạng đã có Glamsterdam: phần execution của một giao dịch bị trần 2^24, phần state thì không. Tổng gas limit lớn hơn 2^24 là hợp lệ, kể cả với `createProject`. **Không** hạ gas limit của `createProject` về đúng 2^24: làm vậy chỉ bớt biên an toàn.
- Trên mạng chưa có Glamsterdam: ước lượng riêng (R-4).
- Các mục 5.8.1 đến 5.8.5 dưới đây giữ làm **lịch sử**. Chúng được viết ở V2-B1 khi còn tưởng trần 2^24 áp cho tổng gas. Không hiện thực, không có nhánh code.

#### 5.8.1 Số đo với bytecode V2-B1

Cách đo:
- "Ước lượng thật" là `eth_estimateGas` trên Sepolia. Publicnode và Tenderly cho cùng một số; tx phụ thuộc contract chưa có thì dùng state override như §5.2.
- "Fork" là `gasUsed` khi diễn tập 21 tx trên fork Anvil 1.10.1, không tua thời gian.
- Gas limit theo Q7 là ước lượng × 1,3. Trên fork, mô phỏng với đúng gas limit đó đều thành công ở cả 21 tx, nên không tx nào phải dùng × 1,5.

Evidence:
- [`v2b1-real-estimates.json`](https://github.com/tienmanh28/TrustLaunch/blob/8cf8bea22c5a82590543b77ea0ab3c945575e242/docs/evidence/v2-spec-20261218/v2b1-real-estimates.json)
- [`v2b1-rehearsal.txt`](https://github.com/tienmanh28/TrustLaunch/blob/8cf8bea22c5a82590543b77ea0ab3c945575e242/docs/evidence/v2-spec-20261218/v2b1-rehearsal.txt)

Đính chính (2026-12-23): cột "Gas limit × 1,3" dưới đây tính từ fork `gasUsed`. Theo Q7, gas limit tính từ ước lượng thật là 31.526.898 (Registry), 49.124.397 (Coordinator), 15.559.382 (CredentialNFT) và 19.457.280 (createProject). Kết luận ở cột cuối không đổi.

| Tx | Ước lượng thật (V2-B1) | Ước lượng thật (bản nháp V2-A) | Fork gasUsed | Gas limit × 1,3 | Trên 2^24? |
|---|---|---|---|---|---|
| deploy ProjectRegistry | 24.251.460 | 24.129.858 | 24.059.346 | 31.277.149 | vượt (cả gas dùng lẫn limit) |
| deploy ReviewCoordinator | 37.787.997 | 37.787.997 | 37.489.296 | 48.736.084 | vượt (cả gas dùng lẫn limit) |
| deploy CredentialNFT | 11.968.755 | 11.968.755 | 11.873.355 | 15.435.361 | không |
| createProject (1 milestone) | 14.967.138 | 14.966.942 | 14.848.591 | 19.303.168 | gas dùng thì không, **limit × 1,3 thì vượt** |

- Số của V2-B1.7 ở cuối §5.2. Kết luận ở cột cuối không đổi.
- Mọi tx còn lại dùng dưới 2M gas.
- Tổng `gasUsed` của 19 tx bắt buộc trên fork là 95.819.930.

Kiểm lại trên chain ngày 2026-12-18, qua publicnode, 301 block tới block 12.357.850:
- 731 tx có gas limit trên 2^24. Lớn nhất là 69.999.866, tx `0xfcf4c470…9b9a`; tx này revert nhưng vẫn được đưa vào block.
- 78 tx có status 1 và `gasUsed` trên 2^24. Lớn nhất là 50.567.513, tx `0x620c56e6…d394` ở block 12.357.569.
- Block gas limit là 200.000.000.

Kết luận: tại thời điểm đo, Sepolia **không** áp giới hạn 2^24 cho tổng gas của mỗi tx ([`v2b1-scan-2pow24.jsonl`](https://github.com/tienmanh28/TrustLaunch/blob/8cf8bea22c5a82590543b77ea0ab3c945575e242/docs/evidence/v2-spec-20261218/v2b1-scan-2pow24.jsonl)).

#### 5.8.2 (Lịch sử) Trần kích thước contract nếu 2^24 áp cho tổng gas

Đo trên fork bằng initcode `PUSH2 n PUSH1 0 RETURN`, tức là deploy n byte và không có logic constructor ([`v2b1-deposit-cost.txt`](https://github.com/tienmanh28/TrustLaunch/blob/8cf8bea22c5a82590543b77ea0ab3c945575e242/docs/evidence/v2-spec-20261218/v2b1-deposit-cost.txt)):
- Chi phí xấp xỉ 207.668 + 1.530 × n gas.
- Với trần 2^24, runtime tối đa khoảng **10.800 byte** khi không có constructor.
- Mục tiêu thiết kế là **≤ 10.000 byte runtime cho mỗi contract**, để còn chỗ cho constructor và initcode.

Kích thước tại V2-B1, tính bằng byte (V2-B1.7: Registry 15.835, Escrow 8.699, các contract khác không đổi):

| Contract | Runtime | Ghi chú |
|---|---|---|
| ReviewCoordinator | 17.875 | Constructor còn tạo thêm ReviewerStaking (5.941). |
| ProjectRegistry | 15.428 | Chứa initcode MilestoneEscrow (11.984) vì có `new MilestoneEscrow`. |
| MilestoneEscrow | 8.603 | |
| CredentialNFT | 7.389 | |
| ReviewerStaking | 5.941 | |

**Chỉ tách ReviewerStaking thì không đủ.** Một contract rỗng có runtime 17.875 byte đã tốn 27.562.083 gas, nên Coordinator vẫn vượt trần. Registry (24,3M) cũng không được tách Staking giúp gì. Vì vậy phương án B đầy đủ gồm bốn phần sau.

#### 5.8.3 (Lịch sử) B1: tách ReviewerStaking

- Deployer tự deploy `ReviewerStaking(token, predictedCoordinator)` **trước** Coordinator. `predictedCoordinator` là địa chỉ CREATE của deployer tại nonce dự kiến cho tx deploy Coordinator.
- Constructor hiện tại của Staking đã chấp nhận một coordinator chưa có code (`ReviewerStaking.sol:76-84`), nên không phải sửa Staking.
- Constructor Coordinator nhận `staking_` thay vì tự `new ReviewerStaking` (`ReviewCoordinator.sol:168`). Nó kiểm và **fail-closed** bằng custom error:
  - `staking_.code.length > 0`;
  - `staking_.coordinator() == address(this)`;
  - `staking_.token() == token`.
- Không có `initialize`, `setStaking` hay owner. Liên kết hai chiều đều là `immutable`.
- Rủi ro là nonce lệch, ví dụ có tx khác chen vào giữa. Khi đó deploy Coordinator revert, chỉ mất phí gas, phải deploy lại Staking và tính lại địa chỉ. Preflight kiểm nonce ngay trước từng tx, và các tx được ký tuần tự (§5.5).
- Tx deploy Coordinator nhẹ đi khoảng 9,3M gas. Tổng gas gần như không đổi, nhưng có thêm 1 tx.

#### 5.8.4 (Lịch sử) B2: đưa ReviewCoordinator xuống dưới ~10 KB

Chọn một trong hai cách:
- (a) Chuyển một phần logic sang **library có hàm `public`**, deploy riêng và gọi bằng DELEGATECALL. Địa chỉ library được link cứng vào bytecode lúc build nên không thay được sau deploy. Phần nên chuyển là kiểm tra proposal/accept/timeout.
- (b) Tách thành hai contract cố định, ví dụ Coordinator và ReviewSettlement. Chúng trỏ nhau bằng `immutable`, dùng cùng cách dự đoán địa chỉ như B1.

Cả hai cách đều thay đổi phần lớn Coordinator. Vì vậy phải chạy lại toàn bộ test, invariant và Slither, và lượng thay đổi vượt xa ước lượng +57/−13 của V2-B. Chưa đo kích thước sau khi tách.

#### 5.8.5 (Lịch sử) B3: đưa ProjectRegistry xuống dưới ~10 KB

Registry nặng vì chứa initcode Escrow. Đề xuất dùng **blueprint**:
- Lưu initcode Escrow thành runtime code của 2 contract dữ liệu, mỗi contract khoảng 6 KB. Chúng không có hàm nào và byte đầu là `INVALID` (0xFE), nên không thể gọi được.
- Registry giữ 2 địa chỉ đó và `keccak256(initcode)` dưới dạng `immutable`.
- Khi `createProject`, Registry dùng `EXTCODECOPY` ghép lại initcode, kiểm keccak, nối tham số constructor, rồi `CREATE`.
- Escrow giữ nguyên constructor và các `immutable`. Không dùng proxy, không dùng clone.
- Runtime Registry ước còn vài KB; chưa đo.

Đã loại EIP-1167 clone. Clone buộc Escrow chuyển sang hàm `initialize`, biến `immutable` thành storage, và tạo rủi ro front-run hàm initialize. Như vậy là đổi mô hình bảo mật, và rất gần mô hình proxy.

#### 5.8.6 Chính sách gas

- Gas limit = ước lượng × 1,3 (Q7), cho mọi giao dịch, kể cả khi vượt 2^24. Quy tắc cũ `min(ước lượng × 1,3, 2^24)` đã bỏ.
- `eth_estimateGas` trả tổng execution gas và state gas. Riêng execution gas phải dưới 2^24; `eth_estimateGas` với đúng gas limit dự định phát hiện được nếu không phải vậy.
- Số milestone tối đa của một `createProject` trước khi chạm một trần nào đó **chưa đo**.

#### 5.8.7 Quyết định

- Owner đã quyết ngày 2026-12-22 là chưa làm phương án B. Từ 2026-12-23, phương án B không còn cần trên mạng đã có Glamsterdam.

---

## 6. Tiêu chí CV: v2 đáp ứng gì, còn gì để sau

| Tiêu chí | v2 đáp ứng (khi V2-B và V2-C xong) | Để sau, hoặc nói rõ giới hạn |
|---|---|---|
| **Bảo mật** | H1 và M1 sửa trong contract, có test hồi quy và invariant I1-I5. Slither không có phát hiện mới mức ≥ Medium (đo trên prototype). Không proxy, không admin. Fail-closed khi Coordinator lạ. | Chưa có audit. Aderyn chưa chạy. Escrow và Staking v1 vẫn còn trên chain và vẫn mang lỗi cũ. |
| **Không lộ thông tin** | Không có secret trong repo. Key Etherscan chỉ nằm trong env của phiên. Ký bằng MetaMask trên trang local. Khối escrow đọc qua public RPC, không khám phá ví. Các check `check:public-runtime`/`check:public-assets` giữ nguyên. | Public RPC thấy IP của người xem; ghi rõ trong tài liệu. |
| **Trình bày** | Xem escrow không cần ví. Phân biệt v1 "superseded" và v2 "current". Hiển thị cửa sổ kích hoạt và refund. Demo end-to-end tới `Completed` có NFT. README tiếng Anh. | Lịch sử `eth_getLogs` dài vẫn chậm trên RPC miễn phí. |
| **Bền vững** | Manifest theo chain id. Đổi testnet bằng một lệnh, có diễn tập trên fork. Tag `v1-sepolia-final` giữ v1 kiểm chứng được. Verify Sourcify không cần key. | Sepolia có thể bị ngừng; chi phí gas Sepolia có thể đổi (R2, R8). |
| **Trung thực** | KNOWN_LIMITATIONS ghi rõ v1 còn lỗi và v2 sửa gì. Không tuyên bố PASS hay "đã audit". Dùng đúng nhãn của STATUS_REGISTER. | Etherscan chưa kiểm được (429). Sourcify v1 hiện chưa verify. |

---

## 7. Kế hoạch tài liệu và phát hành

- **README (tiếng Anh, `README.md`):** thêm mục "v2 (current) vs v1 (superseded)":
  - địa chỉ v2 lấy từ manifest;
  - một đoạn tóm tắt H1/M1 có liên kết tới KNOWN_LIMITATIONS;
  - cách chạy `verify-deployment.ts` cho v1 (tag) và v2 (`main`);
  - giữ dòng "test tokens only, not audited".
  - `README.vi.md` giữ vai trò lịch sử.
- **Release `v2.0.0`:** tạo sau V2-C, trên commit merge có manifest v2.
  - Release notes gồm: thay đổi contract, địa chỉ, tx hash, bằng chứng, giới hạn còn lại, và liên kết tới `v1-sepolia-final`.
  - Tạo tag và release cần Owner cho phép.
- **KNOWN_LIMITATIONS:**
  - §1 (M1) và §9 (G2-H1): thêm "Đã sửa ở v2 (địa chỉ, commit). Deployment v1 vẫn bị ảnh hưởng và được gắn nhãn superseded."
  - §6: thêm cách tái tạo v1 từ tag.
  - Mục mới cho hành vi v2:
    - `ACTIVATION_WINDOW` 7 ngày;
    - mốc 0 ≥ `activationDeadline` + 1 ngày, và các trần ở §0.3;
    - không góp được trước khi enroll;
    - rủi ro của creator khi đặt D0 sát;
    - deploy có tổng gas vượt 2^24, hợp lệ trên mạng đã có Glamsterdam (§5.8).
- **STATUS_REGISTER:** thêm dòng V2 khi Owner duyệt đặc tả. Cập nhật nhãn theo tiến độ thật; không tự gán Done.
- **CLAUDE.md:** cập nhật đoạn "Source must keep matching deployed bytecode" và `KnownIssues.t.sol` sau V2-B.

---

## 8. Các mục [OWNER QUYẾT] và quyết định

Owner đã quyết cả 9 mục ngày 2026-12-18 (§0.1). Cột thứ ba là quyết định.

| # | Câu hỏi | Quyết định | Lý do |
|---|---|---|---|
| Q1 | `contribute` có bắt phải enroll trước không? | **Có** | Bỏ hẳn trường hợp A thay vì chỉ cho lối ra sau 7 ngày. |
| Q2 | Có bắt `D0 > activationDeadline` không? | **Có**; từ 2026-12-23 là `≥ activationDeadline + 1 ngày` (§0.3) | Không còn Escrow kích hoạt muộn mà mốc 0 đã quá hạn; xử lý luôn G2-L1. |
| Q3 | Độ dài `ACTIVATION_WINDOW`? | **7 ngày** | Đủ dài để creator enroll hoặc kích hoạt, đủ ngắn để tiền không nằm chờ lâu. |
| Q4 | Tên tag v1? | **`v1-sepolia-final`**, annotated, tại `587c69da` | `v1.0.0` có trước Phase 5 và 6. |
| Q5 | Contributor của demo là ai? | **Deployer** | Không cần ví mới, không cần nạp ETH. |
| Q6 | Bố cục manifest? | **Giữ `sepolia/` cho v1, thêm `<chainId>/v2.json` và `index.json`** | Không làm vỡ các import v1 hiện có. |
| Q7 | Hệ số gas limit cho mỗi tx? | **× 1,3 ước lượng lớn nhất của 2 RPC, mô phỏng với đúng gas đó, lỗi thì × 1,5** | Diễn tập cho thấy dùng đúng bằng ước lượng có thể thất bại. |
| Q8 | Aderyn? | **Chạy một lần, lưu evidence, không làm cổng CI** | Miễn phí, bổ sung cho Slither. |
| Q9 | Có verify lại v1 trên Sourcify/Etherscan không? | **Có, trên Sourcify** (không cần key) | v1 hiện chưa verify ở Sourcify. |

---

## 9. Rủi ro còn lại

| # | Rủi ro | Giảm thiểu |
|---|---|---|
| R1 | Đây là thiết kế cộng prototype nháp. Code cuối của V2-B có thể khác. | V2-B chạy lại toàn bộ test, Slither, diễn tập fork và đo lại gas với bytecode cuối. |
| R2 | Deploy v2 có tổng gas trên 2^24. Trên Sepolia (đã có Glamsterdam) điều này hợp lệ vì trần chỉ áp cho execution gas. Mạng chưa có Glamsterdam thì có thể từ chối. | Preflight mô phỏng đúng tx với gas limit dự định trên ít nhất 2 nguồn (R-4). Mạng khác thì ước lượng riêng trước khi lên kế hoạch. |
| R3 | `eth_estimateGas` sát nút nên tx có thể hết gas (đã gặp với `proposeReview` trên fork). | × 1,3 (Q7), mô phỏng trên 2 RPC, kiểm receipt. |
| R4 | Chưa kiểm được Etherscan (429). | V2-C kiểm lại; Sourcify không phụ thuộc Etherscan. |
| R5 | Tag `v1.0.0` có sẵn dễ gây nhầm với `v1-sepolia-final`. | Ghi rõ trong release notes và README: `v1.0.0` là bản Portfolio Public, `v1-sepolia-final` là trạng thái contract cuối của v1. |
| R6 | Test sẽ vỡ trên `main` khi sửa src: `credentialDeploy.test.ts`, 5 test cũ, `KnownIssues.t.sol`. | Danh sách ở §2.6 và §3.2. Xử lý trong cùng PR V2-B, không tắt test. |
| R7 | CredentialNFT, Escrow và Staking v1 vẫn hoạt động. Người dùng có thể góp vào Escrow v1. | Nhãn superseded và guard UI fail-closed. Không thu hồi được trên chain; ghi trong KNOWN_LIMITATIONS. |
| R8 | Sepolia có thể ngừng hoạt động hoặc đổi chi phí gas. | Manifest theo chain id và triển khai lại bằng một lệnh (§5.6). Ngân sách kiểm lại ngay lúc ký. |
| R9 | Giá gas lúc ký vượt khoảng 3,5 gwei thì deployer không còn đủ hệ số 3×. | Trang ký dừng; chờ giá giảm hoặc Owner nạp thêm ETH testnet. |
| R10 | Địa chỉ dự đoán sẽ sai nếu deployer gửi tx khác trước (nonce khác 16). | Manifest lấy từ receipt; preflight kiểm nonce. |
| R11 | (F1) Người khác tạo dự án trỏ tới địa chỉ Coordinator trước khi Coordinator được deploy. Dự án đó không bao giờ bị kiểm enroll hay chu kỳ. | Cổng `projectCount()` ở §5.1, nhãn cảnh báo ở §4.5, trần thời gian ở §0.3. Contract không chặn hẳn. |
| R12 | (F2) Timeout và finalize bị gọi trễ, tổng cộng quá 1 ngày − 1 giây, thì mốc sau quá hạn. | Creator tự gọi được cả hai hàm; giao diện nhắc creator (§4.5). |
| R13 | Tiền chỉ ra khi có người gửi lời gọi permissionless. Không có bot nào chạy sẵn. | Mốc ở §2.4.1 nói rõ giả định này; giao diện hiện nút gọi khi tới hạn. |

---

## 10. Phạm vi đã giữ trong V2-A

- Không sửa `contracts/src` hay `frontend/src`. Prototype chỉ nằm trong thư mục nháp ngoài repo; bản diff được lưu làm bằng chứng.
- Không ký, deploy, push hay đọc secret. Mọi lệnh với Sepolia là chỉ đọc (`eth_call`, `eth_estimateGas`, `eth_getBalance`, `eth_feeHistory`).
- Test đã chạy:
  - `forge test --match-contract KnownIssues` trên `main` (4/4, xác nhận lỗi tồn tại);
  - test trên prototype nháp như mô tả ở §2.6;
  - không chạy toàn bộ CI.
