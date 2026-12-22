# Known limitations

> **Tóm tắt (Tiếng Việt)**
>
> 1. **Khoảng cách deadline giữa các milestone (M1):** contract chỉ yêu cầu deadline tăng dần. Nếu deadline của milestone N+1 rơi vào cửa sổ review + retry + review của milestone N, khi milestone N được finalize thì milestone N+1 đã quá hạn; bất kỳ ai cũng có thể gọi `processMilestoneTimeout` ngay và dự án chuyển sang Refundable. UI tạo dự án nay chặn khoảng cách quá ngắn (xem dưới), nhưng giao dịch gọi thẳng contract vẫn tạo được dự án như vậy. Khoảng cách an toàn: `D[N+1] >= D[N] + 2*reviewPeriod + retryPeriod + 1` (+1 vì reviewer timeout chỉ kích hoạt từ `reviewDeadline + 1`). **Đã sửa ở v2, chờ deploy:** constructor v2 trên nhánh `feat/v2-contracts-20261218` (commit `95e378ac`) từ chối khoảng cách quá ngắn bằng `DeadlineSpacingTooShort`; bản sửa đầu tiên nằm ở `v2/m1-deadline-regression` (`10b68a2c`). Chưa deploy, nên các contract Sepolia đã deploy vẫn còn lỗ hổng này. Guard phía UI đã được merge ngày 09/11/2026 (`df37edd4`, nay đã nằm trên `main`).
> 2. **Mô hình tin cậy reviewer:** creator tự chọn reviewer; reviewer chỉ bị slash khi không hành động (10/100 mUSDC), không bị phạt khi duyệt sai; reviewer timeout được tính là một lần reject (`ReviewerTimedOutTwice`, có chủ đích).
> 3. **Ví demo:** ví mô phỏng mặc định ở trạng thái "đã kết nối" với một địa chỉ cố định; chỉ là dữ liệu demo.
> 4. **PROD-REPUTATION-001:** MetaMask cảnh báo domain hosted; không dùng cho tiền thật.
> 5. **Cửa sổ bỏ phiếu governance P5-10B:** voting period 20 block (~4 phút) quá ngắn cho việc ký thủ công bằng hai ví + đối soát dưới độ trễ Sepolia thật; bước 13 (vote Against) lỡ cửa sổ và được bỏ qua theo phê duyệt của Owner (`skippedSteps`, commit `387b5ff0`). Demo governance sau này nên dùng voting period dài hơn (100+ block) hoặc ký được chuẩn bị/script sẵn.
> 6. **Tái tạo bytecode Phase 3 từ `main`:** từ PR #8, `contracts/remappings.txt` (remapping `@openzeppelin`, cần cho Phase 5/6) làm đổi metadata hash của mọi contract. Build mặc định vẫn khớp chính xác CredentialNFT nhưng ProjectRegistry/ReviewCoordinator Phase 3 chỉ khớp phần code thực thi, khác ở metadata CBOR. Source không đổi; build không remapping (lệnh ở mục 6) tái tạo chính xác bytecode Phase 3 đang chạy.
> 7. **G2-H1 (HIGH, review 17/12/2026):** escrow Phase 3 nhận góp vốn trước khi đăng ký với Coordinator. Đã góp đủ mà chưa đăng ký thì không kích hoạt được và cũng không hoàn tiền được. Nếu thời hạn review/retry khác 48 giờ, dự án không bao giờ đăng ký được, nên tiền **bị khoá vĩnh viễn**. UI đã chặn Contribute và chặn tạo dự án sai điều khoản, nhưng gọi thẳng contract vẫn mắc kẹt. **Đã sửa ở v2, chờ deploy** (nhánh `feat/v2-contracts-20261218`, commit `eb8325d4`, cùng đợt với M1): cửa sổ kích hoạt cố định 7 ngày, constructor từ chối điều khoản Coordinator không nhận, `contribute` đòi đã đăng ký. Contract đang chạy trên Sepolia vẫn còn lỗi. Xem §9.
> 8. **Deploy v2 cần tx trên 2^24 gas:** deploy `ProjectRegistry` (~24,3M gas) và `ReviewCoordinator` (~37,8M gas) vượt 2^24 = 16.777.216; gas limit của `createProject` (ước lượng × 1,3 ≈ 19,3M) cũng vượt. Ngày 22/12/2026 Sepolia chưa áp trần này (block gas limit 200M; 377 tx thành công trên 2^24 trong 301 block). Nếu Sepolia áp trần, phải dùng phương án B (`docs/V2_SPEC.vi.md` §5.8). Xem §10.

This document records limitations that are known, accepted for the current deployed contracts, and intentionally **not** changed while the Phase 5 Sepolia acceptance package is frozen. Line references are against commit `8a7055cc`.

## 1. Milestone deadline spacing (M1)

**Status:** fixed on branch `v2/m1-deadline-regression` (commit `10b68a2c`; it replaced the subject-only predecessor `f945d467`, same tree), **NOT deployed**. All deployed Sepolia `MilestoneEscrow` contracts still have this gap, and the Phase 5 Sepolia run stays on contract base `39781ebc`.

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

The contract-side fix exists on `v2/m1-deadline-regression` but is **NOT deployed**. Deploying it would require a new deployment with changed bytecode. By Owner decision there is no redeploy, so this documented limitation still stands for already-deployed contracts. A transaction built outside this UI can still create a project with too-tight deadlines.

### Mitigation in the current version

For the deployed contracts, creators must choose deadlines satisfying:

```
D[N+1] >= D[N] + 2*reviewPeriod + retryPeriod + 1
```

plus real working time for milestone N+1. At equality, milestone N+1 is still submittable in the finalization second (line 264) and cannot yet be timed out (line 308), but the creator has no working time left.

### v2 fix (fixed in v2, awaiting deploy)

**Status: đã sửa ở v2, chờ deploy.** The fix ships on branch `feat/v2-contracts-20261218` (commit `95e378ac`, v2 source, not deployed), together with the G2-H1 fix (§9). The v2 constructor also requires the first deadline to be strictly after `activationDeadline` (`fundingDeadline + 7 days`). On that branch the regression tests are `contracts/test/RegressionH1M1.t.sol` (`test_Regression_M1_TightDeadlinesRejectedAtConstruction`, `test_Boundary_M1_ExactMinimumAcceptedAndOneBelowRejected`), which assert the **fixed** behaviour. A halmos proof covers the constructor rule for symbolic deadlines and periods (`contracts/test/halmos/MilestoneEscrowWindows.halmos.t.sol`).

First version, branch `v2/m1-deadline-regression`, commit `10b68a2c`: the `MilestoneEscrow` constructor rejects a too-short gap with `DeadlineSpacingTooShort(index, required, actual)` using exactly the rule above. Tests: `contracts/test/MilestoneEscrowDeadlineSpacing.t.sol` (exact minimum, one second below, worst-case timeout path, happy path). This changes bytecode, so contract sources on `main` are unchanged. The UI guard is on `main` (see above). On `main` (frozen v1 contracts), `contracts/test/KnownIssues.t.sol` (`test_KnownIssue_M1_TightDeadlinesForceRefundWithoutCreatorFault`) still pins the current, unfixed behaviour; on `feat/v2-contracts-20261218` that file is renamed to `contracts/test/RegressionH1M1.t.sol` and inverted. The v2 redeploy that ships this fix also ships the G2-H1 fix (§9).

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

## 6. Reproducing Phase 3 bytecode from `main`

**Status:** recorded 2026-11-10 when PR #8 was merged to `main` (merge commit `df53b298`). No source change and no on-chain impact.

- PR #8 adds the vendored OpenZeppelin tree and `contracts/remappings.txt` (`@openzeppelin/contracts/=lib/openzeppelin-contracts/contracts/`), which Phase 5 and Phase 6 need. solc records remappings in each contract's metadata, so the metadata hash changes for **every** contract, including ones that do not import OpenZeppelin.
- With the default build on `main`, CredentialNFT reproduces its Sepolia deploy input exactly (initcode keccak `0x37dade22…3e73`). The Phase 3 contracts ProjectRegistry (`0x2cfd0c58…3547`) and ReviewCoordinator (`0x7526bdd1…3555`) match the live runtime code **only in the executable part**. The two CBOR metadata hashes differ.
- `contracts/src/MilestoneEscrow.sol`, `ProjectRegistry.sol`, `ReviewCoordinator.sol`, `ReviewerStaking.sol` and `foundry.toml` are unchanged by PR #8. Building them without remappings reproduces the live Phase 3 runtime byte for byte, immutables aside (checked 2026-11-10 against two public Sepolia RPCs):

```bash
# from a scratch copy of contracts/ (do not edit the working tree)
rm remappings.txt
FOUNDRY_AUTO_DETECT_REMAPPINGS=false forge build src/ProjectRegistry.sol src/ReviewCoordinator.sol src/ReviewerStaking.sol
```

The legacy `bun run check:sepolia-bytecode` (Phase 1 manifest, `gitCommit 0bac4537`) has already been stale on `main` since the Phase 3 contract change `a5e7f7c0`. That is unrelated to this item.

## 7. Final publication release (2026-11-13)

- **No independent security audit** of any contract. Sepolia test tokens only; no mainnet or production-readiness claim; production token economics and treasury policy are out of scope.
- **M1 deadline spacing is not fixed on-chain.** Fixed in v2, awaiting deploy (`feat/v2-contracts-20261218`; first version on `v2/m1-deadline-regression`), not merged or deployed (changing `MilestoneEscrow.sol` would change `ProjectRegistry`/`CredentialNFT` bytecode). The deployed contracts still accept too-close deadlines; only the UI guard blocks them.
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

**Severity:** HIGH. **Found:** independent review 2026-12-17. **Status:** present in every deployed Phase 3 `MilestoneEscrow` (Registry `0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547`). Contracts are **not** changed on `main`; the UI blocks the paths it controls. **Đã sửa ở v2, chờ deploy:** fixed on branch `feat/v2-contracts-20261218` (see "v2 fix" below); not deployed. Line references are against `bc2735af`.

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

On `main`: `contracts/test/KnownIssues.t.sol` (ported from the review PoC `ReviewPoC_Stuck.t.sol`):

- `test_KnownIssue_H1_FundedUnenrolledLocksFunds` (case A, 365 days later: activate, refund and claim all fail).
- `test_KnownIssue_H1_UnsupportedTermsLockFundsForever` (case B).
- `test_KnownIssue_H1_CaseA_OnlyCreatorEnrollmentReleasesFunds` (the boundary of case A).

On `main` these are **known-issue tests**: they assert the current, buggy behaviour of the frozen contracts. On `feat/v2-contracts-20261218` the file is `contracts/test/RegressionH1M1.t.sol` and asserts the fixed behaviour (for example `test_Regression_H1_ContributeBeforeEnrollmentReverts`, `test_Regression_H1_UnsupportedTermsRejectedAtCreation`, `test_Regression_H1_FundedNotActivatedRefundableAfterActivationDeadline`).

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

### v2 fix (fixed in v2, awaiting deploy)

**Status: đã sửa ở v2, chờ deploy.** All three points below are implemented on `feat/v2-contracts-20261218` (commit `eb8325d4`): the activation window is fixed at 7 days (`activationDeadline = fundingDeadline + 7 days`; activation only at `t <= activationDeadline`, funded refund (`ActivationDeadlineMissed`) only at `t > activationDeadline`), the constructor reverts `UnsupportedCoordinatorTerms`, and `contribute`/`activateProject` require enrollment (fail-closed). Tests on that branch: `RegressionH1M1.t.sol`, fuzz/invariant suites, the integration invariant suite on the real Registry/Coordinator/Staking (`contracts/test/invariant/Integration.invariant.t.sol`) and halmos proofs that activation and the funded refund are never both possible (`contracts/test/halmos/MilestoneEscrowWindows.halmos.t.sol`). Not deployed: the Sepolia contracts above still have the issue. The original direction, for reference:

Ship together with the M1 fix (§1) in **one** v2 redeploy:

1. An activation deadline: when the escrow is fully funded but not activated by a fixed time after `fundingDeadline`, anyone can move it to `Refundable` (or `triggerFundingRefund` accepts that case), so contributors are never held by the creator.
2. `ProjectRegistry.createProject` (or the escrow constructor) rejects review/retry periods that differ from the Coordinator policy when the reviewer is the Coordinator.
3. Optionally, `contribute` requires enrollment when `enrollmentRegistry != 0`.

## 10. Deploying v2 needs transactions above 2^24 gas

**Status:** OPEN (affects the future v2 deploy only; nothing is deployed). Measured on V2-B1 bytecode, see `docs/V2_SPEC.vi.md` §5.8.1.

- `eth_estimateGas` on Sepolia: deploy `ProjectRegistry` 24,251,460 gas, deploy `ReviewCoordinator` 37,787,997 gas. Both exceed 2^24 = 16,777,216 in gas used, not only in gas limit. `createProject` (1 milestone) uses 14,967,138 gas, below 2^24, but its gas limit at estimate × 1.3 (19,457,280) is above it.
- A per-transaction cap of 2^24 (as proposed for Ethereum mainnet) would make the v2 deploy impossible as built. Read-only check on 2026-12-22 (block 12390834, PublicNode and Tenderly): block gas limit 200,000,000; 377 (PublicNode) and 378 (Tenderly) successful transactions above 2^24 gas used in the last 301 blocks, largest 53,837,703. Sepolia does **not** enforce the cap today.
- **Owner decision (2026-12-22, preflight check changed 2026-12-23):** no plan B work now. The V2-C preflight must simulate the exact deploy transaction with its intended gas limit through both RPCs and stop if any simulation fails; the number of recent transactions above 2^24 is secondary information only. Use `eth_estimateGas` as well as `eth_call`, because `eth_call` ignores the cap even on mainnet, where it applies (`docs/evidence/v2-spec-20261218/v2b16-gas-limit-simulation.txt`). On 2026-12-23 both deploys passed this check on both RPCs. Gas limit = estimate × 1.3; `min(estimate × 1.3, 2^24)` only if a cap applies.
- **Plan B** if the cap arrives: split `ReviewerStaking` out of the `ReviewCoordinator` constructor and bring every contract to at most about 10,000 bytes of runtime, specified (not implemented) in `docs/V2_SPEC.vi.md` §5.8. No upgradeable proxy.
