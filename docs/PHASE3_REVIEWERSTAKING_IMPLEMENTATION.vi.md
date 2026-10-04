# Phase 3 Step 1 — ReviewerStaking implementation evidence

Ngày 2026-10-05 (Asia/Saigon). ReviewerStaking IMPLEMENTED / TESTED; ReviewCoordinator NOT STARTED; Phase 3 IN PROGRESS, không Phase 3 PASS. Không deployment, network transaction, commit/push, frontend hoặc Phase 2 source changes.

## Model và authority

`contracts/src/ReviewerStaking.sol`: immutable token/coordinator, constants M=B=100e6 raw units, P=10e6, W=48 hours, C=4. Principal T, locked L, one pending Q/readyAt và activeCount per wallet; available derived A=T−L−Q. Capacity = T<M ? 0 : min(4−count, A/B). Global totalPrincipal/totalSlashCredit cập nhật O(1); slashCredit tách principal. No admin, setters, proxy, arbitrary call, rescue/sweep.

Only immutable coordinator calls `lock(reviewId,assignedReviewer,beneficiary)` / `settleLock(reviewId,timedOut)`. Constructor accepts a coordinator still under construction, not an initializer; future Coordinator must create the child itself. Step 1 uses only a coordinator address fixture, not Coordinator implementation.

Canonical reviewId = keccak256(abi.encode(chainId,coordinator,Registry,projectId,escrow,milestoneId,attempt)). Full ABI encoding/domain separation isolates deployments/projects/attempts (assuming keccak collision resistance); permanent terminal record prevents reuse. Staking treats IDs as opaque and trusts future coordinator for tuple validity, consent, project exclusions, verified creator and objective timeout. It never reads Registry/escrow or adjudicates inactivity itself.

Lock = fixed100e6, immutable reviewer/beneficiary. Decision settles once, releases100e6. Timeout settles once, T−10e6/L−100e6, available+90e6, creator slash credit+10e6; emits slash and remaining release. No partial/open slash operation or caller-chosen amount. Other locks and Q unchanged. Credit pull only to own msg.sender, consumed before transfer and restored on failure.

One pending withdrawal, no aggregation/replacement; cancel clears Q/time, new request waits a fresh48h. Top-up leaves readyAt unchanged. Requests use only available; withdraw at now>=readyAt sends exactly Q after state effects. Timestamp addition checked explicitly without uint64 truncation.

Existing SafeTransferLib and ReentrancyGuard unchanged, per user resolution. All mutations guarded because deposit calls an external token before principal credit, and payouts call external tokens after effects; guards also block observing partial mutable state through another mutation. Inbound verifies exact custody receipt, outbound exact custody debit and recipient credit. Honest no-return tokens are accepted by safe-call wrapper; false/malformed return or reverting balance queries fail atomically. Fee/rebase/nonexact behavior rejected if reflected in balance deltas. MockUSDC is the supported asset; decimals=6 is a sanity check, not proof of trustworthy source. Donations remain surplus with no sweep.

## Test mapping

| Matrix | Actual test evidence |
|---|---|
| U-S01 | testStakeExactAndTopUp, testMaximumAmountAndAtomicOverflow, indexed deposit event |
| U-S02 | testWithdrawalReservationClock |
| U-S03 | testWithdrawalBoundary, testFuzzWithdrawal (after equality) |
| U-S04 | testWithdrawAvailableWithLocks |
| U-S05 | testCapacityNoCollateralReuse, testFuzzLockReleaseAndSlash |
| U-S06 | testStakingAuthorityAndUniqueLock, duplicate terminal reuse tests, static ABI review |
| U-S07 | testDecisionReleaseAtomic, fuzz release and handler replay |
| U-S08 | testFixedPartialSlashAndRelease, testIndexedSettlementEvents, handler/fuzz timeout |
| U-S09 | testEligibilityAfterSlash, testFixedPartialSlashAndRelease (other lock remains actionable) |
| U-S10 | testSlashCreditPull, testPayoutFailureRollback, testReentrantTransferPaths |
| U-S11 | testSafeCallAndExactDeltas, testPayoutFailureRollback, StakingFaultToken fixtures |
| U-S12 | testReentrantTransferPaths, testDonationsAreSurplus |
| F01/F02 staking | deposit, lock/count/settle/slash/withdraw bounded fuzz + independent stateful handler; maximum amount atomic failure unit |
| F04 staking | withdrawal equality±1 and timestamp overflow unit tests; other coordinator boundaries unimplemented |
| F06 staking | testFuzzCanonicalAttemptIdentity; coordinator nonce/snapshot replay unimplemented |
| I01 / INV-S1..S6 | invariantStakeConservation, independent free/bond/pending model, deposits/withdrawals/slashes/paid ghost ledger, individual lock scan, repeat settlement probes |

Stateful handler uses three funded wallets, distinct locks, random request/cancel/deposit/time/withdraw/settle/claim. Valid actions are bootstrapped and successful deposit/settlement/withdraw/cancel counters checked, so no all-revert pass. Lock records independently track state/outcome; every settle probes replay rejection. Mathematical sums are test-only; production mutations have no loops. No claim of Registry/creator integration evidence until Coordinator exists. All coordinator, baseline integration and Sepolia matrix rows remain PLANNED / NOT RUN.

## Validation

Foundry config unchanged: Solidity0.8.30, fuzz512, invariant256/depth64. Reproducible seed `0x03`.

- `forge build --root contracts`: PASS.
- Staking unit/security: 17 unit tests PASS.
- Staking fuzz: 4 tests ×512 cases PASS.
- Staking invariant: 1 test, 256 runs ×64 calls =16,384 calls, zero reverts, PASS.
- `forge test --root contracts --fuzz-seed 0x03`: 60 tests across8 suites, zero failures/skips; includes38 existing baseline tests and22 new staking tests.
- `forge fmt --check` on all five new Solidity files: PASS.
- Repository-wide `forge fmt --root contracts --check`: FAIL solely on pre-existing formatting of `contracts/test/MilestoneEscrow.t.sol`. Baseline file preserved byte-for-byte; no scope expansion to repair it. This CI formatting limitation remains unresolved.
- Contract CI has only fmt/build/test; no additional contract commands required.

No design deviations after SafeTransferLib resolution. Remaining limitations: coordinator authority/child binding/verified beneficiary not integrated, mock economics/Sybil weakness, unsupported dishonest tokens can fake balances, immutable coordinator bugs may strand collateral. This is local staking evidence, not security audit or production readiness. Sandbox signature-cache write warnings do not affect tests.

## Files / git

Created: ReviewerStaking.sol, ReviewerStaking.t.sol, ReviewerStaking.security.t.sol, invariant/ReviewerStaking.invariant.t.sol, mocks/StakingFaultToken.sol, this report. Updated only implementation-status/evidence sections of design/ADR/matrix. Existing Phase 2 contracts/libraries/tests and frontend unchanged. No commits/push/tag changes.

At task start design/ADR/matrix were already untracked, as were frontend/poc and frontend/public/assets/trustlaunch-brand-source.png.png. They remain untracked; all new implementation files also untracked. Thus tracked `git diff` is empty; untracked files require explicit staging for later review/commit.

## Checkpoint CI follow-up

Checkpoint commit `395c713` pushed to main. Local full suite again60 PASS; staged diff/secrets checks clean. CI run37253706308 frontend PASS, contracts stopped at fmt on new StakingFaultToken inline assembly braces (formatter-version difference). Explicit braces added without behavior changes; Phase2 file unchanged. Local repository fmt warning remains specific to its formatter, not evidence of CI failure on that baseline file. Follow-up CI result is reported in checkpoint closure.
