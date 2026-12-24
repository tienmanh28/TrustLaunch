# V2-B1 — Gate 4 (lịch demo Sepolia thời gian thực) và Gate 5 (kiểm cục bộ)

Ngày: 2026-12-18. Nhánh `feat/v2-contracts-20261218`; source v2 tại `eb8325d4`, test tại `b5bdbe1e`.
Đây là ghi chép kỹ thuật, không phải nghiệm thu: chưa ký, chưa deploy, chưa review độc lập.

## Gate 4 — Lịch demo trên Sepolia, không tua thời gian

Diễn tập: fork Sepolia bằng Anvil, không dùng `evm_increaseTime`, gửi đủ 21 tx. Kết quả: `projectState = 3` (Completed),
NFT credential thuộc creator và `locked = true`. Cả 21 tx chạy hết 26 giây đồng hồ. Mọi tx đều mô phỏng được với
gas = ước lượng × 1,3, nên không cần nhánh dự phòng × 1,5 của Q7.
Evidence: `docs/evidence/v2-spec-20261218/v2b1-rehearsal.txt` (nhánh spec, commit `97029557`).

Tham số dự án dùng trong diễn tập (đặt t0 lúc tạo dự án):
- FD = t0 + 3 ngày;
- AD = FD + 7 ngày (cửa sổ kích hoạt cố định);
- D0 = AD + 1 ngày.

Người ký:
- **D** là deployer (contributor = deployer, theo Q5).
- **CR** là creator.
- **RV** là reviewer.

| # | Tx | Ký | Phụ thuộc / ràng buộc thời gian (file:line) |
|---|---|---|---|
| 1 | deploy ProjectRegistry | D (nonce 16) | — |
| 2 | deploy ReviewCoordinator (tạo luôn ReviewerStaking) | D (nonce 17) | sau 1 |
| 3 | deploy CredentialNFT | D (nonce 18) | sau 2 (constructor cần code) |
| 4 | createProject | CR | sau 2: kiểm terms đọc code của Coordinator (`MilestoneEscrow.sol:151`, `:186-199`) |
| 5 | approve mUSDC → Coordinator | CR | — |
| 6 | registerProject | CR | sau 4 và 5; cần state Funding và milestone 0 Pending (`ReviewCoordinator.sol:214-227`) |
| 7 | faucet | D | D chưa từng dùng faucet (`MockUSDC.sol:61-71`) |
| 8 | approve mUSDC → escrow | D | — |
| 9 | contribute | D | sau 6, 7, 8; v2 bắt buộc đã enroll (`MilestoneEscrow.sol:236`); cần now ≤ FD (`:233`) |
| 10 | activateProject | CR | sau 9; cần now ≤ AD (`:253`) và đã đủ goal (`:254`); **không phải chờ tới FD** |
| 11 | faucet | RV | lần claim cuối của RV cách đây khoảng 84 ngày, vượt xa cooldown 1 ngày (`MockUSDC.sol:14`) |
| 12 | approve mUSDC → Staking | RV | — |
| 13 | stake | RV | sau 11 và 12; không có thời gian khởi động (`ReviewerStaking.sol:111`) |
| 14 | submitEvidence | CR | sau 10; cần now ≤ D0 (`MilestoneEscrow.sol:286`); đặt reviewDeadline = now + 48h (`:295`) |
| 15 | proposeReview | CR | còn ít nhất 24h tới reviewDeadline, tức trong 24h đầu sau 14 (`ReviewCoordinator.sol:490-494`); `_matches` đúng ngay sau submit (`:502`) |
| 16 | acceptReview | RV | sau 15 và 13; cần now ≤ acceptBy = min(now + 24h, reviewDeadline − 24h) (`:274-276`, `:319`); khóa stake (`:335`) |
| 17 | recordDecision (approve) | RV | cần now ≤ snapshot.deadline = submit + 48h (`:347`); gọi `approveMilestone`, hàm này cần now ≤ reviewDeadline (`MilestoneEscrow.sol:309`) |
| 18 | finalizeMilestone | bất kỳ ai | **không kiểm thời gian** (`MilestoneEscrow.sol:352-358`) |
| 19 | CredentialNFT.issue | bất kỳ ai | sau 18 và 3; cần dự án Completed (`CredentialNFT.sol:73`) |

Thêm, không bắt buộc: 20 `withdrawReleasedFunds` do CR ký, 21 `claimRewards` do RV ký.

**Trả lời câu hỏi Gate 4: milestone có approve và finalize được trước deadline của nó không? Có.**
- Approve (tx 17) chỉ bị chặn trên, ở mức submit + 48h (`ReviewCoordinator.sol:347`, `MilestoneEscrow.sol:309`). Nó không có ràng buộc "phải sau D0".
- Finalize (tx 18) không kiểm thời gian.
- Trong diễn tập, tx cuối cách D0 khoảng 950.381 giây, tức khoảng 11 ngày.

**Số lần phải chờ là 0.**
- Đường găng gồm khoảng 12 block liên tiếp, xấp xỉ 2,5 phút, cộng thời gian Owner bấm ký trong MetaMask.
- Có thể bắt đầu bất cứ lúc nào: mọi ràng buộc chỉ là chặn trên, tính từ thời điểm chính các tx trước đó.
- Không cần phương án [OWNER QUYẾT] để rút ngắn thời gian chờ, và không đổi code.

Trạng thái faucet và nonce đọc trên Sepolia thật lúc 1797533808 (block 12357880), chỉ đọc:
- D: nonce 16, 0,812 ETH.
- CR: 1.837,99 mUSDC, nonce 89, 0,814 ETH.
- RV: đã mint 1.000e6, nonce 35, 1,05 ETH.

Nếu một trong ba ví ký tx khác trước buổi demo, nonce của D sẽ đổi. Khi đó các địa chỉ dự đoán (REG/COO/NFT/STK) đổi theo,
và phải ước lượng lại gas.

> **Đính chính 2026-12-23: không dùng bảng gas limit dưới đây.** Bảng tính từ `gasUsed` trên fork với bytecode V2-B1.
> Số tính từ ước lượng thật với bytecode V2-B1.7 (`87f1122c`): Registry 32.351.491, Coordinator 49.124.397,
> NFT 15.559.382, createProject 19.650.572. V2-C phải đo lại ngay trước khi ký.

Gas limit cho 4 tx lớn (× 1,3, đặt tay trong MetaMask):

| Tx | Gas limit |
|---|---|
| Registry | 31.277.149 |
| Coordinator | 48.736.084 |
| NFT | 15.435.361 |
| createProject | 19.303.168 |

Ba tx Registry, Coordinator và createProject có gas limit vượt 2^24 = 16.777.216.
Sepolia hiện không áp trần này (xem §5.8 của spec).

## Gate 5 — Kiểm cục bộ trên worktree này (`contracts/out` build từ v2)

Contracts (forge 1.8.4):
- `forge fmt --check` exit 0.
- `forge build` exit 0.
- `forge test`: 31 suite, 358 passed, 0 failed, 0 skipped.

### Test và check frontend vỡ vì bytecode đổi (KHÔNG sửa ở B1; để B3 xử lý)

| Test / check | Vị trí | Lý do |
|---|---|---|
| Vitest `initcode guard › accepts exactly the reviewed initcode and rejects any change` | `frontend/src/preflight/credentialDeploy.test.ts:13` | Initcode của CredentialNFT build từ v2 không còn khớp `INITCODE_KECCAK` của v1 (`frontend/src/preflight/credentialDeploy.ts:9`, `0x37dade22…3e73`). Metadata hash thay đổi vì `MilestoneEscrow.sol` thay đổi. |
| `bun run check:sepolia-bytecode` (exit 1) | `frontend/scripts/verify-sepolia-bytecode.ts:32` | Chặn ở bước `git diff --exit-code <manifest.gitCommit 0bac4537> -- contracts/src/MilestoneEscrow.sol …` vì source v2 khác source đã deploy. Script dừng trước bước so bytecode qua RPC. |

Vitest tổng: 166 file, 1 file vỡ; 3.398 test, 3.397 qua, 1 vỡ (test ở bảng trên).
Test `the reviewed keccak constant is the plan value` (cùng file, dòng 115) vẫn qua vì nó chỉ so hằng số.

### Đã chạy, exit 0 với artifact v2

- **Kiểm tĩnh:** `lint`, `check:vesting-bindings`, `check:governance-bindings`, `check:deployment-scripts`, `check:phase2-scripts`,
  `check:pinning-scripts`, `check:reviewer-history-scripts`, `check:credential-scripts`, `check:governance-wallet-bindings`.
- **Indexer và backend:** `test:governance-indexer`, `test:indexer`, `test:indexer-api`, `test:reviewer-backend`.
- **Build:** `build:full` + `check:full-runtime`; `build:publication` (gồm `build`, `check:public-runtime`, đóng gói, `check:publication`).
- **Playwright:**

  | Suite | Kết quả |
  |---|---|
  | `test:browser` (Full DApp) | 32/32 |
  | `final-ux.browser.config.ts` | 5/5 |
  | `test:vesting-browser` | 8/8 |
  | `test:governance-browser` | 7/7 |
  | `playwright.credential.config.ts` | 4/4 |
  | `test:portfolio-browser` | 71/71 |

Lưu ý khi đọc các kết quả trên:
- Exit 0 không có nghĩa frontend đã hỗ trợ ngữ nghĩa v2.
- Website công khai vẫn trỏ vào stack v1 đã deploy (snapshot tĩnh và manifest v1).
- Contributor phải chờ enroll mới góp được tiền. Hành vi này nằm trong contract v2 và chưa được test UI riêng.
- Việc cập nhật pin và manifest cho v2 thuộc B3.
