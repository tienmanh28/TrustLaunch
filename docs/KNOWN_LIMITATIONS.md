# Known limitations

> **Tóm tắt (Tiếng Việt)**
>
> 1. **Khoảng cách deadline giữa các milestone (M1):** contract chỉ yêu cầu deadline tăng dần. Nếu deadline của milestone N+1 rơi vào cửa sổ review + retry + review của milestone N, khi milestone N được finalize thì milestone N+1 đã quá hạn; bất kỳ ai cũng có thể gọi `processMilestoneTimeout` ngay và dự án chuyển sang Refundable. UI tạo dự án nay chặn khoảng cách quá ngắn (xem dưới), nhưng giao dịch gọi thẳng contract vẫn tạo được dự án như vậy. Khoảng cách an toàn: `D[N+1] >= D[N] + 2*reviewPeriod + retryPeriod + 1` (+1 vì reviewer timeout chỉ kích hoạt từ `reviewDeadline + 1`). **Đã sửa ở v2, đã deploy lên Sepolia 24/12/2026:** constructor v2 trên nhánh `feat/v2-contracts-20261218` (commit `95e378ac`) từ chối khoảng cách quá ngắn bằng `DeadlineSpacingTooShort`. Từ commit `87f1122c` (23/12/2026), v2 đòi khoảng dư 1 ngày thay cho 1 giây; xem §11, F2. Bản sửa đã nằm trên `main` qua `95e378ac` và `87f1122c`. Bản đầu tiên là commit `10b68a2c` trên nhánh `v2/m1-deadline-regression`; nhánh này đã xóa ngày 25/12/2026, mã commit được giữ lại làm lịch sử. Các contract v1 trên Sepolia không sửa được và vẫn còn lỗ hổng này. Guard phía UI đã được merge ngày 09/11/2026 (`df37edd4`, nay đã nằm trên `main`).
> 2. **Mô hình tin cậy reviewer:** creator tự chọn reviewer; reviewer chỉ bị slash khi không hành động (10/100 mUSDC), không bị phạt khi duyệt sai; reviewer timeout được tính là một lần reject (`ReviewerTimedOutTwice`, có chủ đích).
> 3. **Ví demo:** ví mô phỏng mặc định ở trạng thái "đã kết nối" với một địa chỉ cố định; chỉ là dữ liệu demo.
> 4. **PROD-REPUTATION-001:** MetaMask từng cảnh báo domain này. Ngày 24/12/2026 domain không nằm trong danh sách chặn công khai của MetaMask, nhưng chưa rõ vì sao từng bị cảnh báo nên mục này vẫn mở. Không dùng cho tiền thật. Xem §4.
> 5. **Cửa sổ bỏ phiếu governance P5-10B:** voting period 20 block (~4 phút) quá ngắn cho việc ký thủ công bằng hai ví + đối soát dưới độ trễ Sepolia thật; bước 13 (vote Against) lỡ cửa sổ và được bỏ qua theo phê duyệt của Owner (`skippedSteps`, commit `387b5ff0`). Demo governance sau này nên dùng voting period dài hơn (100+ block) hoặc ký được chuẩn bị/script sẵn.
> 6. **Tái tạo bytecode v1 từ tag `v1-sepolia-final`:** từ v2.0.0, `main` chứa source v2, nên muốn dựng lại v1 phải lấy tag này. Từ PR #8, `contracts/remappings.txt` (remapping `@openzeppelin`, cần cho Phase 5/6) làm đổi metadata hash của mọi contract. Build mặc định vẫn khớp chính xác CredentialNFT nhưng ProjectRegistry/ReviewCoordinator Phase 3 chỉ khớp phần code thực thi, khác ở metadata CBOR. Source không đổi; build không remapping (lệnh ở mục 6) tái tạo chính xác bytecode Phase 3 đang chạy.
> 7. **G2-H1 (HIGH, review 17/12/2026):** escrow Phase 3 nhận góp vốn trước khi đăng ký với Coordinator. Đã góp đủ mà chưa đăng ký thì không kích hoạt được và cũng không hoàn tiền được. Nếu thời hạn review/retry khác 48 giờ, dự án không bao giờ đăng ký được, nên tiền **bị khoá vĩnh viễn**. UI đã chặn Contribute và chặn tạo dự án sai điều khoản, nhưng gọi thẳng contract vẫn mắc kẹt. **Đã sửa ở v2, đã deploy lên Sepolia 24/12/2026** (nhánh `feat/v2-contracts-20261218`, commit `eb8325d4`, cùng đợt với M1): cửa sổ kích hoạt cố định 7 ngày, constructor từ chối điều khoản Coordinator không nhận, `contribute` đòi đã đăng ký. Hai kiểm tra sau chỉ có tác dụng với dự án tạo khi Coordinator đã có code (§11, F1). Contract v1 trên Sepolia vẫn còn lỗi. Xem §9.
> 8. **Deploy v2 có tổng gas trên 2^24:** `ProjectRegistry` ~24,9M gas, `ReviewCoordinator` ~37,8M gas, và gas limit của `createProject` (~19,7M) đều vượt 16.777.216. Trên mạng đã có Glamsterdam (gồm Sepolia) điều này hợp lệ: trần 2^24 của EIP-7825 chỉ áp cho execution gas, còn state gas tính riêng theo EIP-8037. Không cần phương án B. Mạng chưa có Glamsterdam phải ước lượng riêng. Xem §10.
> 9. **Thời hạn không có trần (F3 Medium, F4 Low, review 23/12/2026): vẫn tồn tại ở v1 đang chạy trên Sepolia.** Dự án v1 có thể đặt hạn góp vốn, hạn nộp mốc hoặc (với reviewer không phải Coordinator) chu kỳ review cực xa. Tiền đã góp vào dự án như vậy có thể kẹt vô thời hạn. Hãy xem các hạn trước khi góp. **Đã sửa ở v2, đã deploy lên Sepolia 24/12/2026** (commit `87f1122c`): góp vốn tối đa 90 ngày, mốc cuối tối đa 730 ngày, mỗi chu kỳ tối đa 30 ngày. Xem §11, gồm cả giới hạn còn lại của F1 và F2.
> 10. **Demo v2 (24/12/2026):** đã đi hết 20 bước trên Sepolia, nhưng một người giữ cả ba ví. Nhánh bị từ chối và hoàn tiền của v2 mới chạy trên fork và trong test. Xem §12.
> 11. **Thư viện và security headers (24/12/2026):** còn 2 lỗ hổng mức cao trong `happy-dom`, chỉ dùng khi chạy unit test, không có trong website. Xem §15.
> 12. **Phase 4:** source của contract khiếu nại đã deploy **không có trong repo này**; người đọc không dựng lại hay review được. Xem §13.
> 13. **Chế độ Người mới và bản mô phỏng:** đưa file lên IPFS vẫn phải tự làm; phụ thuộc RPC và gateway công cộng; chưa thử với người dùng mới thật. Xem §14.

This document records limitations that are known, accepted for the current deployed contracts, and intentionally **not** changed while the Phase 5 Sepolia acceptance package is frozen. Line references are against commit `8a7055cc`.

## 1. Milestone deadline spacing (M1)

**Status:** fixed on `main` through commits `95e378ac` (constructor rule) and `87f1122c` (1-day buffer), and included in the v2 contracts deployed on Sepolia on 2026-12-24. The first version was commit `10b68a2c` (it replaced the subject-only predecessor `f945d467`, same tree) on branch `v2/m1-deadline-regression`; that branch was deleted on 2026-12-25 and the hash is kept as history. All v1 Sepolia `MilestoneEscrow` contracts still have this gap, and the Phase 5 Sepolia run stays on contract base `39781ebc`.

### Where

- `contracts/src/MilestoneEscrow.sol:177` — the constructor only requires each `submissionDeadline` to be strictly greater than the previous one (`input.submissionDeadline <= previousDeadline` reverts). It does not require room for the previous milestone's review and retry windows.
- `contracts/src/MilestoneEscrow.sol:344` — `finalizeMilestone` (starting at line 330) advances `currentMilestoneId` and sets the next milestone to `InProgress` without checking whether that milestone's `submissionDeadline` is still reachable.
- `contracts/src/MilestoneEscrow.sol:264` — `submitEvidence` reverts with `DeadlinePassed` once `block.timestamp > submissionDeadline`.
- `contracts/src/MilestoneEscrow.sol:303-310` — `processMilestoneTimeout` is permissionless; for an `InProgress` milestone past its deadline it marks it `Failed` and enters `Refundable` with reason `CreatorMissedDeadline`.
- UI (historical at `8a7055cc`): the create page passed deadlines to `buildRegistryCreateInput`, which mirrored only the strictly-increasing check. Since `df37edd4` (on `main`) the create page (`SepoliaCreateProjectPage.tsx:155-159`) and `buildRegistryCreateInput` (`frontend/src/blockchain/registry.ts:28`, `findDeadlineSpacingIssue`) reject too-short gaps; see "UI-side guard" below.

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

### UI-side guard (merged 2026-11-09)

The UI-side deadline-spacing guard was merged on 2026-11-09 as commit `df37edd4` (cherry-picked from `eb1b6b13` without the contract change). It was first committed on `feature/phase5-sepolia-preflight` and is now on `main`. The create form and `buildRegistryCreateInput` now reject a milestone deadline below `D[N] + 2*reviewPeriod + retryPeriod + 1` before any wallet or RPC call.

The v1 contracts were not changed, so this limitation still stands for them; the v2 contracts (deployed on Sepolia on 2026-12-24) carry the fix. A transaction built outside this UI can still create a v1 project with too-tight deadlines.

### Mitigation in the current version

For the deployed contracts, creators must choose deadlines satisfying:

```
D[N+1] >= D[N] + 2*reviewPeriod + retryPeriod + 1
```

plus real working time for milestone N+1. At equality, milestone N+1 is still submittable in the finalization second (line 264) and cannot yet be timed out (line 308), but the creator has no working time left.

### v2 fix (fixed in v2, deployed on Sepolia 2026-12-24)

**Status: đã sửa ở v2, đã deploy lên Sepolia 24/12/2026.** The fix ships on branch `feat/v2-contracts-20261218` (commit `95e378ac`), together with the G2-H1 fix (§9). Since commit `87f1122c` (2026-12-23) the rule is stricter than the one above: `D[N+1] >= D[N] + 2*reviewPeriod + retryPeriod + 1 day` (exactly 7 days apart with 48 h / 48 h), and the first deadline must be at least `activationDeadline + 1 day`, where `activationDeadline = fundingDeadline + 7 days`. On the latest legitimate path the next milestone now keeps 1 day minus 1 second instead of 0 seconds. Residual: if timeout and finalize calls are late by more than that in total, the next milestone still expires (§11, F2). On that branch the regression tests are `contracts/test/RegressionH1M1.t.sol` (`test_Regression_M1_TightDeadlinesRejectedAtConstruction`, `test_Boundary_M1_ExactMinimumAcceptedAndOneBelowRejected`), which assert the **fixed** behaviour. A halmos proof covers the constructor rule for symbolic deadlines and periods (`contracts/test/halmos/MilestoneEscrowWindows.halmos.t.sol`).

First version, commit `10b68a2c` on branch `v2/m1-deadline-regression` (branch deleted on 2026-12-25; the fix is on `main` through `95e378ac` and `87f1122c`): the `MilestoneEscrow` constructor rejects a too-short gap with `DeadlineSpacingTooShort(index, required, actual)` using exactly the rule above. Tests: `contracts/test/MilestoneEscrowDeadlineSpacing.t.sol` (exact minimum, one second below, worst-case timeout path, happy path). This changes bytecode, so the v1 sources were left as they are; they are kept at tag `v1-sepolia-final`. There, `contracts/test/KnownIssues.t.sol` (`test_KnownIssue_M1_TightDeadlinesForceRefundWithoutCreatorFault`) pins the unfixed behaviour of v1. Since v2.0.0 `main` holds the v2 sources, where that file is `contracts/test/RegressionH1M1.t.sol` and asserts the fixed behaviour. The UI guard is on `main` (see above). The v2 redeploy that ships this fix also ships the G2-H1 fix (§9).

## 2. Reviewer trust model

**Status:** accepted design for the learning sandbox; also recorded in `docs/PHASE3_CORE_SECURITY_REVIEW.vi.md:123` (Sybil wallets, creator self-review via a secondary wallet, bribery/collusion).

- **Creator selects the reviewer.** `ReviewCoordinator.proposeReview` (`contracts/src/ReviewCoordinator.sol:244`) may only be called by the project creator (line 250). The Coordinator rejects the creator's own address, the escrow and system contracts, but cannot detect a second wallet controlled by the creator.
- **Slashing applies only to inaction.** `ReviewerStaking` locks `BOND_PER_REVIEW = 100e6` and slashes `INACTIVITY_SLASH = 10e6` (`contracts/src/ReviewerStaking.sol:15-16`) only when `settleLock` is called with `timedOut = true` (line 186; slash credit to the creator at line 199). The Coordinator does this from `settleTimeout` (`ReviewCoordinator.sol:366`, `settleLock(id, true)` at line 384). An incorrect approval or rejection is never slashed, and `recordDecision` credits the reward for either outcome (`ReviewCoordinator.sol:340`, reward at line 356).
- **Reviewer timeout counts as a rejection (intended).** On review timeout `processMilestoneTimeout` calls `_recordRejection(..., RefundReason.ReviewerTimedOutTwice)` (`MilestoneEscrow.sol:316`). A first timeout opens a retry window (line 387); a second rejection or timeout makes the project refundable (line 392). The creator, not the reviewer, bears the outcome of reviewer inactivity beyond the 10 mUSDC slash.

Implication: an approval proves only that the assigned reviewer signed a decision, not that the milestone was independently or correctly verified.

## 3. Demo wallet default connected state

`frontend/src/features/wallet/WalletContext.tsx:28` defines a fixed `DEFAULT_ADDRESS`, and the simulated wallet initialises as `isConnected: true` with that address (lines 40-41). This is mock state for the no-wallet Demo only; it does not represent a real wallet connection, balance or authorization. Do not treat that address as a project, Owner or test account.

## 4. PROD-REPUTATION-001 — hosted domain warning

A MetaMask unsafe/malicious-site warning was once reported for the hosted domain, and its source and resolution have not been established. The hosted site is a testnet learning portfolio using mock tokens and is **not for real-funds use**. Do not bypass wallet protections or invite external users to connect a wallet until this item is resolved.

**Checked on 2026-12-24 (22:14, UTC+7):** `trustlaunch.pages.dev` is on neither public list that MetaMask uses.

| List | Version read | Result |
|---|---|---|
| [eth-phishing-detect](https://github.com/MetaMask/eth-phishing-detect) `src/config.json` | commit `b374e693249a4d6acf900dd93fcb63c7b7f8bef1`; 125,951 blocked entries, 8 fuzzy entries | no match |
| Live list served to wallets, `phishing-detection.api.cx.metamask.io/v1/stalelist` | `lastUpdated` 1797995951; 119,282 domains, 6,752 paths | no match |

There is therefore no entry to ask MetaMask to remove. Other warning sources, such as transaction scanners and browser block lists, were not checked, and the lists can change. The item stays OPEN because the cause of the first warning was never found.

## 5. P5-10B governance voting window

**Status:** occurred during the Phase 5 Sepolia sandbox run (P5-10B, Option B, 2026-11-09); accepted by the Owner as a residual. No contract change; this is an operational lesson for future demos.

### What happened

- The sandbox governors were deployed with a 20-block voting period (about 4 minutes on Sepolia), per the reviewed step plan (`deploy-voting-governor`: delay 1 / period 20 / threshold 1 / quorum 4%).
- That window proved too tight for manual signing across two wallets (D votes For, V votes Against) plus the dual-RPC reconciliation required between steps, under real Sepolia latency.
- The timed proposal's voting window closed at block 12097467 before step 13 (`vote-timed-against`, signed by V) could be submitted. The proposal therefore passed 0 Against / 600 For / 0 Abstain, uncontested, instead of the planned 400 / 600 / 0.

### How it was handled

- The Owner approved skipping step 13 via a new, narrow `skippedSteps` mechanism (commit `387b5ff0` on `feature/phase5-sepolia-preflight`):
  - only exactly `[13]` can be skipped; an approval without `skippedSteps` keeps the original strict 18-step sequence;
  - the skipped step can never be previewed, approved or claimed, and is journaled as `SKIPPED_BY_OWNER_APPROVAL`;
  - every later step re-checks live that the timed proposal has ended Succeeded/Queued/Executed and that V never voted;
  - final acceptance requires the exact tally `[0, 600e18, 0]` and reports 17 verified transactions plus 1 skipped step.
- The Owner's decision is recorded in `OWNER_ACCEPTANCE_DECISION.md` under the Phase 5 worktree's local verification folder `.verification/p5-10-readiness-20261108/`. Note that `.verification/` is git-ignored, so that file is a local record, not a committed one; the committed record is the `387b5ff0` commit message and the Phase 5 status in `README.md` on that branch.

### Recommendation for future governance demos

- Use a longer voting period (for example 100+ blocks, about 20+ minutes on Sepolia) when steps are signed manually, or
- pre-stage and script the signing (prepared, reviewed transactions submitted back to back) if a tight window is required to keep the demo short.
- In either case, budget for the reconciliation step between transactions, not only for wallet confirmation time.

## 6. Reproducing v1 bytecode from tag `v1-sepolia-final`

**Status:** recorded 2026-11-10 when PR #8 was merged to `main` (merge commit `df53b298`). No source change and no on-chain impact. **Since v2.0.0 `main` holds the v2 sources, so v1 is rebuilt from tag `v1-sepolia-final`.** `bun run check:sepolia-bytecode` does this for v1 and v2 (last paragraph).

- PR #8 adds the vendored OpenZeppelin tree and `contracts/remappings.txt` (`@openzeppelin/contracts/=lib/openzeppelin-contracts/contracts/`), which Phase 5 and Phase 6 need. solc records remappings in each contract's metadata, so the metadata hash changes for **every** contract, including ones that do not import OpenZeppelin.
- With the default build at that tag, the v1 CredentialNFT reproduces its Sepolia deploy input exactly (initcode keccak `0x37dade22…3e73`). The Phase 3 contracts ProjectRegistry (`0x2cfd0c58…3547`) and ReviewCoordinator (`0x7526bdd1…3555`) match the live runtime code **only in the executable part**. The two CBOR metadata hashes differ.
- `contracts/src/MilestoneEscrow.sol`, `ProjectRegistry.sol`, `ReviewCoordinator.sol`, `ReviewerStaking.sol` and `foundry.toml` are unchanged by PR #8. Building them without remappings reproduces the live Phase 3 runtime byte for byte, immutables aside (checked 2026-11-10 against two public Sepolia RPCs):

```bash
# in a separate worktree of the v1 tag (do not edit your working tree)
git worktree add ../trustlaunch-v1 v1-sepolia-final && cd ../trustlaunch-v1/contracts
rm remappings.txt
FOUNDRY_AUTO_DETECT_REMAPPINGS=false forge build src/ProjectRegistry.sol src/ReviewCoordinator.sol src/ReviewerStaking.sol
```

The legacy `bun run check:sepolia-bytecode` (Phase 1 manifest, `gitCommit 0bac4537`) was stale from the Phase 3 contract change `a5e7f7c0` until 2026-12-23. That is unrelated to this item. The command was then corrected: it compiles Phase 1 and v1 from the commit or tag recorded for them, and checks the v2 build against `contracts/deployments/v2-bytecode.json` and, once deployed, against the chain.

## 7. Final publication release (2026-11-13)

- **No independent security audit** of any contract. Sepolia test tokens only; no mainnet or production-readiness claim; production token economics and treasury policy are out of scope.
- **M1 deadline spacing is not fixed in the v1 contracts.** It is fixed in the separate v2 contracts, deployed on Sepolia on 2026-12-24 (§12). The v1 contracts still accept too-close deadlines; only the UI guard blocks them.
- **Phase 3/4 residuals are unchanged:** Phase 3 original scope PARTIAL with G1/G7 BLOCKED; Phase 4 PARTIAL (1 of 6 live scenarios, five Owner-deferred, recovery stopped at seal 94). This release does not claim Phases 1–6 all reached strict closure.
- **The owner site is read-only/Demo.** Real funding, claims, staking writes, vesting/governance writes, CredentialNFT mint and Phase 4 LIVE scenarios are RESTRICTED. Connecting a wallet never grants sign/send.
- **Automatic production deployment: re-enabled by the Owner on 2026-12-17.** Timeline: on 2026-11-10 PR #15's merge `d09e0d12` was built from `main` by the Git integration (deployment `b9b12227`, no branch alias), so automatic production deployment was on; the Cloudflare API read `production_deployments_enabled` as `true` on 2026-11-12 19:42Z and `false` on 2026-11-13 13:26Z; after that, production changed only by manual deploy, and on 2026-12-17 the live site served deployment `b4d7f072` (manual deploy of `bc2735af`, PR #20 merge; bundle `index-CYqFp3RZ.js`, `index-B6KfixNS.css`), while the merges of PR #21 (`bdaa14ed`) and PR #22 (`59fc195b`) received no Cloudflare check-run. On 2026-12-17 the Owner turned on automatic production branch deployments for `main` in the Cloudflare dashboard; preview settings were not changed. From then on a merge to `main` publishes production unless the merge-commit title starts with `[CF-Pages-Skip]`. Releases are not made through deploy hooks. The first automatic deploy after re-enabling is the merge of the PR that records this change; whether it ran, and which bundle the live site serves, is verified from the merge commit's "Cloudflare Pages" check-run and the live bundle, not assumed from this text.
- **PR #18 merge commit `32723fef` lacks `[CF-Pages-Skip]`.** Its check-run reports deployment `daf71f6c` at 12:55Z, three hours after the 09:57Z merge, consistent with the manual deploy recorded at the time rather than an automatic build. It is no longer the production deployment (see above).
- **PR #15 merge commit `d09e0d12` (2026-11-10) also lacks `[CF-Pages-Skip]`** (not recorded at the time; found by the 2026-12-17 review). Its check-run reports deployment `b9b12227` built from `main`, i.e. the automatic production build of that day.
- **PROD-REPUTATION-001 OPEN:** the MetaMask domain warning is unverified; do not bypass wallet protections.
- **Availability and freshness:** RPC can fail; pinned snapshots have historical cutoffs; IPFS availability is separate from integrity.
- **Hosted browser tests depend on origin latency.** The PoS Lab Pause test previously assumed local latency; fixed by waiting for the Pause button to be enabled. The portfolio-browser specs hard-code `http://127.0.0.1:4322`, so running them against production requires an origin-substituted copy; this was done for acceptance and is not a checked-in script.
- **Rollback is documented, not exercised** (see [RELEASE_NOTES.md](../RELEASE_NOTES.md#deploy-and-rollback)).
- **WSL browser tests** need `LD_LIBRARY_PATH` pointing at extracted Chromium libraries (missing `libnspr4`).

## 8. Unified website (2026-11-13)

- **The root is no longer wallet-free by construction.** The retired Portfolio Public build never contacted a wallet at `/`. The unified website uses the read-only policy previously published at `/owner/`: nothing contacts a wallet until the visitor clicks Connect, and then only `eth_chainId`/`eth_accounts`/`eth_requestAccounts` are allowed. Public exposure is unchanged (the same policy was already public at `/owner/`), but the boundary is now "explicit consent, identity reads only", not "no wallet code path". Because PROD-REPUTATION-001 is OPEN, connecting is never required to view any page; the Sepolia dashboard and reviewer pages do still offer an optional "Kết nối ví" button to read the visitor's own account (identity reads only).
- **Demo wallet looks connected.** The header shows a simulated Demo address on Demo pages (see §3). It is labelled Demo in its menu and the connect button reads "Kết nối ví Demo", but a first-time visitor may still read it as a real wallet.
- **Legacy `/owner/*` links are canonicalised client-side.** Cloudflare Pages SPA fallback serves the app; JavaScript then rewrites the URL to the root path. There is no HTTP redirect, so crawlers and non-JS clients still see the `/owner/...` URL.
- **Header mode label is hidden below 640px.** On phones the per-page notice carries the DEMO / SEPOLIA READ-ONLY / RESTRICTED label instead.
- **Tabs opened on the old two-app site** may request `/owner/assets/*.js` after the deploy and receive `index.html`; a reload fixes it.
- **Retired names remain in tooling:** `dev:portfolio`, `check-portfolio-build.ts`, `playwright.portfolio.config.ts`, `wrangler.portfolio.json` and `PORTFOLIO_LEGACY_PATH` keep their names (CI, Pages build config and docs reference them) but now build or check the unified website.
- **Hosted runs of `website-public.e2e.ts` need an origin-substituted copy**, as for the lab suites (§7). `publication.browser.ts` and `verify:deeplinks-live` accept a hosted origin directly.

## 9. Funded but unenrolled Phase 3 escrow locks funds (G2-H1)

**Severity:** HIGH. **Found:** independent review 2026-12-17. **Status:** present in every deployed Phase 3 `MilestoneEscrow` (Registry `0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547`). The v1 contracts cannot be changed; the UI blocks the paths it controls. **Đã sửa ở v2, đã deploy lên Sepolia 24/12/2026:** the v2 sources are on `main` since v2.0.0 (see "v2 fix" below). Line references are against `bc2735af`.

### Where

- `contracts/src/MilestoneEscrow.sol:208-225`: `contribute` does not check Coordinator enrollment.
- `contracts/src/MilestoneEscrow.sol:227-243`: `activateProject` requires `isEnrolledEscrow(this)` when `enrollmentRegistry != 0` (escrows whose reviewer is the canonical Coordinator) and otherwise reverts `EnrollmentRequired`.
- `contracts/src/MilestoneEscrow.sol:245-250`: `triggerFundingRefund` reverts `FundingGoalExceeded` once `totalContributed == fundingGoal`.
- `contracts/src/MilestoneEscrow.sol:359`: `claimRefund` needs `Refundable`, which neither path above can reach.
- `contracts/src/ReviewCoordinator.sol:214-229`: only the creator can call `registerProject`, and it reverts `UnsupportedProjectTerms` unless the escrow's review and retry periods equal `REVIEW_PERIOD`/`RETRY_PERIOD` (48 h each, lines 17-18). `ProjectRegistry.createProject` does not check this.

### Scenario

- **Case A, creator never enrolls:** the escrow reaches its funding goal and stays in `Funding`. No one except the creator can unlock it. A late `registerProject` (even after the funding deadline) followed by `activateProject` releases it, so the creator can hold contributor funds hostage.
- **Case B, unsupported terms:** the project was created with a review or retry period other than 48 h while the Coordinator is its reviewer. `registerProject` always reverts, so once fully funded the funds are **locked permanently**.

### Proof

At tag `v1-sepolia-final`: `contracts/test/KnownIssues.t.sol` (ported from the review PoC `ReviewPoC_Stuck.t.sol`):

- `test_KnownIssue_H1_FundedUnenrolledLocksFunds` (case A, 365 days later: activate, refund and claim all fail).
- `test_KnownIssue_H1_UnsupportedTermsLockFundsForever` (case B).
- `test_KnownIssue_H1_CaseA_OnlyCreatorEnrollmentReleasesFunds` (the boundary of case A).

These are **known-issue tests**: they assert the buggy behaviour of the v1 contracts. In v2, and so on `main` since v2.0.0, the file is `contracts/test/RegressionH1M1.t.sol` and asserts the fixed behaviour (for example `test_Regression_H1_ContributeBeforeEnrollmentReverts`, `test_Regression_H1_UnsupportedTermsRejectedAtCreation`, `test_Regression_H1_FundedNotActivatedRefundableAfterActivationDeadline`).

### On-chain check (2026-12-17)

Every escrow created by the two recorded Sepolia Registries was read through PublicNode and Tenderly at block `12354963` (same block hash on both; 244 fields per RPC, 0 mismatches). None is stuck or at risk:

| Escrow | Registry | State | Funded / goal | Review / retry | Enrollment |
|---|---|---|---|---|---|
| `0xbAbc8076…ee43` | Phase 3 `0x2CFD…3547` | Completed | 1 / 1 mUSDC | 48 h / 48 h | enrolled |
| `0xebc61474…5bD9` | Phase 3 `0x2CFD…3547` | Refundable | 1 / 1 raw unit | 48 h / 48 h | enrolled (1 raw unit unclaimed; `claimRefund` open) |
| `0x07A301D4…FdaB` | Phase 2 `0xD41e…2c3e` | Funding, deadline passed | 0 / 1000 mUSDC | 48 h / 72 h | legacy reviewer, no enrollment |
| `0x4358D56F…4F51` | Phase 2 `0xD41e…2c3e` | Completed | — | 48 h / 72 h | legacy reviewer, no enrollment |
| `0xD586d3eE…933e` | Phase 2 `0xD41e…2c3e` | Funding, deadline passed | 0 | 48 h / 72 h | legacy reviewer, no enrollment |
| `0x1bf4F397…8848` | Phase 2 `0xD41e…2c3e` | Funding, deadline passed | 0 | 48 h / 48 h | pre-HIGH1 Coordinator; escrow bytecode has no enrollment check |

The full table and scripts are kept outside the repository with the review evidence.

### UI mitigation (on `main`)

- **Contribute:** `frontend/src/blockchain/contributionGuard.ts` (`readContributionGuard`) reads, at the page's snapshot block, the escrow's `enrollmentRegistry`, then the Coordinator's `isEnrolledEscrow`, `REVIEW_PERIOD` and `RETRY_PERIOD`. Approve and Contribute stay disabled, with a plain-language reason, unless the escrow is enrolled with matching terms. Escrows without the enrollment getter (Phase 1/2) are unaffected. The Full DApp gateway re-reads the guard before simulating or signing a contribution. Any read error **blocks** (fail-closed).
- **Create:** Phase 3 mode already forces 48 h / 48 h and re-reads the Coordinator policy before signing (`SepoliaCreateProjectPage.tsx:156, 191-193, 200`). In non-Phase-3 mode, `readCreateTermsBlock` mirrors the escrow constructor: if the typed reviewer's `registry()` is this Registry, the periods must equal the Coordinator policy, or creation is refused.

**Limit:** this only protects people using this UI. Anyone calling `contribute` or `createProject` directly (Etherscan, scripts, another front end) can still create case A or case B, and the public website is read-only, so it is not a transaction path anyway.

### v2 fix (fixed in v2, deployed on Sepolia 2026-12-24)

**Status: đã sửa ở v2, đã deploy lên Sepolia 24/12/2026.** All three points below are implemented on `feat/v2-contracts-20261218` (commit `eb8325d4`): the activation window is fixed at 7 days (`activationDeadline = fundingDeadline + 7 days`; activation only at `t <= activationDeadline`, funded refund (`ActivationDeadlineMissed`) only at `t > activationDeadline`), the constructor reverts `UnsupportedCoordinatorTerms`, and `contribute`/`activateProject` require enrollment (fail-closed). Tests on that branch: `RegressionH1M1.t.sol`, fuzz/invariant suites, the integration invariant suite on the real Registry/Coordinator/Staking (`contracts/test/invariant/Integration.invariant.t.sol`) and halmos proofs that activation and the funded refund are never both possible (`contracts/test/halmos/MilestoneEscrowWindows.halmos.t.sol`). **Condition (added 2026-12-23):** the terms check and the enrollment check apply only to escrows created when the reviewer address already has code. An escrow created before the Coordinator is deployed skips both for good (§11, F1); its funds are still released by the numeric bound in `docs/V2_SPEC.vi.md` §2.4.1. The v1 Sepolia contracts above still have the issue. The original direction, for reference:

Ship together with the M1 fix (§1) in **one** v2 redeploy:

1. An activation deadline: when the escrow is fully funded but not activated by a fixed time after `fundingDeadline`, anyone can move it to `Refundable` (or `triggerFundingRefund` accepts that case), so contributors are never held by the creator.
2. `ProjectRegistry.createProject` (or the escrow constructor) rejects review/retry periods that differ from the Coordinator policy when the reviewer is the Coordinator.
3. Optionally, `contribute` requires enrollment when `enrollmentRegistry != 0`.

## 10. Deploying v2 needs transactions whose total gas exceeds 2^24

**Status:** no action needed on Sepolia; estimate separately on any other network. v2 was deployed on Sepolia on 2026-12-24: step 1 used 62,793,702 gas and step 2 used 11,873,355. Rewritten 2026-12-23 after reading the EIPs; the earlier text assumed the 2^24 cap covered total gas.

- **Measured** on commit `87f1122c` with `eth_estimateGas` on Sepolia (2026-12-23, block 12392059, PublicNode and Tenderly identical): `ProjectRegistry` 24,885,762; `ReviewCoordinator` 37,787,997; `CredentialNFT` 11,968,755; `createProject` (1 milestone) 15,115,824, or 19,650,572 as a gas limit at × 1.3. `eth_estimateGas` and `eth_call` with the intended limit succeeded on both RPCs for all four.
- **What the cap covers.** [EIP-7825](https://eips.ethereum.org/EIPS/eip-7825) caps a transaction at 2^24 = 16,777,216 gas. [EIP-8037](https://eips.ethereum.org/EIPS/eip-8037) splits gas into execution gas and state gas (new accounts, new storage slots, deployed code) and states that the EIP-7825 limit "only applies to execution-gas". Most of the v2 deploy cost is code storage at 1,530 gas per byte, which is state gas.
- **Where this applies.** Only on networks that have activated Glamsterdam ([EIP-7773](https://eips.ethereum.org/EIPS/eip-7773)). That page schedules Sepolia for 2026-10-06 and lists no mainnet date. It is a schedule, not proof of activation; the evidence for Sepolia is measured: code storage costs about 1,530 gas per byte, and 377 successful transactions used more than 2^24 gas in 301 blocks on 2026-12-22.
- **Gas limits.** Use estimate × 1.3 for every transaction, including `createProject`. Do not lower a limit to exactly 2^24: that only removes safety margin.
- **Networks without Glamsterdam** need their own estimate. Code storage is cheaper there, but where EIP-7825 is active the 2^24 cap covers all gas of a transaction, and initcode is limited to 49,152 bytes.
- **Preflight.** Simulate the exact transaction with its intended gas limit through at least two independent RPCs, using both `eth_estimateGas` and `eth_call` (`eth_call` alone ignores the cap, see `docs/evidence/v2-spec-20261218/v2b16-gas-limit-simulation.txt`). If one RPC refuses, check whether it is that provider's own simulation limit before treating it as a network rule.
- **Plan B** (splitting the contracts, `docs/V2_SPEC.vi.md` §5.8) is no longer needed and is kept there as history only.

## 11. Independent review 2026-12-23: findings F1–F8

An independent AI review of the v2 contracts (base `384aa7fa`) reported eight findings. It is not an audit. No way to take another user's funds was found. The Owner then approved five constants, implemented in commit `87f1122c` on `feat/v2-contracts-20261218`: `MAX_FUNDING_DURATION` 90 days, `MAX_PROJECT_DURATION` 730 days (last milestone), `MAX_REVIEW_PERIOD` 30 days, `MAX_RETRY_PERIOD` 30 days, `MILESTONE_BUFFER` 1 day. v2 was deployed on Sepolia on 2026-12-24 (§12); the v1 contracts are unchanged.

> **F3 and F4 still exist in the v1 contracts running on Sepolia.** Those contracts cannot be changed. Anyone can still create a v1 project with unbounded deadlines, and funds contributed to it can be stuck indefinitely.

| ID | Severity | v1 on Sepolia | v2 (`87f1122c`) |
|---|---|---|---|
| F1 | Low | Not reachable any more: the Coordinator already has code | Consequence reduced, gap still open |
| F2 | Low | Present (it is the M1 gap, §1) | Đã sửa ở v2, đã deploy lên Sepolia 24/12/2026; residual below |
| F3 | Medium | **Present** | Đã sửa ở v2, đã deploy lên Sepolia 24/12/2026 |
| F4 | Low | **Present** | Đã sửa ở v2, đã deploy lên Sepolia 24/12/2026 |
| F5 | Info | Same behaviour in `activateProject` | Specification corrected, code unchanged |
| F6 | Info | Present in a weaker form (no minimum gap after the funding deadline, G2-L1) | Đã sửa ở v2, đã deploy lên Sepolia 24/12/2026 |
| F7 | Low (tests only) | Not a contract defect | Tests added |
| F8 | Info | UI/indexer rule, not a contract defect | Implemented in the v2 frontend (`reviewerTrust` in `frontend/src/blockchain/releases.ts`) |

### F3 (Medium): deadlines had no upper limit

- **v1:** `fundingDeadline` and `submissionDeadline` only need to be in the future and increasing. With a very distant funding deadline, a partly funded project can be neither activated nor refunded. With a very distant milestone deadline, a creator who never submits cannot be timed out. The creator gains nothing, and the terms are visible before contributing, but a mistake (for example milliseconds instead of seconds) has the same effect.
- **v1 exposure today:** none of the six escrows in the §9 table is exposed. Three are in a final state (`Completed` or `Refundable`) and three are past their funding deadline with nothing contributed. This follows from the 2026-12-17 check and was not re-read. New v1 projects are not covered by that check.
- **v2:** the constructor reverts `FundingDurationTooLong` above 90 days and `ProjectDurationTooLong` when the last deadline is above 730 days.

### F4 (Low): review and retry periods had no upper limit for non-Coordinator reviewers

- **v1:** when the reviewer is not the Coordinator (for example a plain wallet), a period of 2^62 seconds locks funds once evidence is submitted. A period near the `uint64` maximum wraps around, so approvals always fail. With the Coordinator, only 48 h / 48 h can enrol; other terms are the G2-H1 case (§9).
- **v2:** the constructor reverts `ReviewPeriodTooLong` / `RetryPeriodTooLong` above 30 days, for every reviewer type. Plain-wallet reviewers stay allowed by Owner decision.

### F1 (Low): projects created before the Coordinator is deployed skip its checks

- The Coordinator's address can be computed before it is deployed. A project created with that address between the Registry deploy and the Coordinator deploy gets `enrollmentRegistry = 0` permanently. It shows the right `reviewer()` but is never checked for enrollment or matching periods.
- **v2 reduces the consequence, it does not close the gap.** The caps guarantee an exit for the money. The deploy procedure reads `projectCount()` right after the Coordinator deploy through both RPCs and stops if it is not 0 (`docs/V2_SPEC.vi.md` §5.1). The v2 UI labels such projects (§4.5 there) and blocks contributions to them: `reviewerWarning` and `reviewerTrust` in `frontend/src/blockchain/releases.ts`.

### F2 (Low): no spare time in the milestone spacing rule

- The old `+ 1` second left 0 seconds on the latest path, so one late block expired the next milestone.
- **v2:** the buffer is 1 day, which leaves 1 day minus 1 second. **Residual:** the lateness of all timeout and finalize calls adds up. Above that total the next milestone still expires, and anyone can move the project to `Refundable`. Both calls are permissionless, so the creator can make them without waiting for anyone.

### F7 (Low, tests): two Coordinator checks had no test

`ReviewCoordinator.registerProject` rejects projects that are no longer in `Funding`, and projects with unsupported periods. Removing either check left every test green. Two tests now catch this (`test_F7_RefundableProjectCannotEnroll`, `test_F7_CoordinatorRefusesTermsOfProjectCreatedBeforeIt`). Two more tests cover the other surviving mutations of that review (`test_N11_…`, `test_N14_…`). The contract code was already correct.

### Info findings

- **F5, no code change:** if a Coordinator returns malformed data to `isEnrolledEscrow`, the escrow reverts with empty data instead of `EnrollmentRequired()`. It still refuses and moves no funds, and the real Coordinator never returns such data, so the specification was corrected instead of the code (`docs/V2_SPEC.vi.md` §0.2, R-3).
- **F6, resolved by the buffer:** the first milestone could be left with 1 second after a last-second activation. The first deadline is now at least 1 day after `activationDeadline`.
- **F8, V2-B3 requirement:** a fake Coordinator can pass the constructor's link check, so `enrollmentRegistry != 0` does not prove that a project uses the real one. The UI and indexer must compare both `reviewer` and `enrollmentRegistry` with the manifest.

### When funds can leave a v2 escrow

For an escrow created at `T0` and looked at in any state at time `t`: if from then on someone sends each permissionless call in the first second it is allowed, the escrow reaches `Refundable` or `Completed` no later than

```
max(t, T0 + 730 days) + 2 * 30 days + 30 days + 2 seconds
```

With 48 h / 48 h and no late calls this is `T0 + 736 days + 2 seconds`. Nothing runs by itself: someone must send the calls, and each contributor still claims their own refund. Evidence and limits: [V2B17_DURATION_CAPS](./evidence/v2-contracts-20261218/V2B17_DURATION_CAPS.vi.md).

## 12. v2 on Sepolia: demo run and wrapped wallet calls (2026-12-24)

**Status:** the v2 contracts are deployed and match the pinned bytecode (addresses: `contracts/deployments/11155111/v2.json`). The demo project went through all 20 steps and is Completed. Steps 9–20 were signed in MetaMask on the local Full DApp and then read back independently from two RPC providers at finalized block 12401701: 202 checks passed, 0 failed ([result](./evidence/v2-deploy-20261223/DOI_CHIEU_BUOC_9_20.vi.md), Vietnamese).

- **What happened at step 8.** MetaMask sent `contribute(10 mUSDC)` inside `DelegationManager.redeemDelegations` ("Redeem Delegations"), with an EIP-7702 authorization for the wallet. The escrow recorded the right amount and contributor. The signing tool compares the outer `to` and `data` with the approved ones, so it stopped for good. Details: [incident record](./evidence/v2-deploy-20261223/SU_CO_BUOC_8.vi.md) (Vietnamese).
- **It happened again, and the website handled it.** Steps 12, 15 and 16 were also wrapped. Each held exactly one inner call, the approved one.
- **Web defect found and fixed.** The website treated a successful receipt as a successful action. In a wrapped transaction the inner call can fail while the outer one succeeds. The website now requires the event of the TrustLaunch contract and otherwise reports that nothing was done.
- **What the run does not prove.** One person held the creator, contributor and reviewer wallets. It covers the successful path with one milestone. Rejection, resubmission, timeouts and refunds on v2 were exercised on a local fork and in tests, not on Sepolia.
- **Signing tool retired.** `v2Deploy.ts` and `v2Queue.ts` do not understand wrapped calls, and the reconcile path could send a transaction twice (R4-1). They were not repaired; live mode refuses a deployment that is already complete.

## 13. Phase 4 appeal contracts: source not in the repository

The Solidity source of the deployed appeal contracts (`ChallengeCoordinator`, `ChallengeEscrow`, `ChallengeFactory`) was never committed to this repository and is not verified on Sourcify (checked 2026-12-24). The repository holds only their ABI (`frontend/src/features/phase4/abi.ts`), test fixtures and an offline simulation, so a reader cannot rebuild or review those contracts from here.

The interface text and the simulation describe the intended rules. They are not evidence of what the deployed bytecode does. Phase 4 stays PARTIAL.

## 14. Beginner mode and the public simulation

- **Simulation, not chain.** The start page of the public website runs in the browser. Progress is kept in that browser only, so a reload continues it and another device starts from zero. Its rules are compared with the compiled v2 contracts by a differential test on a local chain, over the action sequences in that test and not over every possible sequence.
- **IPFS stays manual.** The website holds no pinning key. The user puts the file on IPFS with a service of their own choice; the website computes the CID, downloads the file from public gateways and refuses to continue unless the bytes match. A slow or blocked gateway therefore blocks the step.
- **Public RPCs.** The Full DApp reads through public endpoints. When they are slow, the send button waits and says so.
- **Not tested with real first-time users.** The screens were tried by an automated tester that saw only the screen, and by automated accessibility checks. No person using a screen reader has tried them.

## 15. Dependencies and security headers (2026-12-24)

**Dependencies.** `bun audit` reported 24 findings before v2.0.0 (1 critical, 10 high, 12 moderate, 1 low). Upgrades inside the same major versions leave two, both high and both in `happy-dom` 20.14.6:

| Advisory | Path | Reaches website visitors? | Why it is still there |
|---|---|---|---|
| [GHSA-834v-8h66-3h79](https://github.com/advisories/GHSA-834v-8h66-3h79) | direct dev dependency, and `vitest` → `happy-dom` | No. It simulates a browser for the unit tests and is not in the built site | Fixed only in the next major version (21) |
| [GHSA-c8p4-j97h-3vg8](https://github.com/advisories/GHSA-c8p4-j97h-3vg8) | same | No | Affects every 20.x version up to 20.14.6 |

The unit tests load only files of this repository, so the risk is limited to a developer who runs tests on untrusted code.

**Security headers.** `frontend/public/_headers` sets a Content-Security-Policy, `X-Content-Type-Options`, `Referrer-Policy` and `Permissions-Policy` for every page of the public website.

- `connect-src` names three RPC providers and three IPFS gateways. Changing a provider in the code without changing this file blocks it; `check:publication` compares the two.
- Project metadata or evidence on any other host, for example an HTTPS link chosen by a project creator, cannot be loaded by the public website. The project page then says the metadata could not be verified ("Không xác minh được metadata") and still shows the on-chain terms. All projects in the site's historical snapshot use `ipfs://`.
- The headers protect the published website. The Full DApp runs on the user's own machine through Vite and does not send them.
