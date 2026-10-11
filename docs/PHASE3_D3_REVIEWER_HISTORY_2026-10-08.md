# PHASE 3 — D3 RESULT

**Status: PASS — implemented and verified locally; not deployed.**

## 1. D3 objective

Implement canonical reviewer event history and financial attribution using deployed Phase3 events. Preserve existing transaction buttons, live balance authority and Phase1/2 semantics. No Solidity changes, signatures, blockchain transactions, deployment, commit or push. Existing unrelated dirty worktree changes were preserved.

D3 answers review-specific assignment/acceptance/decision, reservation/credit, bond lock/release and objective slash attribution. Wallet deposits, withdrawals and aggregate claims remain explicitly wallet-wide. There is no deployed reviewer-profile enrollment event: `ProjectRegistered` is creator/project enrollment; `ReviewerStaked` records principal deposit, not an invented personal registration timestamp.

## 2. Architecture

Canonical finalized events → existing Bun/SQLite page ingestion → shared deterministic normalization/join → stored reviewer history → bounded local query or verified public static snapshot → read-only reviewer dashboard panel.

Current financial balances, active review count, eligibility and transaction permissions still come from `ReviewerGateway`/contract getters. History totals explain past events only. The D3 panel does not call a wallet, alter an action or feed history amounts into preflight.

This follows the existing public architecture: live RPC for authority, a replay-verified static snapshot for indexed history. No continuously hosted indexer or backend is required. The local API is development tooling and is not embedded in public bundles.

## 3. Event mapping

All deployed Staking/Coordinator events were inspected before implementation. No `ReviewerEnrolled`, `RewardReserved`, `ReviewTimedOut` or active-count event was invented; categories below normalize existing events.

| Existing event | Normalized category / finance | Identity reconstruction |
|---|---|---|
| ReviewerStaked | STAKE_DEPOSITED, amount, principal in | reviewer; wallet-wide, no review/project |
| WithdrawalRequested | WITHDRAWAL_REQUESTED, amount reserved | reviewer; wallet-wide |
| WithdrawalCancelled | WITHDRAWAL_CANCELLED, amount unreserved | reviewer; wallet-wide |
| StakeWithdrawn | STAKE_WITHDRAWN, actual amount out | reviewer; wallet-wide |
| StakeLocked | STAKE_LOCKED, bond | reviewId/reviewer/beneficiary; join accepted review to project/milestone/attempt/escrow |
| StakeReleased | STAKE_RELEASED, releasedAmount | same review join; release is available collateral, not a token payout |
| StakeSlashed | SLASHED, slashAmount, principal reduction | same join; creator beneficiary retained, credit is not yet paid |
| SlashCreditClaimed | COMPENSATION_CLAIMED, amount | beneficiary wallet-wide; no fictional per-project claim allocation |
| ProjectRegistered | PROJECT_ENROLLED, funded budget | project/escrow/creator/policy; not personal reviewer enrollment |
| RewardFunded | BUDGET_FUNDED, amount | project creator; join ProjectRegistered for escrow |
| ReviewProposed | REWARD_RESERVED, policy reward10 | reviewer candidate/reviewId/proposalId/project/milestone/attempt; this one row also describes assignment invitation |
| ProposalClosed | REWARD_UNRESERVED, policy reward10 | proposal-specific candidate join, close reason Cancelled/Expired/Stale; no slash |
| ReviewAccepted | REVIEW_ACCEPTED | permanent assigned reviewer plus full review tuple |
| DecisionForwarded | REVIEW_DECIDED, approve/reject | accepted review join, rationale/event source; no duplicate reward amount |
| ReviewSettled | REWARD_EARNED on approve/reject; REVIEW_TIMED_OUT on timeout | accepted review join. rewardCredited is credited amount; timeout credit0 and derived rewardReturned10. Slash/release amounts counted only in Staking events |
| RewardPaid | REWARD_CLAIMED, actual amount | assignedReviewer, wallet-wide global payout |
| ProjectBudgetClosed | BUDGET_CLOSED, refundable amount | project/creator; closing is not payout |
| RewardRefunded | BUDGET_REFUNDED, actual amount | project/creator |

Active-count changes correspond to accepted and settled transitions, but current count is displayed from live state. Event order is canonical block/log order: real D2 StakeLocked precedes ReviewAccepted, and StakeReleased precedes DecisionForwarded/ReviewSettled. Joins use two passes, so same-transaction forward references are resolved without reordering provenance.

## 4. Indexer schema/projection

`frontend/src/indexer/reviewerStore.ts` adds `reviewer_meta`, `reviewer_logs`, `reviewer_history` and an account index to the existing database. Raw canonical event payloads are retained; normalized entries are materialized transactionally inside the existing page transaction. A failed join/provenance check rolls back raw rows, normalized rows and cursor together.

Reviewer namespace binds schema usage to chain, Registry, Coordinator, Staking, token, deployment block, policyHash and reward constant. `IndexStore` accepts an optional reviewer identity; legacy operation remains available. A database already advanced without reviewer history cannot be silently upgraded: replay into a new database. A reviewer-enabled database cannot be opened with missing/different reviewer identity.

`syncIndex` optionally reads reviewer events, includes them in canonical page ordering and existing per-log/end-block hash checks, and rejects a foreign source emitter. Existing Registry/escrow tables and cursor protections remain. New raw tables retain blockHash as well as txHash/logIndex.

Normalized rows include deterministic ID, original event, category, reviewer/beneficiary, optional proposal/review/project/escrow/milestone/attempt, explicit scope, token/decimals, amount/direction, chain/emitter, block/hash/tx/log, decision/outcome/closure information. Missing wallet-global review IDs are intentional and never guessed.

Local tooling: `INDEX_REVIEWER_HISTORY=1` enables verified active-stack history in existing `reindex-registry.ts` and `serve-indexer.ts`. It reads finalized blocks. `GET /api/indexer/reviewer-history?reviewer=<address>&start=0&limit=20` returns bounded rows and cutoff/hash/identity; invalid addresses/pages fail, maximum20 rows. Production JavaScript contains no localhost API reference.

## 5. Financial attribution model

`frontend/src/blockchain/reviewerHistory.ts` is shared by SQLite, snapshot generation, tests and browser consumption. It derives canonical review IDs from the full chain/Coordinator/Registry/project/escrow/milestone/attempt domain; checks policy and permanent accepted identity; joins proposal history by proposal ID so canceled/replaced candidates are not overwritten.

Project reward credits come only from ReviewSettled and remain attributable to originating review/project/milestone. DecisionForwarded does not add reward again. Timeout produces credit0, reservation returned10, and separate slash/release rows. Reservation is not earnings; release is not withdrawal; close is not refund payment.

RewardPaid is a global own-credit payout with no project/review allocation in its ABI. Deposits, stake withdrawals and compensation claims are also wallet-wide. Even with multiple credited projects, no FIFO or other fictitious allocation is imposed. Global claim totals can be shown beside project earned credits without asserting which project's funds a payout consumed.

History totals sum canonical own deposited/withdrawn/earned/claimed/slashed events and completed decisions. They are cutoff-scoped, not current available/locked/claimable balances. Reviewer filtering excludes another reviewer's task rows even when the current wallet is the creator beneficiary; beneficiary-only project/global-credit events remain accessible to that owner. Beneficiary attribution is retained in stored rows for tracing.

## 6. Frontend integration

`ReviewerHistoryPanel` adds one read-only section to `/sepolia/reviewer`; the dashboard was not redesigned. It renders chronological event rows, exact six-decimal BigInt amounts, project links, milestone/attempt/review ID, transaction references and block/log provenance. It labels wallet-wide events, source/cutoff, and post-cutoff incompleteness. Twenty rows per UI page.

`reviewerHistoryGateway.ts` fetches the real indexed static snapshot, enforces an8MB response bound, verifies its build-time digest and namespace, validates/replays raw events and confirms the cutoff block hash and current immutable policy against the configured RPC chain. There are no fabricated/mock fallback rows. Failure/empty/loading states differ. History failure does not disable otherwise verified existing staking/claim actions.

Account changes immediately gate the old account's result, abort prior loads and ignore late responses. A refresh/browser restart fetches the same pinned source and reconstructs deterministic rows; it does not depend on React transaction history or browser-stored financial state. Actual extension acceptance was not attempted.

## 7. Deduplication strategy

One emitted event → one semantic history entry, identified by `chainId:lowercase(txHash):logIndex` inside the deployment namespace. Identical event replay is idempotent; conflicting provenance/payload or block-log position fails closed. Sorting is block then global logIndex, including multiple events in a single transaction.

Known malformed event data fails instead of silently disappearing. Unknown topics are retained as raw input but do not invent financial rows. Foreign emitter, wrong review-ID domain, assignment conflict, duplicate accepted/terminal economic transitions and mismatched block hashes are rejected. A decision/settlement/staking release cannot create duplicate reward/slash totals across categories.

## 8. Reload/reindex strategy

`bun run history:reviewer` performs allowlisted read-only finalized public RPC replay into an isolated in-memory instance of the existing indexer, validates deployment bindings and Registry forward/reverse project joins, independently rebuilds the normalized rows, and exports:

- `frontend/public/historical/reviewer-sepolia-v1.json` — real raw events, block hashes, identity/cutoff.
- `frontend/src/blockchain/reviewerHistoryPin.json` — source path, integrity digest and identity.

`bun run history:reviewer:verify` independently re-fetches the same finalized range from RPC and compares canonical raw events and reconstructed history. It does not update the snapshot. The exporter deliberately does not persist its reviewer-only scan into a full Registry/escrow database.

The regular existing indexer retains full Registry/escrow plus reviewer data in a separate D3-enabled SQLite database. Restart resumes the same cursor; duplicate pages are idempotent. Materialized history corruption can be rebuilt transactionally from retained valid raw events. Corrupt raw inputs fail; recover by independent chain replay into a new database. Existing reorg policy remains halt/replay, not automatic orphan rollback. Never delete useful historical evidence or reuse a database across deployments.

## 9. D2 reconstruction evidence

[Snapshot generation](evidence/phase3-d3-2026-10-08/replay-generate.txt) and [independent RPC reindex](evidence/phase3-d3-2026-10-08/replay-verify.txt) PASS: finalized cutoff **11868544**, hash `0x08c21aecba65008c84d5a6c1b6421bac69b59ebf3cc28949e7a41200213a426f`, nine events/nine normalized rows;119 read RPC requests each. Snapshot7383 bytes; pin digest `0x302fe2604c2f35e7a03b0ad0e2546655f6c46b113d1a2334850763266c46c9f2`.

Actual reviewer **`0x87Dd4D01056B295dEAe4396d8A7603175361A270`**, project `0x5f738245f07113f5646582c9f56386390176bb6a7512b70395c5e0a05810be38`, review `0xb39cadeebf51ec4b823f60b4896bd83410956db994405c4eaa3aca9811496088`, milestone0/attempt1. The legacy `0xA529…BF69` has zero rows for this deployment.

| Block / tx / logs | Reconstructed activity |
|---|---|
| 11861021 / `0xa812804aa55be37cb825ce327965eee962c46844f82605413dfb2fb7ac84fa7e` /51,52 | RewardFunded20 and ProjectRegistered, creator/project-scoped |
| 11862274 / `0x4128f814834e51dfac9939db0f4bf4ae71712351f1a09fa0ee99011085d15f08` /11 | Reviewer deposited100 |
| 11862503 / `0x863c74a7e180af6423bf646d3f97af0b34257b695b452a2de6456a88400283bf` /56 | Named invitation, reward reservation10 |
| 11862579 / `0xabcceb6ecd2fdac24090278ec47428cb34846b1dad39ef32a712ed14cc3a92e5` /37,38 | StakeLocked100, ReviewAccepted |
| 11865614 / `0xd0bc032c6b155ce6ee70102403335d42638e51b44e05b77d2cf0faa998790424` /11,12,13 | StakeReleased100, approve DecisionForwarded, ReviewSettled reward10 |

Seven rows belong to the reviewer; creator enrollment/funding rows remain project/creator-scoped. No RewardPaid is observed, so claimed-history total0 does not pretend reward credit was paid.

[Fresh live readback](evidence/phase3-d3-2026-10-08/live-d2-readonly.json): **2026-10-08T07:29:02.595Z**, block**11868668**, hash `0xa87929bb2d5b5bfc9828bc476f8de44f36528947ed2504a4a7e4f7919cb5b922`, canonical recheck PASS. D2 Completed/Released; creator credit1, reviewer credit10, budget10available/0reserved/notclosed, reviewer principal/available100, locked/pending0, active0. These current values come from getters, not historical sums.

[D2 reconciliation](evidence/phase3-d3-2026-10-08/d2-reconstruction.json) passes all18 checks joining accepted tx, reviewer/review/project/milestone, reservation10, lock/release100, approved outcome, earned10 and live state. No D2 mutation.

[Full local indexer replay](evidence/phase3-d3-2026-10-08/local-indexer-live-replay.txt) indexed one Registry project, six escrow activity rows and nine reviewer events together. [Separate-process database restart](evidence/phase3-d3-2026-10-08/database-restart.json) reproduced identical reviewer history and preserved Registry/escrow tables/cursor. [Local API](evidence/phase3-d3-2026-10-08/api.json) passed pagination, cutoff provenance, legacy isolation and invalid-input bounds.

[Local browser](evidence/phase3-d3-2026-10-08/browser.json) with simulated read-only provider:375px and1440px each passed actual D2 history, hard reload with identical IDs, and legacy reviewer isolation; no page errors, forbidden RPC or horizontal overflow. This is local-build read-only browser verification, not actual MetaMask or production deployment acceptance.

## 10. Tests

Final evidence is in [the D3 evidence directory](evidence/phase3-d3-2026-10-08/).

- Foundry: **130 PASS /0 fail/0 skip**,13 suites; includes87 direct Phase3 core tests plus1 D2 rehearsal =88 Phase3 tests. Contracts unchanged.
- Frontend: **634 PASS**,61 files; **22 new D3 tests** across shared projection, gateway and panel. Full existing regression included.
- Indexer: **25 PASS**,3 files: existing7 +18 focused D3 cases. Includes replay/dedup/log ordering, multiple reviews/projects/milestones/attempts, lock/release, credited vs globally claimed reward, timeout/slash, canceled/expired proposal, namespace/account isolation, duplicate economic transition, corrupted materialization/raw recovery, foreign/unknown/malformed events and reorg halt.
- TypeScript/lint: PASS (`tsc --noEmit`; repository has no separate ESLint command). D3 exporter/reindex/API script typecheck also PASS.
- Build and public-runtime: PASS. Both historical snapshots/pins shipped; no local API/Anvil/server code. Existing main-bundle-size warning remains.
- Read-only finalized reindex, separate-process SQLite restart, local API and mobile/desktop browser checks: PASS.

Initial validation failures are retained: incomplete local Bun assertion declarations were extended to actual used assertion methods; a source callback/type and API path typo were corrected; the D2 test's assumed log order was corrected against real emitted order; an existing account-refresh test now scopes its alert to the current-account error, since history has independent availability. The root-directory script typecheck invocation was corrected to frontend dependency resolution. The final browser exposed PublicNode pruned historical contract state: cutoff block/log verification still worked, but `policyHash()` at the old block failed. The reader/exporter now verify immutable policy/bindings from current chain state while keeping historical event/block verification at the exact cutoff; a regression test prevents an archive-state requirement. Failed browser evidence is retained. No failing test was removed or weakened to conceal an implementation defect. Repository-wide `git diff --check` still reports pre-existing trailing whitespace in MilestoneTimeline, ActivityPage, DashboardPage, FounderDashboardPage and ProjectDetailPage; these files match the pre-D3 hashes and were preserved. D3-scoped diff checks pass.

## 11. Security/accounting invariants

- One event identity is counted once; conflicting replay fails and page/cursor remain atomic.
- Accepted identity and review-ID domain separate projects, milestones, attempts, chains and deployments; reproposed candidate history remains proposal-specific.
- Reward credit is counted only in settlement; slash/release only in their staking events; global claim is not another earning.
- Exact unsigned integers/BigInt formatting; no negative impossible amount, float rounding or unknown-to-zero fallback.
- Reviewer rows cannot leak to another account, including a creator who is merely a lock/slash beneficiary.
- Projection never authorizes transactions or computes current spendable/locked/claimable state. History failure and stale cutoff cannot grant permissions.
- Snapshot response is bounded and pinned; identity, known ABI decoding, event hash provenance, cutoff/policy/chain are checked. Canonical ingestion preserves existing reorg fail-closed behavior.
- New history/export/API code contains no signer or state-changing selector. Existing financial transaction flows remain behaviorally unchanged.
- [Contract preservation](evidence/phase3-d3-2026-10-08/contract-preservation.json): all25 contract source/test files match the pre-D3 audit hashes.

## 12. Limitations

- Snapshot is complete only through its stated finalized cutoff. New events require regenerate, independently verify, build and a separately authorized future deployment. UI makes this partial-after-cutoff state explicit.
- RewardPaid/deposit/withdrawal/compensation claims cannot be uniquely allocated to a review from this ABI. They remain wallet-global; review-specific earned/reserved/locked/released/slashed events are fully attributed. No contract change is needed to represent the actual available information honestly.
- No personal reviewer enrollment/profile event, reputation proof, notification service or subjective quality interpretation was added.
- Reorg handling still halts/rebuilds. Materialization rebuild trusts previously verified raw logs; compromised raw inputs require fresh chain replay. RPC authenticity/finality assumptions remain those of the existing indexer.
- Current SQLite materialization rebuilds reviewer projection per page. This is a simple deterministic bounded learning deployment, not a large-scale performance claim; browser snapshot limit20000 events/8MB and UI/API page20 are enforced.
- Reviewer transaction hash/history persistence across route unmount remains the accepted earlier limitation; D3 canonical event history is independent and survives reload. D3 does not repair ambiguous pending-wallet sends.
- Real MetaMask, live payouts/matured withdrawal/timeout-retry acceptance and production publishing remain outside this task. Production is unchanged.

## 13. Final PASS/FAIL decision

**D3 = PASS.** A–M are satisfied for reconstructible deployed event scope: real canonical events, deterministic ID/replay, strict reviewer isolation, complete review-specific financial/project/milestone joins, D2 reconstruction and10 reward/100 lock-release, reproducible reload/indexer restart/reindex, integrated frontend, passing regressions and zero contract modification. Wallet-global events are explicitly scoped rather than falsely assigned a review.

Changes are left in the worktree; no commit/push. Main changes: shared history model/gateway/pin; optional SQLite reviewer projection and sync source; existing reindex/API tooling; read-only finalized snapshot exporter; actual public snapshot; reviewer dashboard panel; focused tests and minimal account-error assertion scoping; public-runtime D3 pin verification; this report/evidence. No unrelated worktree changes were reverted.

**Recommended next task: D2-L — Prepare financial payout acceptance for creator withdrawal, reviewer reward claim and unused-budget refund.** Existing mechanics are implemented. Prepare fresh read-only preflights and expected independent token/ledger deltas; public transactions require later explicit authorization. Do not start Phase4 or deploy production as part of D3.
