# PHASE 3 CURRENT STATE AUDIT — 2026-10-08

## 1. Executive summary

**Phase 3: ACTIVE / NEAR COMPLETE for the frozen mock-token core; broader roadmap PARTIAL.** Contracts, live frontend transactions, local adversarial tests and the Sepolia D2 success flow exist. Phase 3 is neither at zero nor fully accepted across all planned live scenarios. Recommended next implementation: **D3 — Canonical reviewer event history and financial attribution**. D2 outstanding withdrawals/claims are acceptance follow-up, not missing implementations.

Scope: inspection, offline tests and read-only public RPC. No source changes, dependency installation, signatures, blockchain transactions, deployment, commit or push. Existing dirty worktree preserved. HEAD `a5e7f7c043323d7757306da52d6c8a6842125706` is a checkpoint, not a complete representation of the deployed dirty candidate.

Phase 1/2 remain PASS. Production is already **PRODUCTION ACCEPTED WITH LIMITATIONS**, deployment `9486e8ff-455e-4d76-9832-041ffc9ed339`, all 68 files verified by its acceptance report. Real MetaMask extension acceptance remains unverified; deployment is not pending Phase 3 work. No new production browser acceptance was performed here.

Evidence: [fresh audit directory](evidence/phase3-current-state-2026-10-08/), [production acceptance](PRODUCTION_RELEASE_ACCEPTANCE_2026-10-08.md), [release re-audit](FINAL_RELEASE_REAUDIT_2026-10-08.md). Completion estimate below is a functional planning range, not an acceptance certificate or coverage percentage.

## 2. Current Phase 3 architecture

New Registry creates one immutable MilestoneEscrow per project with ReviewCoordinator as its reviewer. Coordinator constructor creates its immutable ReviewerStaking child. Registry, Coordinator, Staking and escrow share the supported six-decimal MockUSDC. Legacy A/B/C/D remain under their original deployment and are not migrated.

Creator creates project → approves exact reviewer budget → registers/funds Coordinator while escrow is Funding → contributor funds escrow → permissionless activation checks enrollment → creator submits evidence → creator proposes reviewer → named reviewer accepts and locks collateral → assigned reviewer decides through Coordinator → escrow approves/rejects, reward credited and bond settled atomically. Escrow finalization subsequently credits creator allocation. An accepted timeout instead yields fixed objective inactivity slash and returns reward reservation; retry is bounded to two attempts.

Separate custody: contributor funds/creator allocation in escrow; principal/slash credits in Staking; budget/reward/refund liabilities in Coordinator. Rewards never come from reviewer principal or contributor allocation.

Frontend Sepolia routes use verified same-block RPC reads and selected wallet transaction logic. Demo/research screens are simulations and do not prove Phase 3. Local Bun/SQLite indexer and verified historical snapshots supply Registry/escrow history; browser invitation discovery independently scans bounded Coordinator logs. No hosted continuously operating reviewer indexer is established.

## 3. Completed functionality

DONE means substantive implementation plus test or live evidence, not necessarily every planned public-chain acceptance row.

| Capability | Status | Implementation / evidence |
|---|---|---|
| Staking deposit, exact approval, top-up | DONE | Staking ledger, gateway/UI, unit/fault/fuzz tests; D2 stake exists |
| Delayed withdrawal request/cancel/matured payout | DONE | Own available principal only, 48-hour delay; Solidity and frontend/local browser tests; live matured payout still unverified |
| Economic reviewer eligibility/capacity | DONE | Minimum/bond 100 mUSDC; at most four concurrently bonded reviews; no separate reviewer-profile registration contract |
| Project enrollment/full budget funding | DONE | Creator-only atomic `registerProject`, 20 per milestone; escrow activation acknowledgment; current frontend enrollment card/gateway/tests and D2 enrolled state |
| Creator assignment/proposal | DONE | Current invitation with nonce and immutable submission snapshot; reserves 10 reward; creator transaction UI |
| Named reviewer acceptance | DONE | Fresh collateral/withdrawal/capacity checks; atomic accepted record and StakeLocked; canonical D2 receipt |
| Proposal cancel/expiry/stale cleanup | DONE | Creator cancellation and permissionless expiration; reserve restored, no unaccepted-review slash; current UI/gateway/lifecycle tests |
| Bond lock/release and active counts | DONE | Only Coordinator mutates locks; unique terminal review ID; count increments on acceptance and decrements once on settlement |
| Approve/reject decision | DONE | Assigned reviewer only, nonzero rationale, valid snapshot/deadline; escrow forwarding and postconditions; D2 approve observed |
| Retry and accepted timeout/slash | DONE | Attempt-separated IDs, objective timeout slash 10/release 90; permissionless settlement; real local browser timeout/retry flow |
| Reward reservation/credit/pull claim | DONE | Fixed 10 for timely approve OR reject, zero for timeout; global own reward claim implemented and locally exercised |
| Terminal budget close/refund | DONE | Completed/Refundable plus empty pointers/reservation; permissionless close, creator-only refund; local receipts/token deltas |
| Creator inactivity compensation claim | DONE | Staking slashCredit own pull claim, separate from reward/refund; local integration/browser evidence |
| Reviewer dashboard/public project integration | DONE | Live account/project reads, staking, invitations, decisions, timeout and financial cards; simulated-provider and local transaction tests |
| Immutable access/economic controls | DONE | No owner, proxy, pause, arbitrary slash, rescue or mutable policy; constructor bindings and source/runtime verification evidence |
| Production Phase 3 UI and D2 success readback | DONE | Prior deployed artifact/browser acceptance plus fresh current audit D2 readback |

## 4. Partial functionality

| Capability | Status | Remaining distinction |
|---|---|---|
| Accept/reject assignment | PARTIAL | Acceptance exists. No reviewer `declineProposal` function/UI; creator can cancel or anyone expire. Rejecting milestone evidence is a different action. Adding decline changes frozen contract scope and is not assumed necessary. |
| Basic reviewer performance/history | PARTIAL | Bounded invitation/acceptance discovery and current/attempt getters exist; durable complete outcome/stake/payment history does not. |
| Reward source/claim breakdown | PARTIAL | Exact project budget buckets and global own credits; no complete project credited totals/event archive. Global RewardPaid cannot honestly be assigned to one project. |
| Indexer/data | PARTIAL | Registry/escrow replay, deduplication, namespace isolation and reorg halt exist; no Coordinator/Staking event projections. Reorg recovery requires fresh-database replay, not automatic rollback. |
| Transaction recovery | PARTIAL | Mounted-controller hash/history, stale/session guards, unknown-confirmation receipt-only recheck; full reload/unmount loses reviewer transaction context/duplicate guard. No durable authority restored. |
| Public-chain acceptance | PARTIAL | D2 success through Released verified; reward claim, creator withdrawal, close/refund, real-time withdrawal and separate timeout/retry/slash/compensation public-chain gates not proven complete. |
| Browser/UX acceptance | PARTIAL | Local real-contract/injected-wallet flows and production read-only checks; actual MetaMask extension, pending-wallet races, full screen-reader and complete performance-target validation remain unverified. |
| Documentation/acceptance matrix | PARTIAL | Detailed design/security/plans/evidence exist, but older summaries retain NOT STARTED/BLOCKED and historical deployment addresses. |

**BLOCKED:** real-extension acceptance cannot be established with the current automated injected-provider evidence; it needs an actual extension-enabled user browser. No source implementation blocker established. **UNKNOWN:** completion of undocumented public timeout/withdrawal gates or off-chain reviewer-profile operations; absence of evidence is not proof nobody performed an action.

## 5. Not-started functionality

**NOT STARTED in inspected implementation:** Coordinator/Staking indexer projections; complete canonical reviewer financial/outcome history; off-chain reviewer profile metadata subsystem; dedicated conflict-of-interest declaration workflow; deadline notification service. Human creator nomination is implemented assignment assistance, so it is not an absent automated-selector defect.

Reviewer transaction persistence across reload is **NOT IMPLEMENTED**, with an explicitly accepted historical limitation (FR-04). Reviewer decline is absent from the frozen ABI, rather than an unfinished agreed contract function.

Subjective slashing, arbitration/appeals, Sybil-resistant identity, reputation protocol, committees/VRF, governance, dynamic economics, yield, NFTs and protocol tokenomics are future scope. They do not reduce the frozen Phase 3 core percentage. Objective accepted-review inactivity slash already belongs to Phase 3 despite the old roadmap's Phase 4 grouping.

## 6. Contract state

| File / deployment | Purpose, state and functions | Access / events / test scope |
|---|---|---|
| `contracts/src/ReviewerStaking.sol` — deployed `0xC13eE7952FcbBFf56B2538FF51e3c2fF2Df5B318` | Immutable token/coordinator; principal, lockedStake, pendingWithdrawal, readyAt, activeReviewCount, slashCredit, locks and aggregate liabilities. `stake`, `requestWithdraw`, `cancelWithdraw`, `withdraw`, `lock`, `settleLock`, `claimSlashCredit`, available/capacity/eligibility getters. | Own deposits/withdrawals/credits; lock/settle only Coordinator. ReviewerStaked, withdrawal events, StakeLocked/Released/Slashed, SlashCreditClaimed. 16 unit/fuzz +6 security +1 invariant =23 direct tests. |
| `contracts/src/ReviewCoordinator.sol` — deployed `0x7526bDd1F33f98fb30FA60eaeA404A2023713555` | Immutable registry/token/staking/policyHash; project budgets/open pointers, latest proposals/reverse index/nonces, permanent reviews, global rewardCredit and aggregate liability buckets. Register/propose/cancel/expire/accept/decision/timeout/claim/close/refund plus getters and ID derivation. | Creator registers/proposes/cancels/refunds; named reviewer accepts; assigned reviewer decides; timeout/expiry/close permissionless; own rewards. ProjectRegistered, RewardFunded, ReviewProposed/Accepted, ProposalClosed, DecisionForwarded, ReviewSettled, RewardPaid, ProjectBudgetClosed, RewardRefunded. 44 unit/integration/fuzz +13 security +6 reachability +1 invariant =64 direct tests. |
| `contracts/src/ProjectRegistry.sol` — deployed active `0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547` | Phase 2 factory/identity anchor; immutable fundingToken, creator/slug project identity, forward/reverse escrow mapping, IDs. Create/get/enumerate; creator derived from sender. | Public factory, no administrative mutation; ProjectCreated. 12 Registry tests, deployment test, integrated Coordinator tests and D2 guard rehearsal. New factory embeds remediated escrow; legacy factory retains historical runtime. |
| `contracts/src/MilestoneEscrow.sol` — D2 deployed `0xbAbc80760486Bd170580Cedb21E36883d338ee43` | Existing contributor accounting, immutable creator/reviewer/terms, milestone states and allocation credits; new enrollmentRegistry binding and activation gate. Contribute, activate, submit, approve/reject, timeout/retry, finalize, creator withdraw and contributor refund. | Creator evidence/withdraw, Coordinator-only approve/reject for Phase3; permissionless valid activation/timeouts/finalize. Baseline contribution/evidence/decision/release/refund events. 22 deterministic +3 fuzz +4 invariants, plus Phase3 integration and rehearsal. |
| `contracts/src/mocks/MockUSDC.sol` — deployed `0xB6e887c91aEE5bF543545ccdF2Df717844ECd609` | Six-decimal learning ERC20/faucet, balances/allowances/transfers. Supported test token shared by all ledgers. | Test asset, not real USDC/economic security; exercised by all financial integrations; no separate token-only suite counted. |
| `interfaces/IERC20.sol`, `libraries/SafeTransferLib.sol`, `libraries/ReentrancyGuard.sol` | Dependencies, not standalone deployed Phase3 services. Safe token returns/balance queries and non-reentrant mutation boundaries. | Fault-token suites exercise actual transfer/delta/rollback paths; no separately counted library deployment. |

Assignment lives in Coordinator `reviews[reviewId].assignedReviewer`, with accepted snapshot, and Staking `locks[reviewId]`. Review ID is `keccak256(abi.encode(chainId, coordinator, registry, projectId, registryEscrow, milestoneId, attempt))`. Proposal ID additionally binds per-review nonce; cancellation/reproposal changes proposal ID without consuming another review attempt.

Proposal reserves reward but does not lock stake or count active. Acceptance atomically sets Accepted, closes invitation and locks 100. Decision credits 10 and releases 100; timeout returns reserved 10 to available budget, slashes 10 principal to creator credit and releases remaining 90. Each terminal outcome clears openReview, reservation and active count once. A reviewer decision and later escrow allocation finalization are separate transitions; bond release occurs at decision settlement, not later creator withdrawal.

No stake-reward yield, admin funding top-up or arbitrary slashing API. Creator prefunds `2 × milestoneCount × 10 mUSDC` at enrollment. Withdrawal delay/review/retry each48h; acceptance maximum24h, minimum remaining review time24h; cap4.

## 7. Frontend state

| Surface | Actual capability / test level |
|---|---|
| `/sepolia/reviewer`, `ReviewerStakingCards`, `useReviewerAccount` | Live verified account/economics reads; exact approve/deposit/request/cancel/withdraw; unit/component/gateway and local browser integration. |
| `ReviewEnrollmentCard`, `ProjectReviewerPanel`, `ReviewCards` | Live Registry/escrow/Coordinator identity and budget reads; creator approval/register/propose/cancel, permissionless expiry, reviewer accept; current lifecycle tests. Older final-review FR01/02 absence is superseded by these implementations. |
| `ReviewerInvitations`, `reviewDiscovery.ts` | Coordinator proposed/accepted logs filtered by account, bounded20 log calls per load, adaptive windows, ten projects/page, current getters and canonical cursor reset. Not complete durable history. |
| `ReviewDecisionCard`, `ReviewTimeoutCard` | Live assigned accepted snapshot, evidence/rationale acknowledgment, approve/reject/permissionless timeout; same-block preflight and simulation, local signed timeout/retry evidence. |
| `FinancialClaimCards`, `financialClaims.ts` | Own global reward/compensation, project available/reserved/refundable; reward claim, budget close/refund, slash-credit claim. All are actual write selectors, locally integrated, not merely buttons. |
| Project/creator/contributor views | Public live review lifecycle/budget summaries; role-gated creator and reviewer actions; contributor permissions remain escrow rules, no invented reviewer voting rights. |
| Demo/research pages | Simulated data/wallet state, not Phase3 on-chain acceptance. |

Writes recheck selected provider/account/chain/session, fresh authoritative snapshot and typed action identity; simulate before write; wait/recheck canonical receipt then refresh. Exact six-decimal BigInt parser prevents rounding. Mounted operation guard serializes writes; it is not persistent across unmount. Financial globals are not falsely attributed to one project. No claim of full real-wallet integration acceptance.

## 8. Test state

**Fresh audit runs:** [Foundry log](evidence/phase3-current-state-2026-10-08/forge.txt): **130 PASS, 0 fail, 0 skip, 13 suites**. Phase3-specific: **87 direct tests in seven Staking/Coordinator suites**, plus **1 D2OfflinePreparation guard rehearsal =88**. Remaining42 tests cover Registry/deployment/escrow regressions. Test counts are functions, not fuzz iterations or coverage percentages. Config: fuzz512, invariant256 runs/depth64. Direct phase3 invariants: stake conservation; integrated reward conservation/consent/locks.

[Fresh frontend subset](evidence/phase3-current-state-2026-10-08/frontend-phase3.txt): **251 PASS in14 files**, selected explicitly: reviewerModel/reviewerConfig/reviewerGateway, reviewModel/reviewGateway/reviewDiscovery/reviewDecision/reviewTimeout, r4Migration; ReviewCards/ReviewLifecycle/ReviewTimeoutCard/ReviewerStakingCards.precision; SepoliaReviewerPage. Financial claim assertions are embedded in gateway/lifecycle suites. This excludes general wallet/create/escrow suites; their shared coverage is additional, not added to this subtotal. Prior latest full frontend regression:612 PASS in58 files; not rerun wholesale here.

[Fresh indexer](evidence/phase3-current-state-2026-10-08/indexer.txt): **7 PASS**, two files. One R4 namespace-isolation scenario explicitly protects deployment separation; the rest protect shared replay/dedup/cursor/reorg behavior. **Zero Coordinator/Staking projection tests**, because that implementation is absent.

Important tested cases: deposit/withdraw boundaries and pending reservations; collateral reuse/cap; unauthorized/self-address candidates; stale nonce/attempt; accept-first vs withdrawal-first; cancel/accept ordering; D−1/D/D+1 decision/timeout exclusivity; approved/rejected rewards; two attempts/milestones; old-timeout replay and direct-escrow reconciliation; underfunded registration/activation enrollment; malicious/no-op/fee-like token transfers, callback reentrancy and atomic rollback; payout failure restoring credit; separate refund/slash/reward liabilities; canonical receipts and session/account changes; amount precision errors blocked before wallet requests.

Historical browser/integration evidence inspected: frontend Steps1–5 and final review. Final-review Anvil success/financial flow records15 browser transactions; timeout/retry/terminal-claims flow records13 receipts. Step5's15 transactions overlap the later final-review flow and are not summed as unique coverage. Final-review viewport evidence reports16 state checks +4 reloads. Prior production release118 smoke checks,80 draft checks and8 D2 readback checks are production regression evidence, not251 new Phase3 cases or real-extension tests. No fresh browser writes were run in this audit.

Gaps: complete reviewer-event projection/replay/orphan rollback tests; durable cross-route transaction recovery; full real-wallet pending race; public actual48h withdrawal and public timeout/retry/slash/compensation acceptance. Current invariant handler scope remains bounded (one reviewer/six one-milestone projects for Coordinator, three-wallet staking handler), not exhaustive arbitrary-participant proof. Exact live timestamp inclusion cannot be guaranteed. Full screen-reader and Phase3 cold/warm/preflight request budgets remain unproven. No new static security analyzer was installed/run.

## 9. Live Sepolia checkpoint

Fresh [pinned readback](evidence/phase3-current-state-2026-10-08/live-d2-readonly.json), observed **2026-10-08T06:58:52.813Z**, chain11155111, **block11868519**, hash `0x1f5bb2c280de5cbb614e2511f110955cfdd18c11c37eecdcd8ddbab70750ce60`. Final block-hash recheck matched. RPC transcript is archived; copied existing script rejects state-changing RPC methods. Primary PublicNode worked; no fallback exercised.

Deployment addresses are listed in section6 and `frontend/src/blockchain/phase3Deployment.json`; active Registry deployed block11852376 and Coordinator/Staking11852524. Historical old Registry `0xD41e0f22C003F6df0F6ff6A69b279A6d29dc2c3e`, Coordinator `0x3Af777bfC0679574Ce946BE46b2a2b4464cEE2BF`, Staking `0x6308117261a2c2fe9229d5203a186a8dd1f70926` must not be mixed with current config.

D2 project ID `0x5f738245f07113f5646582c9f56386390176bb6a7512b70395c5e0a05810be38`; escrow `0xbAbc80760486Bd170580Cedb21E36883d338ee43`; creator `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce`; actual assigned reviewer **`0x87Dd4D01056B295dEAe4396d8A7603175361A270`**.

| Live item | Fresh value |
|---|---|
| Project / milestone / review | Completed(3) / Released(5) / DecidedApprove(2), attempt1 |
| Creator allocation credit / escrow token balance | 1 /1 mUSDC, not withdrawn |
| Reviewer principal / available / locked / pending / active | 100 /100 /0 /0 /0 |
| Reviewer global reward credit | 10 mUSDC, not claimed; global getter is not project payment history |
| D2 budget available / reserved / refundable / closed | 10 /0 /0 /false |
| Creator slash credit | 0 |
| Open proposal / review | both zero; retained proposal closed |
| Attempt2 | Absent, no lock |

[Fresh acceptance receipt reconciliation](evidence/phase3-current-state-2026-10-08/acceptance-reconciliation.json): supplied tx `0xabcceb6ecd2fdac24090278ec47428cb34846b1dad39ef32a712ed14cc3a92e5` succeeded at **block11862579**, canonical hash verified. `StakeLocked` emitted by current Staking and `ReviewAccepted` by current Coordinator both bind review ID `0xb39cadeebf51ec4b823f60b4896bd83410956db994405c4eaa3aca9811496088` to **0x87Dd…A270**, bond100 and D2 attempt1. Sender is that same reviewer. Literal outer receipt target is `0xdb9b1e94b5b69df7e401ddbede43491141047db3`; do not claim outer target equals Coordinator. Internal event emitters plus current assignment identify actual protocol effect; this audit does not independently audit the outer wallet execution contract.

The supplied `0xA52992d10d8E9a6bb0689109E953F0BAb98CBF69` is identified as the legacy reviewer in master context and prior preflights. It is **not the assigned reviewer for this supplied acceptance tx/reviewId**. This is a checkpoint input discrepancy, not a different inferred current D2 review.

Finalization tx `0x86ed6054ba96348391b7820833d771dae3e264853eae4040da13e7f9005cc601` is included in the fresh readback. These observations prove real enrollment, funded reward economics, acceptance collateral, successful review/bond settlement and escrow release. They do not prove reward payout, unused-budget refund, stake withdrawal, slashing or every live acceptance row. Current creator next-action model recommends withdrawal1; no action was performed.

D1 terminology: the older acceptance preparation uses D1/D2 as first/second review deadlines in the separate timeout fixture. Old Project D is historical/superseded; Project D2 is the remediated success fixture. No distinct accepted current “Project D1” was established. Preserve these distinctions.

## 10. Security/invariant status

| Risk | Current protection / residual |
|---|---|
| Self-assignment | Creator address and protocol/escrow addresses rejected; secondary-wallet ownership/collusion/Sybil not detected. Accepted design limitation. |
| Stake-lock bypass / repeated acceptance | Coordinator-only staking lock; minimum, available excluding pending/locked, cap4, unique ID and fresh acceptance; tested. |
| Double reward / slash / release | Permanent terminal records, Accepted-only settlement, zero-first own pull credits and guards; replay/order tests. |
| Reservation/underfunding | Full exact prefund, available→reserved→credit or available; custody backs all buckets. No proposal on insufficient budget; activation enrollment fail-closed. |
| Active-count corruption | One100 bond per accepted review, increment/decrement with terminal lock; invariant and cross-project/retry tests. |
| Stale assignment | Nonce, latest open proposal, immutable evidence/criteria/deadline/attempt and live escrow identity/state checked. |
| Reentrancy / authorization | Guards on economic mutations, CEI, immutable bindings, no privileged admin or generic target execution. Exact supported-token deltas; rollback tests. Malicious dishonest balanceOf is outside supported asset model. |
| State ordering / slash-release race | Decisions≤deadline, timeout>deadline, downstream postconditions, atomic cross-contract rollback, one terminal outcome; direct escrow timeout reconciled without mutating retry. |
| Browser transaction ambiguity | Mounted guard and receipt-only recheck; full reload loses context. Accepted limitation, remains work for durable recovery. |
| Reorg/history | Authoritative same-block reads/hash checks; discovery reset and indexer halt. No complete reviewer projection/automatic rollback yet. |

Staking: available=principal−locked−pending; locked=active×100; active≤4; custody≥totalPrincipal+totalSlashCredit. Coordinator custody≥totalAvailable+totalReserved+totalRefundable+totalRewardCredit. Donations may make inequalities strict and do not create claim rights. No claims of real-value economic security: faucet token, creator-selected reviewer, objective non-action rather than work-quality proof. Immutable contracts have no rescue for code bugs. Core security report and fresh tests substantiate protections but are not formal verification.

## 11. Phase 3 completion estimate

Scope is not a frozen weighted acceptance denominator: old roadmap includes profiles/notifications, detailed v1 design excludes several broader features. Accordingly ranges are more defensible than a precise score.

| Area | Bounded estimate | Functional basis |
|---|---|---|
| Contracts | 95–100% | Frozen v1 economics/state/access/claims and enrollment remediation implemented/tested/deployed; remaining live gates don't imply missing selectors. |
| Frontend | 85–95% | Core live reads/writes implemented; financial history, durable recovery and actual-extension validation remain. |
| Indexer/data | 40–55% | Shared Registry/escrow infrastructure and bounded browser discovery exist; reviewer-specific projection/history absent. |
| Tests | 85–95% | Broad unit/fuzz/invariant/component/local browser coverage; new history and recovery scenarios missing. |
| Live Sepolia acceptance | 60–75% | Canonical D2 success proven; payout/withdrawal and genuine-time timeout/retry negative economics still unproven. |
| Documentation | 75–85% | Detailed design/ADR/matrices/security/live evidence, but stale checkpoints require reconciliation. |
| **Overall frozen-core continuation scope** | **80–90% (planning midpoint85%)** | Contracts30%, frontend25%, data10%, tests15%, live15%, docs5% weighted ranges yield about80–90%; weights are explicit planning judgment, not measured acceptance coverage. |

Broader historical Phase3 including profiles, declarations and notifications is approximately70–80%; do not inflate core implementation into complete acceptance of that broader scope.

Documentation mapping: architecture/design in ADR and PHASE3_REVIEWER_SYSTEM_DESIGN; contract details in REVIEWERSTAKING_IMPLEMENTATION and REVIEWCOORDINATOR_IMPLEMENTATION; FE Steps1–5/design/matrix/final review; security in CORE_SECURITY_REVIEW; deployment/gates in SEPOLIA_GATE1–4, ACCEPTANCE_PREPARATION/MATRIX; remediation in SECURE_REDEPLOYMENT_PLAN and R2–R4/D2 evidence; current production in release reports. ROADMAP says Phase3 not started; master context still has old HOLD/address tables; D2 plan still has publication/signature blockers; Step5/final-review/matrix retain old not-started/enrollment gaps. These are historical snapshots superseded by current source, tests, receipts and production acceptance. They were not rewritten in this read-only reconstruction.

## 12. Remaining Phase 3 roadmap

1. **D2 financial acceptance follow-up:** prepare fresh read-only preflights for creator withdrawal1, reviewer reward claim10, permissionless budget close and creator unused-budget refund10. Existing implementation; future public writes require separate authorization. Keep each ledger/receipt/token delta distinct.
2. **D3 reviewer event history/data implementation:** next concrete code unit specified below; no new contracts required.
3. **Separate public timeout/retry/withdrawal acceptance fixture:** real48h periods, two accepted timeouts, objective slash credits/claims, contributor refund, unused budget refund, and request/cancel/re-request/matured withdrawal. Reuse existing policy; never advance public time or repurpose completed D2. Prior preparation's TierB/Gate5 is not proven complete here.
4. **Real MetaMask public-origin acceptance and recovery verification:** actual extension connection/account/network/signature/pending/readback; keep injected-wallet results separately labeled. Durable reviewer tx journal can be scoped as a subsequent implementation if desired; original FR04 limitation is not silently revoked.
5. **Acceptance/documentation reconciliation:** update current status pointers and matrix only against real receipts/test evidence, while preserving historical plans. Decide whether broader roadmap profiles/declarations/notifications belong to Phase3 exit or a later explicit scope.

No production redeployment, Phase1/2 reopening, new contract economics, or subjective slashing is on this audit's immediate continuation path.

## 13. Recommended NEXT TASK

**NEXT TASK: D3 — Canonical reviewer event history and financial attribution**

**Goal:** finish the identifiable basic-history/claim-breakdown gap without inventing accounting from global balances. Supply complete scoped Coordinator/Staking event history and clear project review outcomes; current verified getters remain authoritative for permission, balance and writes.

**Current dependencies:** active deployment manifest/blocks, compiled-compatible ABIs, Registry/escrow mapping, review/proposal IDs, existing atomic SQLite replay/cursor checks and public static-snapshot architecture. Completed D2 offers a read-only acceptance fixture; historical deployments require separate namespaces. D2 payouts need not be forced merely to develop this feature.

**Implementation required:** extend local event ingestion/schema to Coordinator and Staking; namespace chain+Registry+Coordinator+Staking/policy; preserve blockHash/txHash/logIndex/emitter and deterministic joins reviewId→project/attempt/reviewer; ingest proposal closure, decision/settlement, stake lock/release/slash and global payout events. Provide replayable outcome/credit history and scoped bounded snapshot/API consumption consistent with existing public architecture. Halt on inconsistent/orphan cursor and document deterministic fresh-database rebuild; do not silently retain orphan events. Hydrate bounded frontend history with cutoff/incomplete/source labels and live-read reconciliation. No compulsory hosted service or contract deployment.

RewardPaid/SlashCreditClaimed are global wallet payouts: show global payout history separately. Project credited totals can come from ReviewSettled; **do not manufacture per-project paid allocations** when the claim event contains no project allocation. Stake deposits/withdrawals are also wallet-global. No quality/reputation score implied by an approved outcome.

**Tests required:** source identity and equal-ID deployment isolation; duplicate/order/page replay; event joins for two projects/two attempts; cancel/expiry; approve and reject reward credit; timeout zero reward/slash/release; global claim after multi-project earnings without false attribution; atomic failed page/cursor; orphan hash halt/rebuild; fresh vs incomplete cutoff; frontend bounded pagination and unknown-not-zero; live getters remain sole action authority; Phase1/2 and existing Phase3 regressions.

**Live acceptance required:** read-only replay of canonical D2 acceptance/settlement from configured deployment block; compare assignment, attempt/outcome,100 lock/release and10 credited reward to pinned current reads/receipts. Report payout history absent until observed; preserve current reward10, budget10/0, stake100/0, active0 and Released. Public production reads may validate display later; no deployment/signature/public write implicitly authorized by this recommendation.

**Completion condition:** deterministic independently reproducible reviewer history with canonical identifiers/cutoffs, tested namespace/reorg safeguards, correct global-vs-project financial attribution, bounded frontend consumption and regression PASS; updated acceptance evidence states precisely which public gates remain. **Not implemented in this prompt.**
