# Phase 3 Step 2 — ReviewCoordinator implementation evidence

Ngày 2026-10-05 (Asia/Saigon). ReviewCoordinator IMPLEMENTED / LOCAL TESTS PASS. Frozen architecture preserved. This report records local implementation evidence, not Phase 3 public acceptance or an independent security audit. No deployment, network transactions, frontend changes, commit or push.

## Authoritative invitation correction

Proposal checks registered creator, valid candidate, empty project slot, current Submitted attempt/snapshot and admission timing. It reserves the fixed reward only. It does **not** query ReviewerStaking eligibility, principal, available stake, or capacity.

Acceptance checks the named current invitation, fresh snapshot, deadline and reward reservation, then calls the immutable child staking `lock` in the same transaction. That call reads current minimum principal, available collateral excluding pending withdrawal, and active count. A failed lock rolls back acceptance, preserving the open invitation and reward reservation.

`testInvitationIneligibleThenTopUpAndAccept`: proposal to unstaked reviewer succeeds; acceptance fails while ineligible; deposit before expiry; acceptance succeeds with one bond. `testWithdrawalAfterProposalRecheckedAtAcceptance`: eligible invitation followed by withdrawal request fails acceptance when available drops below the bond; cancelling withdrawal restores acceptance. Capacity-full and insufficient available collateral from an existing lock similarly allow proposal and reject acceptance. No ReviewerStaking defect found; its source is unchanged.

## Implementation

[ReviewCoordinator](../contracts/src/ReviewCoordinator.sol) creates its immutable staking child from the trusted Registry funding token, checks child bindings and exposes the frozen policy hash. Registration resolves forward/reverse Registry identity, immutable escrow roles/token and exact 48h terms, permits Funding-only enrollment, and atomically receives the exact full `2*n*10e6` reward budget.

One current proposal/accepted obligation per project; canonical review IDs separate chain/coordinator/Registry/project/escrow/milestone/attempt. Nonces increase per attempt; proposal history is events. Only current invitation IDs have a lookup entry, deleted upon closure or acceptance. `getProposal(projectId)` returns that project's latest record, including ID/open flag; accepted review snapshots remain permanently keyed by reviewId. No arrays or history scans in production mutations.

Decision forwarding is assigned-wallet-only, rationale-nonzero, at or before immutable deadline, against the exact live snapshot. Only approve/reject/timeout escrow selectors are called. Expected escrow post-state is checked; reward credit and staking release settle atomically. Pending and already externally processed timeout paths verify the frozen reachability table. An old timeout never forwards into a retry submission. Approved/Released count1 requires an authorized attempt2 approval record; the one-open-project rule normally prevents reaching that branch before old settlement.

Reward accounting uses project available/reserved/refundable plus wallet claimable and four global counters. Cancellation/expiry/timeout returns reserved reward to the project; approval/rejection credits the reviewer; terminal close moves unused available to creator refundable. Separate guarded pull claims verify exact custody debit and recipient credit. Donations remain surplus. All mutation paths are guarded; constructor bindings and policy have no setters, admin, pause, proxy, rescue or arbitrary execution. uint256 deadline arithmetic and the frozen uint64 epoch gate avoid relying on baseline timestamp casts. Phase 2 contracts/libraries and ReviewerStaking are byte-for-byte unchanged.

## Evidence mapping

| Frozen requirement group | Actual local evidence |
|---|---|
| U-C01..05; INT06 | Child/policy bindings, invalid constructor, unknown project, wrong escrow reviewer, reverse-binding fault, duplicate/failed/late registration, unsupported periods, extreme timestamp, unchanged baseline suite |
| U-C02; INT01..02 | Two-milestone full40 budget and sequential approvals; retry reject/approve and reject/reject; original contributor allocation and creator release remain separate from rewards |
| U-C06..12; INV-C1..3 | Invitations without collateral, top-up, current withdrawal/capacity recheck, caller/excluded candidates, occupied project slot, cancellation/re-proposal/stale nonce, acceptance/expiry equality and admission equality |
| U-C13..16; INV-V1..2 | Approve/reject1/reject2, wrong reviewer/zero rationale, deadline equality and late decision, downstream revert and impossible post-state atomic rollback |
| U-C17..23; INT03..04 | Gateway-first and direct-first timeout, retry with changed evidence before old settlement, missed retry terminal, attempt2 direct timeout, two timeout slashes and contributor refund, stale proposal expiry, terminal replay |
| U-C21; INV-V3 | Bounded randomized impossible state/count/project combinations reject; changed old deadline rejects both decision and timeout; retries preserve new evidence/deadline |
| U-C24..27; INV-R1..4 | Reward/refund pull failures restore credits, repeated reward claim fails, callback blocked, funding failure full refund, live/open close rejection, donations don't fund budgets |
| U-C28; INV-I2 / INV-G1 | Canonical indexed proposal/accept/decision/settlement event assertions; static immutable/narrow API and no-loop review |
| F03; I02; portions I03/I04 | Six-project handler with independent reward buckets, deposits/paid rewards/refunds, accepted lock records, fixed slash ledger and successful-path counters; both decisions and timeout orders seeded before random exploration |
| INV-S1..6 | Existing three-wallet staking model plus coordinator real-child locks/beneficiaries, current withdrawal requests and independent accepted/settled records |

The new coordinator invariant handler uses one shared reviewer across six projects; existing staking invariants cover three wallets and withdrawal completion. It verifies generated interleavings and independent liabilities, not an exhaustive proof of every state or every planned matrix permutation. Fault Registry/escrow fixtures deliberately substitute the trusted anchor locally to exercise defenses; an arbitrary matching ABI remains unsupported in production. Gas complexity is statically O(1); no comparative scale benchmark was run. Frontend, reorg handling, deployment identity against live chain, and all SEP rows remain NOT RUN / outside scope.

## Validation

Solidity 0.8.30, existing optimizer/config unchanged; local Forge 1.7.1. Reproducible full-suite seed `0x20261005`.

- `forge build --sizes`: PASS. Coordinator runtime 17,778 bytes, initcode 25,972 bytes; under EIP-170/EIP-3860 limits. Child staking runtime 5,941 bytes. Compiler timestamp lint is expected for frozen deadlines.
- New tests: 36 coordinator unit/integration, 11 token/security, 5 reachability/fault, 1 stateful invariant = 53 tests. Four new fuzz properties run 512 cases each. Coordinator invariant: 256 runs ×64 calls =16,384 generated calls, zero handler reverts; expected rejected protocol attempts are caught by the handler.
- Full contracts suite: 113 tests across12 suites, zero failures/skips, including all60 previous tests. Existing staking and escrow stateful invariants also pass.
- All six new Solidity files: `forge fmt --check` PASS. Repository-wide check still fails only on pre-existing `test/MilestoneEscrow.t.sol` formatting under Forge1.7.1, as documented in Step1. CI pins1.8.4; CI was not run in this task. Phase2 file preserved.
- Tracked diff whitespace check PASS; source scope verified. No ReviewerStaking, Phase2 contract/test/library, Foundry configuration or frontend edits.

Mock token capital has no real scarcity; creator selection permits secondary-wallet collusion. Token source trust remains necessary because dishonest balance queries can fake exact deltas. Immutable gateway bugs remain a custody/authority risk. These are frozen residual limitations, not new design contradictions.
