# Phase 3 v1 — frozen acceptance / test matrix

> **Current assessment — 02/11/2026:** original Phase3 **PARTIAL**; original G1/G7 **BLOCKED**; G2–G6 **PASS** in their accepted scopes. Exact Owner-approved OptionB revised scope: **PASS WITH DOCUMENTED DEVIATION**, not original fullPASS. [Current closure and commands](PHASE3_CLOSURE_2026-11-02.vi.md), [machine-readable status](PHASE3_ACCEPTANCE_STATUS.json), [pinned evidence index](PHASE3_EVIDENCE_INDEX.json). Requirement rows below retain their frozen behavior and historical implementation statuses.


Ngày 2026-10-05. Baseline Phase2 CLOSED/PASS, Project C PASS, commit `bbecdf2819d6aec0b6c4b5ee9311a34e0b08ee40`, tag `phase2-complete-2026-10-05`. [Normative design](./PHASE3_REVIEWER_SYSTEM_DESIGN.vi.md), [accepted ADR](./adr/ADR_PHASE3_REVIEWER_STAKING_COORDINATOR.vi.md).

**ReviewerStaking U-S01..U-S12 và I01: IMPLEMENTED / TEST PASS (2026-10-05). ReviewCoordinator IMPLEMENTED / LOCAL TESTS PASS; actual tests và coverage limits được map trong [Step 2 report](./PHASE3_REVIEWCOORDINATOR_IMPLEMENTATION.vi.md). SEP acceptance vẫn PLANNED / NOT RUN.** Matrix gốc là frozen requirements; evidence implementation Step 1 nằm trong [report](./PHASE3_REVIEWERSTAKING_IMPLEMENTATION.vi.md). Không frontend/deploy/transactions. Fixture MockUSDC6 decimals, M=B100e6, R=P10e6, W48h, C4, review/retry48h, X/V24h; không cooldown. Creator propose -> named wallet accepts, không first-come.

Mỗi row có requirement ID, expected behavior, test class, planned name/category, evidence cần thu và invariant coverage. Evidence column gốc mô tả required evidence; tên conceptual được map tới actual tests trong report Step 1. Malicious/fault fixtures là local test-only, không deployed TrustLaunch addresses. Mọi rows kế thừa và cũng ghi rõ status.

## Unit — ReviewerStaking

| Requirement ID | Trigger | Expected behavior | Test class | Planned test name/category | Acceptance evidence needed | Invariants | Status |
|---|---|---|---|---|---|---|---|
| U-S01 | Stake100/topup50, amounts0/near max | T=A=150; zero rejects, checked overflow atomic; custody exact | Unit | `testStakeExactAndTopUp` | Before/after balances + event args | INV-S1 INV-S3 INV-T1 | IMPLEMENTED / TEST PASS — Step 1 report |
| U-S02 | Pending50, topup, cancel/re-request | Q reserved; topup no readyAt change; cancel clears; new request full48h | Unit | `testWithdrawalReservationClock` | T/A/L/Q/readyAt assertions | INV-S1 INV-S6 | IMPLEMENTED / TEST PASS — Step 1 report |
| U-S03 | Withdraw readyAt−1/readyAt/readyAt+1 | Early reject; equality success; T,Q decrease exact once | Unit | `testWithdrawalBoundary` | warp assertions, recipient delta | INV-S6 INV-T1 | IMPLEMENTED / TEST PASS — Step 1 report |
| U-S04 | T150 lock100, request51/request50 | 51 reject,50 permitted; Q unavailable for another bond | Unit | `testWithdrawAvailableWithLocks` | Independent reference balances | INV-S1 INV-S6 | IMPLEMENTED / TEST PASS — Step 1 report |
| U-S05 | T100 accepts two locks; T500 accepts five | Second/fifth reject respectively; unique bonds; activeCount<=4 | Unit | `testCapacityNoCollateralReuse` | L=sum independent locks/count | INV-S2 INV-C1 | IMPLEMENTED / TEST PASS — Step 1 report |
| U-S06 | Non-coordinator lock/settle, duplicate/unknown ID | Unauthorized/duplicate reject; no arbitrary amount/slash API | Unit | `testStakingAuthorityAndUniqueLock` | ABI + state/event no changes | INV-S4 INV-S5 INV-I2 | IMPLEMENTED / TEST PASS — Step 1 report |
| U-S07 | Decision lock settlement and repeat/conflict | Release100 once, no slash, count decremented; replay revert | Unit | `testDecisionReleaseAtomic` | Lock outcome + T/A/L/count | INV-S2 INV-S4 INV-V2 | IMPLEMENTED / TEST PASS — Step 1 report |
| U-S08 | Timeout lock settlement and repeat/conflict | T−10,L−100,A+90,creator credit10 once; other Q/locks unaffected | Unit | `testFixedPartialSlashAndRelease` | Reference ledger, beneficiary/event | INV-S1 INV-S4 INV-S5 | IMPLEMENTED / TEST PASS — Step 1 report |
| U-S09 | T100 timeout then eligibility/topup10 | T90 ineligible; topup10 restores; existing foreign lock still actionable | Unit | `testEligibilityAfterSlash` | Threshold assertions + multi-lock scenario | INV-C1 INV-S5 | IMPLEMENTED / TEST PASS — Step 1 report |
| U-S10 | Creator slash credit claim success/failure/reentry | Only own credit; cleared before payout; failures rollback; no duplicate | Unit | `testSlashCreditPull` | Credit/recipient balance/guard assertions | INV-S3 INV-T1 | IMPLEMENTED / TEST PASS — Step 1 report |
| U-S11 | False/no/malformed return, fee/rebase token | False/malformed/query failure rejects; honest no-return exact allowed by wrapper; non-exact rejects | Unit | `testSafeCallAndExactDeltas` | Token fixtures; before/after atomic assertions | INV-T1 | IMPLEMENTED / TEST PASS — Step 1 report |
| U-S12 | Callbacks on stake/withdraw/claim; donations | Mutating callback blocked; donations no principal/capacity; surplus no sweep | Unit | `testReentrancyAndSurplus` | Guard error + independent balance liabilities | INV-S3 INV-T1 | IMPLEMENTED / TEST PASS — Step 1 report |

## Unit — ReviewCoordinator

| Requirement ID | Trigger | Expected behavior | Test class | Planned test name/category | Acceptance evidence needed | Invariants | Status |
|---|---|---|---|---|---|---|---|
| U-C01 | Constructor Registry/child token bindings | Immutable child token/authority; wrong Registry/zero/code/decimals reject | Unit | `testConstructorChildBinding` | Child bytecode/getters/ABI no setters | INV-I1 INV-I2 | PLANNED / NOT RUN |
| U-C02 | Register project2 milestones full40 | Funding-only creator exact transfer40; identity immutable, available40 | Unit | `testRegisterAtomicBudget` | Registry forward/reverse reads + custody | INV-C3 INV-R1 INV-I1 | PLANNED / NOT RUN |
| U-C03 | Register unknown/fake escrow/wrong creator/token/reviewer | Reject wrong trusted association before ledger mutation; A/B/C-style EOA reject | Unit | `testRegistrationTrustAnchor` | Fake ABI/foreign Registry fixtures + errors | INV-I1 INV-I3 | PLANNED / NOT RUN |
| U-C04 | Register failed transfer/39 balance/duplicate/late | No partial deposit/registration; Funding-only; no pre-registration budget | Unit | `testRegistrationFailureAtomic` | No events/liabilities + unchanged escrow | INV-R1 INV-I2 | PLANNED / NOT RUN |
| U-C05 | Review/retry periods not48h; extreme timestamps | Enrollment reject unsupported terms; epoch overflow fail closed | Unit | `testProjectTermsAndTimestampSafety` | Period boundary/checked math assertions | INV-V4 INV-I3 | PLANNED / NOT RUN |
| U-C06 | Creator propose valid named wallet | Reserve10 once; no principal lock/count; snapshot/nonce/acceptBy exact | Unit | `testProposeReserveWithoutLock` | Snapshot fields + U/Z + staking unchanged | INV-C2 INV-C3 INV-R2 | PLANNED / NOT RUN |
| U-C07 | Wrong proposer/prohibited reviewer, live slot occupied | Reject; creator/coordinator/staking/project escrow excluded; no public claim | Unit | `testProposalPermissions` | Caller matrix + no effects | INV-C1 INV-C2 | PLANNED / NOT RUN |
| U-C08 | Named accept valid; wrong wallet; old nonce | Only named current wallet accepts; live checks; lock100 and reservation unchanged | Unit | `testAcceptConsentAndStaleNonce` | Cross-contract all-or-nothing state/events | INV-C1 INV-C2 INV-C3 | PLANNED / NOT RUN |
| U-C09 | acceptBy−1/equality/+1; D−24h equality | Acceptance <=acceptBy; expiry >acceptBy; remaining24h allowed; bounded zero-length case explicit | Unit | `testAcceptanceBoundary` | Time warps + projected acceptBy | INV-V4 | PLANNED / NOT RUN |
| U-C10 | Cancel/expire/stale proposal and re-propose | U restored10; no slash; nonce increases; no review attempt increment | Unit | `testProposalCloseAndReproposal` | Close reason/events + old ID rejected | INV-R2 INV-V3 INV-V4 | PLANNED / NOT RUN |
| U-C11 | Cancel-first/accept-first ordering | Cancel-first accept revert; accept-first cancel revert; no involuntary slash | Unit | `testCancelAcceptRace` | Both orderings from independent fixtures | INV-C2 INV-V2 | PLANNED / NOT RUN |
| U-C12 | Withdrawal request-first vs accept-first | First reserves Q -> accept insufficient; reverse locks -> request bounded A | Unit | `testWithdrawalAcceptanceRace` | Q/L/count consistent each ordering | INV-S1 INV-S6 INV-C1 | PLANNED / NOT RUN |
| U-C13 | Approve/reject1/reject2 by assigned wallet | Exact narrow escrow state; credit10 each; release100 atomic; reject2 Refundable | Unit | `testDecisionForwardingOutcomes` | Escrow state/count + K + L + events | INV-R2 INV-R3 INV-V1 INV-I3 | PLANNED / NOT RUN |
| U-C14 | Wrong caller/rationale0/stale snapshot/unknown review | Reject; no forwarding/reward/unlock; original accepted authority survives insufficient T | Unit | `testDecisionAuthorityAndSnapshot` | Errors + three-contract state unchanged | INV-C1 INV-V1 INV-V3 | PLANNED / NOT RUN |
| U-C15 | Decision D−1/D/D+1 and timeout D/D+1 | Decision <=D, timeout >D; invalid ordering cannot produce two outcomes | Unit | `testReviewTimeoutBoundaryRace` | Both ordering sequences at each boundary | INV-V1 INV-V2 | PLANNED / NOT RUN |
| U-C16 | Escrow forwarding revert/impossible post-state | Full gateway/staking/escrow state/event rollback; no shadow reward | Unit | `testForwardingRollback` | Fault fixture + reference snapshots | INV-I2 INV-T1 | PLANNED / NOT RUN |
| U-C17 | Accepted timeout while old Submitted | Permissionless timeout; slash10/release90/unreserve10; escrow reject once | Unit | `testTimeoutPendingSnapshot` | D/count/credit/events + repeat rejection | INV-S5 INV-R2 INV-V2 | PLANNED / NOT RUN |
| U-C18 | Direct escrow timeout then gateway settle | Reachability proof, no second rejection; timely old review forbidden | Unit | `testExternalTimeoutReconcile` | Baseline count stays1/2; lock terminal once | INV-V2 INV-V3 | PLANNED / NOT RUN |
| U-C19 | Direct timeout1->retry Submitted before old reconcile | Only old economics settled; retry evidence/D/count untouched; settle then propose2 | Unit | `testRetryBeforeOldSettlement` | Exact new submission snapshot unchanged | INV-C2 INV-V3 | PLANNED / NOT RUN |
| U-C20 | Direct timeout1->retry timeout2/creator misses retry | Old lock still releases90 with slash once; terminal budget can close after cleanup | Unit | `testReconcileTerminalProgression` | Reachable Failed c1/c2+Refundable branches | INV-V3 INV-R4 | PLANNED / NOT RUN |
| U-C21 | Unreachable count/state regressions or D mismatch | Fail closed; no inappropriate slash or mutation of newer submission | Unit | `testReconciliationReachabilityRejects` | Enumerated positive/negative state combinations | INV-V1 INV-V3 INV-I1 | PLANNED / NOT RUN |
| U-C22 | Retry attempt2 same evidence/new reviewer/old decision | New ID; prior terminal not overwritten; no stale forward; no attempt3 | Unit | `testRetryIdentityAndNoThirdAttempt` | IDs/events/snapshot/count <=2 | INV-C2 INV-R3 INV-V3 | PLANNED / NOT RUN |
| U-C23 | Creator no register/no propose, proposed disappears | No review/slash; baseline timeout remains public; proposal cleanup unreserves | Unit | `testUnacceptedLivenessNoSlash` | No lock/reward; baseline retry/refund | INV-C1 INV-R2 INV-I3 | PLANNED / NOT RUN |
| U-C24 | Reward claim repeat/failing transfer/reentrant callback | Credit consumed exactly once; failure rollback; principal unchanged | Unit | `testRewardPullAndNoDoublePayment` | K/RP and token deltas | INV-R1 INV-R3 INV-T1 | PLANNED / NOT RUN |
| U-C25 | Close live/open/reserved vs terminal no open | Invalid close rejects; terminal U->F once; K retained independently | Unit | `testCloseBudgetOnlyTerminal` | U/Z/F/K conservation + errors | INV-R2 INV-R4 | PLANNED / NOT RUN |
| U-C26 | Creator refund claim, wrong caller, repeat/failure | Only creator, unused tokens once; zero-first and rollback | Unit | `testBudgetRefundPull` | F/RF/recipient delta + no K clawback | INV-R1 INV-R4 INV-T1 | PLANNED / NOT RUN |
| U-C27 | Coordinator donations/insufficient reserved backing | Donation no project budget; no new claim/assignment based on surplus | Unit | `testRewardSurplusAndReservation` | actual>=liabilities + U/Z transitions | INV-C3 INV-R1 | PLANNED / NOT RUN |
| U-C28 | Events/errors and narrow method ABI | Indexed fields<=3, expected IDs/payloads; no execute/owner/pause/upgrade/admin slash | Unit | `testEventErrorAndAuthoritySurface` | ABI review + event/error decode | INV-I2 INV-G1 | PLANNED / NOT RUN |

Authoritative invitation correction: no staking eligibility/capacity check at proposal; current economics are authoritative only at acceptance. Frozen architecture unchanged.

| Correction test | Actual evidence | Status |
|---|---|---|
| Currently ineligible invitation -> failed accept -> stake before expiry -> successful accept | `testInvitationIneligibleThenTopUpAndAccept` | LOCAL TEST PASS |
| Eligible invitation -> request withdrawal -> insufficient current collateral at acceptance | `testWithdrawalAfterProposalRecheckedAtAcceptance` | LOCAL TEST PASS |
| Capacity-full invitation succeeds, acceptance rejects; no available bond invitation succeeds, acceptance rejects | `testCapacityIsOnlyCheckedAtAcceptance`, `testInsufficientAvailableWithAnotherLockStillAllowsProposal` | LOCAL TEST PASS |

Original conceptual row names above/below are retained for traceability; Step 2 report maps actual evidence and explicitly identifies limits, rather than declaring every planned permutation complete.

## Fuzz — independent property oracles

| Requirement ID | Trigger | Expected behavior | Test class | Planned test name/category | Acceptance evidence needed | Invariants | Status |
|---|---|---|---|---|---|---|---|
| F01 | Bounded random deposits/requests/cancel/locks/settle/withdraw | Reference model T=A+L+Q; slash credit conservation; deposits sum | Fuzz | `fuzzStakeLedgerActions` | Seed/counterexample and successful-path counts | INV-S1 INV-S2 INV-S3 INV-S4 INV-S5 INV-S6 | PARTIAL: staking TEST PASS; remaining PLANNED / NOT RUN |
| F02 | Zero/max/near uint limits and minimum/cap/slash thresholds | Checked overflow atomic; no lock reuse; Q can be greater than A legitimately | Fuzz | `fuzzAmountAndCapacityBoundaries` | Extremes corpus and exact reference amounts | INV-C1 INV-S1 INV-S5 | PARTIAL: staking TEST PASS; remaining PLANNED / NOT RUN |
| F03 | Proposal cycles/accept/decide/timeout/claims/refund | Independent RD=U+Z+F+K+RP+RF, no unfunded reserve/duplicate credit | Fuzz | `fuzzRewardLedgerActions` | Project/member ghost ledgers + deposits | INV-C3 INV-R1 INV-R2 INV-R3 INV-R4 | PLANNED / NOT RUN |
| F04 | Random time around X/V/W/D; extreme uint64 epoch | Equality semantics and epoch checks; no truncated deadline or extended D | Fuzz | `fuzzTimeBoundaryTransitions` | All boundary coverage + overflow failures | INV-S6 INV-V1 INV-V4 | PARTIAL: staking TEST PASS; remaining PLANNED / NOT RUN |
| F05 | External timeout/retry/late reconciliation interleavings | Old attempts cannot touch fresh snapshots; only1/2; no double terminal outcome | Fuzz | `fuzzBaselineReconciliation` | Independent escrow transition model | INV-C2 INV-V2 INV-V3 | PLANNED / NOT RUN |
| F06 | IDs/nonces/projects/addresses/old hashes | No cross-project identity/replay; monotonic nonce; immutable association | Fuzz | `fuzzReplayAndIdentity` | Tracked successful proposal/accept/terminal coverage | INV-C2 INV-I1 INV-V3 | PARTIAL: staking TEST PASS; remaining PLANNED / NOT RUN |

## Stateful invariants — non-vacuous handlers

| Requirement ID | Trigger | Expected behavior | Test class | Planned test name/category | Acceptance evidence needed | Invariants | Status |
|---|---|---|---|---|---|---|---|
| I01 | Multi-reviewer stake handler + independent ghost ledger | Stake/custody/slash conservation and no locked withdrawal | Invariant | `invariantStakeConservation` | INV-S1..S6 all exercised with path counters | INV-S1 INV-S2 INV-S3 INV-S4 INV-S5 INV-S6 | IMPLEMENTED / TEST PASS — Step 1 report |
| I02 | Multi-project reward handler incl cancel/expiry/timeout/refund | All liabilities covered, no cross-subsidy or reward twice | Invariant | `invariantRewardSolvency` | Independent deposits/credit/payout model | INV-C3 INV-R1 INV-R2 INV-R3 INV-R4 | PLANNED / NOT RUN |
| I03 | Consent/capacity/identity handler adversarial callers | Only named accept, proper collateral, cap4, no overwrite | Invariant | `invariantConsentCapacityAndSlots` | Multi-wallet/cross-project successful accept coverage | INV-C1 INV-C2 INV-I1 | PLANNED / NOT RUN |
| I04 | Review/baseline interleaving + time warp handler | Mutually exclusive decisions/timeouts, stale attempts isolated | Invariant | `invariantReviewAuthorityAndTime` | Each reachable state branch and both final outcomes | INV-V1 INV-V2 INV-V3 INV-V4 | PLANNED / NOT RUN |
| I05 | Token callback/fault/custody-isolation handler | Failure rolls back, donation surplus, immutable authority | Invariant | `invariantAtomicityAndTrustBoundary` | Reference snapshots not same storage formula only | INV-I1 INV-I2 INV-T1 | PLANNED / NOT RUN |

## Integration — unchanged baseline contracts

| Requirement ID | Trigger | Expected behavior | Test class | Planned test name/category | Acceptance evidence needed | Invariants | Status |
|---|---|---|---|---|---|---|---|
| INT01 | Real Registry -> escrow reviewer gateway -> atomic register -> stake -> evidence -> propose/accept -> approve/finalize/withdraw | Contributor allocation preserved; reward10 separate; release100; no cooling | Integration | `testBaselineApproveFlow` | Baseline source/commit, receipts logs + exact deltas | INV-I1 INV-I3 INV-R1 | PLANNED / NOT RUN |
| INT02 | Reject1->creator retry->propose/accept2->approve/reject2 | Two review IDs; max2 rewards; baseline release/refund unchanged | Integration | `testBaselineRetryFlow` | Escrow attempts/states/funding/refund accounting | INV-R3 INV-V3 INV-I3 | PLANNED / NOT RUN |
| INT03 | Assigned timeout1 -> reconcile -> retry2 -> timeout terminal | Two P10 independently; old slash creator credit; no third attempt | Integration | `testBaselineInactivityFlow` | Principal/reward/slash three ledgers | INV-S5 INV-R2 INV-V2 | PLANNED / NOT RUN |
| INT04 | Direct timeout before coordinator incl same evidence retry and terminal | Never timeout new attempt through stale ID; old economics eventually settle | Integration | `testBaselineExternalTimeoutInterleavings` | State snapshots/identity proof plus cleanup close | INV-V3 INV-R4 | PLANNED / NOT RUN |
| INT05 | Two projects one reviewer with deposits200 and pending withdrawal | B distinct and active count exact; request available only; insufficiency after slash | Integration | `testCrossProjectCollateral` | Tracked independent locks/counts | INV-S2 INV-C1 INV-S6 | PLANNED / NOT RUN |
| INT06 | EOA reviewer A/B/C-style fixtures + original Phase2 suite | Unchanged accepted behavior; no staking requirement; enrollment refused | Integration | `testPhase2RegressionAndNoRetrofit` | Existing suite output + source diff unchanged | INV-I3 | PLANNED / NOT RUN |
| INT07 | Funding fails/missed submission/retry; stale proposal; close/claim | Unaccepted no slash; full/remaining budget refunds; one open slot cleanup O(1) | Integration | `testTerminalBudgetCleanup` | Terminal readback + liability conservation | INV-R4 INV-G1 | PLANNED / NOT RUN |
| INT08 | Existing safe libraries + failing token/escrow downstream | Atomic rollback all contracts, no false events/reward; callbacks blocked | Integration | `testCrossContractFaultAtomicity` | Token/fault fixtures and before/after oracle | INV-I2 INV-T1 | PLANNED / NOT RUN |
| INT09 | Scale unrelated projects/reviewers/proposal history | Per-operation gas independent of unrelated count; no loops/enumeration in new mutations | Integration | `testConstantWorkAndEventHistory` | Static call/loop review + relative gas snapshots | INV-G1 | PLANNED / NOT RUN |

## Second-pass threats — dedicated regression requirements

| Requirement ID | Trigger | Expected behavior | Test class | Planned test name/category | Acceptance evidence needed | Invariants | Status |
|---|---|---|---|---|---|---|---|
| T01 | Creator own secondary wallet | Original creator rejects; secondary wallet can collude; record residual contributor risk | Unit / Integration / review | `testCreatorSecondaryWalletResidual` | Positive collusion fixture + limitation documented | INV-C1 | PLANNED / NOT RUN |
| T02 | Sybil wallets | Per-wallet cap4; no person-level security claim | Unit / Integration / review | `testSybilPerAddressCapacity` | Multiple funded wallet fixtures | INV-S2 | PLANNED / NOT RUN |
| T03 | Too many accepts | 100 cannot collateralize2; 500 cannot accept5 | Unit / Integration / review | `testTooManyConcurrentAccepts` | Independent lock/count assertions | INV-S2 INV-C1 | PLANNED / NOT RUN |
| T04 | Reward without real review | Hash/off-chain work no payment; successful poor review still payable and risky | Unit / Integration / review | `testRewardRequiresForwardedDecision` | Shadow decision rejection + approve/reject10 | INV-R3 INV-V1 | PLANNED / NOT RUN |
| T05 | Wait until last second | D valid, D+1 invalid; inclusion not guaranteed | Unit / Integration / review | `testLastSecondDecision` | Boundary receipt/state simulation | INV-V1 | PLANNED / NOT RUN |
| T06 | Late before/after timeout settlement | No late forward even if keeper absent | Unit / Integration / review | `testLateDecisionWithoutKeeper` | D+1 calls plus terminal replay | INV-V1 INV-V2 | PLANNED / NOT RUN |
| T07 | Timeout/decision racing | Both canonical orderings at D/D+1 cannot both settle | Unit / Integration / review | `testTimeoutDecisionOrdering` | Four ordering/boundary scenarios | INV-V2 | PLANNED / NOT RUN |
| T08 | Old reviewer after retry reassignment | Stale ID rejected, new snapshot untouched | Unit / Integration / review | `testOldReviewerAfterRetry` | Same-evidence attempt2 + replay | INV-V3 | PLANNED / NOT RUN |
| T09 | Reward twice | Duplicate forward/claim/callback blocked | Unit / Integration / review | `testDoubleRewardAttack` | One credit/payout only | INV-R3 | PLANNED / NOT RUN |
| T10 | Slash twice | Repeated keeper/direct baseline timeout no second P | Unit / Integration / review | `testDoubleSlashAttack` | Credit10 and terminal lock | INV-S4 INV-S5 | PLANNED / NOT RUN |
| T11 | Release twice | Conflicting/repeated settle cannot release more bond | Unit / Integration / review | `testDoubleReleaseAttack` | A/count exact once | INV-S4 INV-V2 | PLANNED / NOT RUN |
| T12 | Withdrawal front-runs accept | Q excludes collateral; accept rejects insufficient A | Unit / Integration / review | `testWithdrawFirstOrdering` | U/Z reservation remains valid proposal | INV-S6 INV-C1 | PLANNED / NOT RUN |
| T13 | Accept front-runs withdrawal | Only remaining A withdrawable; no locked spend | Unit / Integration / review | `testAcceptFirstOrdering` | L100 cannot request100 from T100 | INV-S6 | PLANNED / NOT RUN |
| T14 | Creator never funds | No registered phase3 readiness/propose/accept; baseline liveness only | Unit / Integration / review | `testUnfundedProjectAttack` | No ledger/locks; timeout unchanged | INV-C3 INV-I3 | PLANNED / NOT RUN |
| T15 | Creator reward withdrawal after work | Accepted cancel/live close/K clawback rejected | Unit / Integration / review | `testCreatorRewardClawbackAttack` | Accepted/Decided/terminal refund branches | INV-R4 | PLANNED / NOT RUN |
| T16 | Fake escrow/Registry | Forged getter contract never trusted from caller input | Unit / Integration / review | `testFakeEscrowAttack` | Foreign Registry and identity mismatch fixtures | INV-I1 | PLANNED / NOT RUN |
| T17 | Malicious token | Unsupported delta behavior rejected; dishonest balance source cannot be generally detected | Unit / Integration / review | `testUnsupportedTokenAttack` | Fee/rebase/return fixtures + deployment source review | INV-T1 | PLANNED / NOT RUN |
| T18 | Admin compromise | No admin/upgrade/pause/execute entrypoints; deployment binding still audited | Unit / Integration / review | `reviewNoAdminAuthority` | ABI/static selectors and constructor trust evidence | INV-I2 | PLANNED / NOT RUN |
| T19 | Reentrant token | Cross-contract callbacks cannot corrupt/duplicate transfers | Unit / Integration / review | `testReentrantTokenAttack` | Callback matrix + failure rollback | INV-T1 INV-I2 | PLANNED / NOT RUN |
| T20 | Chain reorg assumptions | Indexer discards orphan logs, rebuilds canonical receipt/state; no on-chain double result | Unit / Integration / review | `testCanonicalReorgReadModel (future frontend)` | Synthetic reorg replay + live readback; deferred until frontend | INV-V2 | PLANNED / NOT RUN |
| T21 | Cancel/accept race | Exactly one succeeds; cancel cannot slash unaccepted wallet | Unit / Integration / review | `testCancelAcceptOrdering` | Two canonical ordering fixtures | INV-C2 | PLANNED / NOT RUN |
| T22 | Delayed keeper/proposal cycles | O(1) stale cleanup, immutable review D, no reserve duplication | Unit / Integration / review | `testDelayedKeeperAndProposalCycles` | Late retry/terminal cleanup + gas review | INV-G1 INV-R2 INV-V3 | PLANNED / NOT RUN |

## Sepolia acceptance — future separately authorized work

| Requirement ID | Trigger | Expected behavior | Test class | Planned test name/category | Acceptance evidence needed | Invariants | Status |
|---|---|---|---|---|---|---|---|
| SEP01 | New coordinator/child deployment | Verified source/token/Registry/bindings, no Phase2 source/deployment changes | Acceptance / Integration | `acceptDeploymentIdentity` | Actual deployment receipt + verified constructors/source | INV-I1 INV-I2 INV-I3 | PLANNED / NOT RUN |
| SEP02 | New project create/register before activate | escrowReviewer gateway, creator exact full budget separate from contributor funding | Acceptance / Integration | `acceptRegistrationAndBudget` | Signed receipt + live Registry/escrow/bucket readback | INV-C3 INV-R1 | PLANNED / NOT RUN |
| SEP03 | Human stake100, creator propose, wallet accept | Consent receipt, principal lock100, reserved10, correct acceptBy/D | Acceptance / Integration | `acceptConsentAndCapacity` | Real wallet identity/chain/token approvals + canonical events | INV-C1 INV-V4 | PLANNED / NOT RUN |
| SEP04 | Authorized decision and reward claim | Exact escrow outcome, credit10 then payout10, immediate bond release100 | Acceptance / Integration | `acceptDecisionAndReward` | Receipts/state/recipient deltas, invalid auth simulation | INV-R3 INV-V1 | PLANNED / NOT RUN |
| SEP05 | Withdrawal request and mature claim | Delay48h, available-only; matured equality honored | Acceptance / Integration | `acceptDelayedWithdrawal` | readyAt/readback + request/claim receipts | INV-S6 | PLANNED / NOT RUN |
| SEP06 | Separate agreed inactivity scenario | Voluntary accept, deadline passed, P10 credited creator and B-P90 available | Acceptance / Integration | `acceptObjectiveInactivity` | New scenario receipts, no sabotage A/B/C | INV-S5 INV-V2 | PLANNED / NOT RUN |
| SEP07 | Retry/new reviewer + refund/pull credits | Different attempt ID, stale old review blocked, unused terminal refund | Acceptance / Integration | `acceptRetryAndClaims` | Canonical receipt/live state for all liabilities | INV-V3 INV-R4 | PLANNED / NOT RUN |
| SEP08 | Future frontend public readback/reorg awareness | Proposed vs Accepted distinct, ledgers/deadlines/account/provider correct | Acceptance / Integration | `acceptPublicPhase3UX` | Browser reload/deep link + real RPC canonical state | INV-I1 INV-V2 | PLANNED / NOT RUN |
| SEP09 | Preserve A/B/C | No retrofit/migration tx, historical evidence kept as historical | Acceptance / Integration | `acceptNoRetrofit` | Address/source comparison and change scope review | INV-I3 | PLANNED / NOT RUN |

## Final invariant traceability (mọi invariant bắt buộc)

| Frozen invariant | Planned requirements providing evidence | Status |
|---|---|---|
| INV-S1 | U-S01, U-S02, U-S04, U-S08, U-C12, F01, F02, I01 | Staking local TEST PASS; integration/Sepolia PLANNED / NOT RUN |
| INV-S2 | U-S05, U-S07, F01, I01, INT05, T02, T03 | Staking local TEST PASS; integration/Sepolia PLANNED / NOT RUN |
| INV-S3 | U-S01, U-S10, U-S12, F01, I01 | Staking local TEST PASS; integration/Sepolia PLANNED / NOT RUN |
| INV-S4 | U-S06, U-S07, U-S08, F01, I01, T10, T11 | Staking local TEST PASS; integration/Sepolia PLANNED / NOT RUN |
| INV-S5 | U-S06, U-S08, U-S09, U-C17, F01, F02, I01, INT03, T10, SEP06 | Staking local TEST PASS; integration/Sepolia PLANNED / NOT RUN |
| INV-S6 | U-S02, U-S03, U-S04, U-C12, F01, F04, I01, INT05, T12, T13, SEP05 | Staking local TEST PASS; integration/Sepolia PLANNED / NOT RUN |
| INV-C1 | U-S05, U-S09, U-C07, U-C08, U-C12, U-C14, U-C23, F02, I03, INT05, T01, T03, T12, SEP03 | PLANNED / NOT RUN |
| INV-C2 | U-C06, U-C07, U-C08, U-C11, U-C19, U-C22, F05, F06, I03, T21 | PLANNED / NOT RUN |
| INV-C3 | U-C02, U-C06, U-C08, U-C27, F03, I02, T14, SEP02 | PLANNED / NOT RUN |
| INV-R1 | U-C02, U-C04, U-C24, U-C26, U-C27, F03, I02, INT01, SEP02 | PLANNED / NOT RUN |
| INV-R2 | U-C06, U-C10, U-C13, U-C17, U-C23, U-C25, F03, I02, INT03, T22 | PLANNED / NOT RUN |
| INV-R3 | U-C13, U-C22, U-C24, F03, I02, INT02, T04, T09, SEP04 | PLANNED / NOT RUN |
| INV-R4 | U-C20, U-C25, U-C26, F03, I02, INT04, INT07, T15, SEP07 | PLANNED / NOT RUN |
| INV-V1 | U-C13, U-C14, U-C15, U-C21, F04, I04, T04, T05, T06, SEP04 | PLANNED / NOT RUN |
| INV-V2 | U-S07, U-C11, U-C15, U-C17, U-C18, F05, I04, INT03, T06, T07, T11, T20, SEP06, SEP08 | PLANNED / NOT RUN |
| INV-V3 | U-C10, U-C14, U-C18, U-C19, U-C20, U-C21, U-C22, F05, F06, I04, INT02, INT04, T08, T22, SEP07 | PLANNED / NOT RUN |
| INV-V4 | U-C05, U-C09, U-C10, F04, I04, SEP03 | PLANNED / NOT RUN |
| INV-I1 | U-C01, U-C02, U-C03, U-C21, F06, I03, I05, INT01, T16, SEP01, SEP08 | PLANNED / NOT RUN |
| INV-I2 | U-S06, U-C01, U-C04, U-C16, U-C28, I05, INT08, T18, T19, SEP01 | PLANNED / NOT RUN |
| INV-I3 | U-C03, U-C05, U-C13, U-C23, INT01, INT02, INT06, T14, SEP01, SEP09 | PLANNED / NOT RUN |
| INV-T1 | U-S01, U-S03, U-S10, U-S11, U-S12, U-C16, U-C24, U-C26, I05, INT08, T17, T19 | PLANNED / NOT RUN |
| INV-G1 | U-C28, INT07, INT09, T22 | PLANNED / NOT RUN |

## Meaningful testing và exit gates

Stateful handlers cần independent ghost ledgers, successful-path counters và diverse creators/reviewers/projects/time warps; không pass vacuously vì tất cả calls revert. Model oracle không copy cùng formula implementation để che shared bug. Coverage bắt buộc stake, proposal cancel/expire, acceptance, decisions cả2 outcomes, direct/gateway timeout, retry trước reconcile, partial slash, concurrent locks, request/cancel/withdraw, reward/slash/refund pull claims. Run reproducible seeds và record invariant counterexamples/fuzz counts khi code tồn tại.

Static security review cần exact reachable reconciliation table của design §6, approved/released c1 authorization record, unknown/impossible combinations, nonReentrant cross-contract call graph, selectors/roles/immutable bindings, no iteration, safe-transfer return handling. INT09 so sánh gas theo unrelated registry/history size, không đặt gas số giả trước implementation. All frozen invariants map ít nhất một unit/fuzz/invariant/integration row; static/reorg/UX rows bổ sung, không substitute contract tests.

Required implementation gates: relevant unit/fuzz/invariant/integration suites thực sự PASS, existing Phase2 contract regressions PASS, gateway/security review và deployment bindings validated, residual mock-economics limitations documented. No frontend regression/deployment claims ở design review. Sepolia rows cần explicit authorization riêng, new project/scenario only, user-signed canonical receipts + exact chainId11155111/sender/target/token/live state; pending/ambiguous transaction không tự resend. No A/B/C retrofit.

Design-document validation chỉ xác minh source compatibility, IDs/links/traceability và scope; không implementation PASS. Future implementation order: staking surface -> accounting -> staking tests -> coordinator binding/registration/proposal/state -> forwarding -> timeout/retry/claims -> baseline integration -> security/invariants -> separately authorized frontend -> separately authorized Sepolia acceptance.

Remaining design blockers: **NONE** cho mock-token v1. Production economics, arbitration và implementation/security/operational acceptance vẫn future scope/gates.

**PHASE 3 DESIGN = ACCEPTED FOR IMPLEMENTATION**

**PHASE 3 REVIEWERSTAKING = IMPLEMENTED / TESTED**

**REVIEWCOORDINATOR = IMPLEMENTED / LOCAL TESTS PASS**

**PHASE 3 = IN PROGRESS**

## Core security review evidence — 2026-10-05

Baseline `a6b0d053a5a12c9cc29a934af9284579f5c87be6`. [Adversarial implementation report](./PHASE3_CORE_SECURITY_REVIEW.vi.md) là evidence mới nhất cho local security gate; các row conceptual lịch sử phía trên giữ lại để traceability. **Không suy ra mọi permutation hoặc SEP PASS từ group mapping.**

| Checks actually completed | Actual evidence | Status / limits |
|---|---|---|
| Staking accounting/lock uniqueness/slash credits/withdrawal | ReviewerStaking unit/security/fuzz + strengthened invariantStakeConservation | LOCAL PASS; three-wallet independent ledger; replay uses sticky violation |
| U-C01..05 registration/binding/terms | testPolicyHashAndChildBinding, testInvalidConstructorAndUnknownProject, testWrongEscrowReviewerCannotEnroll, testAtomicRegistrationFailureAndLateEnrollment, testUnsupportedPeriodsCannotEnroll, testExtremeTimestampFailsClosed, testForeignReverseBindingRejected | LOCAL PASS for actual cases; immutable trusted Registry/source still deployment assumption; no blanket arbitrary-binding proof |
| U-C06..12 invitation/consent/current collateral | testInvitationIneligibleThenTopUpAndAccept, testWithdrawalAfterProposalRecheckedAtAcceptance, testAcceptanceFirstPreventsWithdrawalOfBond, testCapacityIsOnlyCheckedAtAcceptance, testCancelReproposeStaleNonceAndWrongCaller, testNoCancelOrCloseAccepted, testAcceptBoundaryAndExpiryBoundary | LOCAL PASS; proposal has no staking economic gate; both cancel/accept orderings covered by current-ID rejection |
| U-C13..15; T05..08 decision/deadline/stale attempt | existing decision tests + testFuzzDeadlineOrderingHasOneTerminalOutcome, testOldTimeoutReplayCannotMutateAcceptedRetry | LOCAL PASS; D−1/D/D+1 and both orderings, state/balance assertions; fuzz512 |
| U-C16/21; INT08 forwarding atomicity | testForwardRevertRollsBackAllLedgers, testImpossibleForwardPostStateRollsBackCallAndLedgers, testTimeoutForwardRevertRollsBackAllLedgers, testChangedDeadlineRejectsDecisionAndTimeout, testFuzzUnreachableTimeoutState | LOCAL PASS; fault trusted-anchor substitutes, not supported production Registry |
| U-C17..22; INT02..04 retry/reconciliation | testTimeoutGatewayFirstExactlyOnce, testDirectTimeoutThenRetryDoesNotMutateNewSubmission, testDirectTimeoutThenMissedRetryReconcilesTerminal, testSecondAttemptDirectTimeout, testTwoTimeoutsContributorRefundAndSeparateSlashClaim, testRejectRetrySameEvidenceDistinctIdAndSecondReject | LOCAL PASS; old obligation/retry isolation, max two attempts, public cleanup |
| U-C24..27; INT07; T09/15/17/19 reward/refund/token faults | existing pull/failure/donation tests + testSuccessfulNoOpAndRevertingTransfersCannotCreateOrConsumeLiabilities, testRefundExactDeltaAndCrossFunctionCallbackProtection, staking testSuccessfulNoOpOrRevertingDepositCannotCreditPrincipal | LOCAL PASS; false/no/malformed return, incorrect/no balance movement, reverting transfer/query, callback and zero-first rollback; dishonest balanceOf unsupported |
| I02 and portions I03/I04; F03/F05 | invariantRewardConservationConsentAndLocks with executeWithdrawal/replay/withdrawn ghost model + independent reward and accepted-lock records | LOCAL PASS, 256 runs/depth64, one reviewer/six one-milestone projects; does not exhaust multiple creators/reviewers/milestones |
| INT01/02/05/06 cross-project/milestone and Phase2 protection | testTwoMilestonesSequentialReviewAndExactFullBudget strengthened with stale milestone replay, testCrossProjectSlashPendingWithdrawalAndCapacityReuse, testRejectThenApprovePreservesContributorAllocation, full unchanged Phase2 suite | LOCAL PASS; actual two-milestone/same-reviewer scenarios, no A/B/C live writes |
| U-C28; T18; INV-I1/I2/G1 static authority/events | Source/getter/call/selector/access-control matrix, canonical event tests, O(1) mutation review | STATIC REVIEW COMPLETE; no gas-scale benchmark (INT09 comparative-gas portion NOT RUN) |
| T01/T02 economic identity limits | Static creator exclusion/per-address accounting review + explicit report limitations | REVIEW COMPLETE; dedicated secondary-wallet/global-person-cap simulation NOT ADDED; no Sybil/collusion security claim |
| Build/full suite/modified formatting/diff | forge build; forge test --fuzz-seed 0x20261005; modified-file forge fmt --check; git diff --check | LOCAL PASS: 121 tests, 0 failures/skips; full-repo local fmt retains pre-existing Phase2 failure |
| Frontend/indexer reorg T20, live deployment identity, SEP01..09 | Outside authorized core review | NOT RUN; FRONTEND NOT STARTED; SEPOLIA ACCEPTANCE NOT STARTED |

INFO findings: test coverage/handler replay-oracle improvements and matrix traceability; addressed with tests/docs only. CRITICAL/HIGH/MEDIUM/LOW findings: 0 confirmed. Production contracts, Phase2 tests/libraries/config, historical evidence and frontend unchanged. Core review PASS covers frozen MockUSDC model; no production-ready claim.

**PHASE 3 CORE SECURITY REVIEW = PASS**

**NO CRITICAL/HIGH BLOCKERS**

**READY FOR FRONTEND DESIGN**

**PHASE 3 FRONTEND = NOT STARTED**

**PHASE 3 SEPOLIA ACCEPTANCE = NOT STARTED**

**PHASE 3 = IN PROGRESS**


## Current closure — 02/11/2026

|Gate|Original acceptance|Current evidence / outstanding requirement|
|---|---|---|
|G1|BLOCKED|Fallback5/5, FixtureB15/15, settled/current1 and actual indexer parity PASS retained. Missing authenticated acquisition-linked independent execution/backend/cache/index provenance for range11910840–11934089. No code/test PASS supplies it.|
|G2|PASS|Actual accepted wallet/session/lifecycle scope and documented limitations retained.|
|G3|PASS|Accepted accessibility/manual scope retained; local browser regressions PASS, no new global WCAG claim.|
|G4|PASS|Accepted protocol/economics scope retained; full local contracts/security regression PASS, no immutable deployed code modified.|
|G5|PASS|Canonical finalized mature-withdrawal/accounting evidence retained, no new withdrawal requested.|
|G6|PASS|Actual accepted history/reload/isolation retained; indexer correctness tests PASS, no synthetic history relabeled canonical.|
|G7|BLOCKED|Technical§8.1–§8.6 PASS for exact retained V2 artifact; original§8.7 cannot close while originalG1 remains incomplete.|
|Original Phase3|PARTIAL|No original fullPASS or waiver inferred.|
|OptionB revised Phase3/G7 scope|PASS WITH DOCUMENTED DEVIATION|Actual recorded Owner approval binds exact amendment/artifact and disclosed procedure gaps. Original G1 stays OPEN; historical FAIL/STOP/UNKNOWN remain.|
|PortfolioReleasev1.0 overall|PARTIAL|Approved Phase3 amended slice and local sprint are reviewable; remaining Phase4 evidence/gates and any eventual publication are separate.|

New safe local work: offline integrity/acceptance verifier,8negative/binding fixture tests,CI evidence-tools job,22record/package index verifying477source/79asset bytes. New local validation: checksum-pinnedFoundry1.8.4/solc0.8.30fmt+build+172tests;14fuzz entries×512/invariant256×64;1374frontend,198indexer,32browser+5finalUX; API/backend/static/public-runtime/public-assets/actionlintPASS. These do not replace independent provenance or certify a different hosted artifact.

Later Owner approval is identified from the actual original Phase4 authorization/source, after the prior October27 pending-status records. It accepts revised scope and STOP242/STEP14gasdrift exceptions without retroactive procedural conformity. Reading it issues no authority/permit and makes no Phase4 mutation. Full source/proof bindings and limits are in the closure report/index above.
