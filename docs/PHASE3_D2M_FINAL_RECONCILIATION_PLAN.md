# D2-M final reconciliation plan

Prepared 2026-10-11. Read-only plan READY. Timeout #2, final claims and Phase 3 acceptance remain PENDING. D2-M frozen; no close, claim, withdrawal, refund or timeout is authorized here.

```sh
# Run from frontend, now or after later transactions:
bun scripts/d2m-reconcile-readonly.mjs
```

[Live accounting evidence](evidence/phase3-waiting-window-2026-10-11/reconciliation-before.json) proves **total contributed = 1 raw = 0.000001 mUSDC**, funding goal = 1, one milestone allocation = 1. Creator's contribution mapping = total contributed, so Creator is also the sole contributor; this conclusion comes from current accounting, not an incomplete historical scan. All amounts below use integer raw units unless marked mUSDC.

## Separate ledgers

| Ledger | Before timeout #2 | Conditional receipt state |
| --- | --- | --- |
| Escrow custody | 1 | 1 |
| Contributed / credited / withdrawn / refunded | 1 / 0 / 0 / 0 | unchanged |
| Creator milestone withdrawable | 0 | 0 |
| RefundPool / remaining pool / remaining principal | 0 / 0 / 0 | 1 / 1 / 1 |
| Staking custody | 110 mUSDC | 110 mUSDC |
| Reviewer principal / locked / available | 100 / 100 / 0 | 90 / 0 / 90 |
| Creator slash credit | 10 | 20 |
| Coordinator reviewer budget custody | 20 | 20 |
| Project budget available / reserved / refundable | 10 / 10 / 0 | 20 / 0 / 0 |
| Coordinator project.closed | false | false |
| Reviewer reward | 0 | 0 |

These are conditional expectations from matched deployed source and present state, not already observed results. Review any intervening action before using them.

## Refund and permanent earnings

Let C = totalContributed, E = totalReleaseCredited, W = totalCreatorWithdrawn, F = totalRefunded. **E is permanently earned** by finalized milestones, even when Creator has not withdrawn yet. Later Refundable state initializes refundPool R = C−E, remainingRefundPool R and remainingRefundPrincipal C. It never restores E to contributors. Earned liability creatorWithdrawable = E−W. Escrow balance = C−W−F = creatorWithdrawable + (R−F) once Refundable (absent token donations).

For contributor principal p, unclaimed mapping, current remaining pool r and remaining contributed principal c:

- if p == c: amount = r (last claimant receives all remaining dust);
- otherwise: amount = floor(r × p / c), using current remaining quantities;
- then remaining pool -= amount, remaining principal -= p, totalRefunded += amount, refundClaimed[caller] = true, exact transfer to caller.

The pool is proportional to original contributions, including contributions supporting previously earned allocations; the refundable pool itself excludes those allocations. Earlier floors can change who gets dust; last claimant clears it. Never compute each claim independently from original R without sequentially updating remaining counters. For D2-M p=c=1 and R=1, sole contributor receives exactly 1 raw if later claimed. Preserve already-audited partial-release/late-failure regression coverage as D2-M alone has no earned allocation to demonstrate it.

## Exact reads and equations

At one canonical block read all escrow fields C,E,W,F, creatorWithdrawable, refundPool/remaining counters, projectState/currentMilestoneId/milestoneCount; each `getMilestone(i)` allocation/state/hash/deadline/count; known contributors' contributions/refundClaimed and balances. Confirm sum allocations matches fundingGoal. If contributor list is unknown, derive it from canonical ContributionReceived logs with complete coverage before claiming full reconciliation; do not present a partial indexer list as complete.

Read Staking principal/locked/available/pending/active/locks/slashCredit and global totalPrincipal/totalSlashCredit; Coordinator getProject, rewardCredit, global totalAvailable/Reserved/Refundable/RewardCredit; MockUSDC balances for all custody contracts and actors. Read actual receipt/event deltas for each later claim. Global credits can include other projects; use per-review settlement events to attribute origins and report global claim totals separately.

Required invariants:

- Staking balance = totalPrincipal + totalSlashCredit; timeout moves 10 mUSDC between these liabilities with no custody transfer. Reviewer available = principal−locked−pending.
- Coordinator balance = totalAvailable + totalReserved + totalRefundable + totalRewardCredit. Timeout restores reserved 10 to available; no reviewer reward is created.
- Escrow C = E + refundPool in terminal failure; remainingRefundPool + totalRefunded = refundPool; creatorWithdrawable + W = E. All balances nonnegative.
- Each claim is once-only; no reviewer reward on inactivity; no duplicate review settlement; failed attempt 2 leaves rejection count 2, Failed milestone, Refundable project and no retry.
- Check exact ERC20 transfer deltas and custody decrease for later payouts; never conflate slash compensation, unused review budget and contributor refund, even though Creator receives all three in this fixture.
- Recognized excess custody from donations is an explicit residual, not spendable protocol credit. Unexplained residuals fail acceptance.

## Later live actions, separately authorized

After actual timeout receipt verification, `closeProjectBudget(projectId)` is a separate permissionless transaction: requires terminal escrow, no open proposal/review and reserved=0; moves available 20 to refundable 20, closes the Coordinator budget, with no transfer. Creator may then `claimProjectRefund(projectId)` for 20 mUSDC. Creator may `claimSlashCredit()` for cumulative 20 mUSDC from Staking. The sole contributor may `claimRefund()` for 1 raw from Escrow. Each claim needs fresh state, simulation, manual authorization and its own receipt verification; none runs now. Budget closure/claims are distinct from proving core timeout recoverability. The final acceptance scope must explicitly state whether actual payouts or only claimability have been verified.

Reviewer stake withdrawal is optional later housekeeping: 90 available can be requested, then withdrawn after deployed 48-hour delay; it is not a timeout effect or a requirement implied by this waiting-window task. No top-up or new attempt is allowed after terminal attempt 2.
