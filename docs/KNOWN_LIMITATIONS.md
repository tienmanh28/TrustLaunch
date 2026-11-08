# Known limitations

> **Tóm tắt (Tiếng Việt)**
>
> 1. **Khoảng cách deadline giữa các milestone (M1):** contract chỉ yêu cầu deadline tăng dần. Nếu deadline của milestone N+1 rơi vào cửa sổ review + retry + review của milestone N, khi milestone N được finalize thì milestone N+1 đã quá hạn; bất kỳ ai cũng có thể gọi `processMilestoneTimeout` ngay và dự án chuyển sang Refundable. UI tạo dự án cũng không kiểm tra khoảng cách này. Khoảng cách an toàn: `D[N+1] >= D[N] + 2*reviewPeriod + retryPeriod + 1` (+1 vì reviewer timeout chỉ kích hoạt từ `reviewDeadline + 1`). Đã sửa trên branch `v2/m1-deadline-regression` (commit `10b68a2c`) nhưng **chưa deploy**; các contract Sepolia đã deploy vẫn còn lỗ hổng này.
> 2. **Mô hình tin cậy reviewer:** creator tự chọn reviewer; reviewer chỉ bị slash khi không hành động (10/100 mUSDC), không bị phạt khi duyệt sai; reviewer timeout được tính là một lần reject (`ReviewerTimedOutTwice`, có chủ đích).
> 3. **Ví demo:** ví mô phỏng mặc định ở trạng thái "đã kết nối" với một địa chỉ cố định; chỉ là dữ liệu demo.
> 4. **PROD-REPUTATION-001:** MetaMask cảnh báo domain hosted; không dùng cho tiền thật.

This document records limitations that are known, accepted for the current deployed contracts, and intentionally **not** changed while the Phase 5 Sepolia acceptance package is frozen. Line references are against commit `8a7055cc`.

## 1. Milestone deadline spacing (M1)

**Status:** fixed on branch `v2/m1-deadline-regression` (commit `10b68a2c`; it replaced the subject-only predecessor `f945d467`, same tree), **NOT deployed**. All deployed Sepolia `MilestoneEscrow` contracts still have this gap, and the Phase 5 Sepolia run stays on contract base `39781ebc`.

### Where

- `contracts/src/MilestoneEscrow.sol:177` — the constructor only requires each `submissionDeadline` to be strictly greater than the previous one (`input.submissionDeadline <= previousDeadline` reverts). It does not require room for the previous milestone's review and retry windows.
- `contracts/src/MilestoneEscrow.sol:344` — `finalizeMilestone` (starting at line 330) advances `currentMilestoneId` and sets the next milestone to `InProgress` without checking whether that milestone's `submissionDeadline` is still reachable.
- `contracts/src/MilestoneEscrow.sol:264` — `submitEvidence` reverts with `DeadlinePassed` once `block.timestamp > submissionDeadline`.
- `contracts/src/MilestoneEscrow.sol:303-310` — `processMilestoneTimeout` is permissionless; for an `InProgress` milestone past its deadline it marks it `Failed` and enters `Refundable` with reason `CreatorMissedDeadline`.
- `frontend/src/pages/SepoliaCreateProjectPage/SepoliaCreateProjectPage.tsx:192` passes milestone deadlines to `buildRegistryCreateInput`, which (`frontend/src/blockchain/registry.ts:80`) mirrors the contract's strictly-increasing check only. The UI does not validate spacing.

### Scenario

For milestone N with deadline `D_N`, review period `R` and retry period `Y`, the latest legitimate finalization `F` follows the reviewer-timeout path:

```
submit at D_N                          (line 264: allowed while timestamp <= submissionDeadline)
reviewDeadline = D_N + R               (line 273)
reviewer timeout at D_N + R + 1        (lines 315-316: reverts while timestamp <= reviewDeadline)
retryDeadline  = D_N + R + 1 + Y       (line 389)
resubmit at retryDeadline              (line 266: allowed while timestamp <= retryDeadline)
second reviewDeadline = D_N + 2R + Y + 1, approve at it (lines 273, 287)
finalize in the same second            (lines 330-344: no deadline on finalizeMilestone)
=> F = D_N + 2R + Y + 1
```

The `+ 1` exists because a reviewer timeout can only fire at `reviewDeadline + 1` (strict inequality at line 315; lines 324-325 on the v2 branch). An explicit reject at the review deadline gives one second less (`D_N + 2R + Y`).

For Phase 3 Coordinator projects (`REVIEW_PERIOD = RETRY_PERIOD = 48 hours`), this is `D_N + 144 hours + 1 second`.

If milestone N+1's deadline `D_{N+1}` falls inside that window and milestone N is finalized after `D_{N+1}`:

1. `finalizeMilestone(N)` sets milestone N+1 to `InProgress` (line 344).
2. The creator can no longer submit evidence for N+1 (line 264).
3. Anyone can immediately call `processMilestoneTimeout(N+1)`; the project becomes `Refundable` with `CreatorMissedDeadline` (line 310).

If `D_{N+1}` is only slightly after the finalization time, the creator still has an unreasonably short window.

### Impact

- Contributor funds are not lost: allocations already released remain creator credits, and the remaining pool is refundable pro rata.
- The creator can be forced into failure by normal use of the review and retry periods, not by their own inaction.

### Mitigation in the current version

For the deployed contracts, creators must choose deadlines satisfying:

```
D[N+1] >= D[N] + 2*reviewPeriod + retryPeriod + 1
```

plus real working time for milestone N+1. At equality, milestone N+1 is still submittable in the finalization second (line 264) and cannot yet be timed out (line 308), but the creator has no working time left.

### v2 fix (branch only, not deployed)

Branch `v2/m1-deadline-regression`, commit `10b68a2c`: the `MilestoneEscrow` constructor rejects a too-short gap with `DeadlineSpacingTooShort(index, required, actual)` using exactly the rule above. Tests: `contracts/test/MilestoneEscrowDeadlineSpacing.t.sol` (exact minimum, one second below, worst-case timeout path, happy path). This changes bytecode; contract sources on this documentation branch are unchanged, and the create UI here still does not validate spacing.

## 2. Reviewer trust model

**Status:** accepted design for the learning sandbox; also recorded in `docs/PHASE3_CORE_SECURITY_REVIEW.vi.md:123` (Sybil wallets, creator self-review via a secondary wallet, bribery/collusion).

- **Creator selects the reviewer.** `ReviewCoordinator.proposeReview` (`contracts/src/ReviewCoordinator.sol:244`) may only be called by the project creator (line 250). The Coordinator rejects the creator's own address, the escrow and system contracts, but cannot detect a second wallet controlled by the creator.
- **Slashing applies only to inaction.** `ReviewerStaking` locks `BOND_PER_REVIEW = 100e6` and slashes `INACTIVITY_SLASH = 10e6` (`contracts/src/ReviewerStaking.sol:15-16`) only when `settleLock` is called with `timedOut = true` (line 186; slash credit to the creator at line 199). The Coordinator does this from `settleTimeout` (`ReviewCoordinator.sol:366`, `settleLock(id, true)` at line 384). An incorrect approval or rejection is never slashed, and `recordDecision` credits the reward for either outcome (`ReviewCoordinator.sol:340`, reward at line 356).
- **Reviewer timeout counts as a rejection (intended).** On review timeout `processMilestoneTimeout` calls `_recordRejection(..., RefundReason.ReviewerTimedOutTwice)` (`MilestoneEscrow.sol:316`). A first timeout opens a retry window (line 387); a second rejection or timeout makes the project refundable (line 392). The creator, not the reviewer, bears the outcome of reviewer inactivity beyond the 10 mUSDC slash.

Implication: an approval proves only that the assigned reviewer signed a decision, not that the milestone was independently or correctly verified.

## 3. Demo wallet default connected state

`frontend/src/features/wallet/WalletContext.tsx:28` defines a fixed `DEFAULT_ADDRESS`, and the simulated wallet initialises as `isConnected: true` with that address (lines 40-41). This is mock state for the no-wallet Demo only; it does not represent a real wallet connection, balance or authorization. Do not treat that address as a project, Owner or test account.

## 4. PROD-REPUTATION-001 — hosted domain warning

As stated in `README.md:97`, a MetaMask unsafe/malicious-site warning was reported for the hosted domain, and its source and resolution have not been established. The hosted site is a testnet learning portfolio using mock tokens and is **not for real-funds use**. Do not bypass wallet protections or invite external users to connect a wallet until this item is resolved.
