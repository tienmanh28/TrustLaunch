# D2-M timeout #2 verification template

Prepared 2026-10-11. Tool READY; actual timeout receipt and live result PENDING. No timeout hash exists in this preparation. No transaction is submitted by this verifier.

```sh
# From frontend; replace the placeholder only with the actual returned hash.
bun scripts/d2m-timeout2-verify.mjs --tx ACTUAL_TIMEOUT_TX_HASH
```

The verifier refuses an absent/malformed hash. It has already rejected the actual acceptance transaction as `Wrong timeout method/review`; this negative check is not a timeout receipt. [Tests](evidence/phase3-waiting-window-2026-10-11/tool-tests.txt) cover correct settlement, wrong route, deadline equality, changed snapshot, extra slash, payout and failed conservation.

Read sequence: validate chain 11155111; receipt success and canonical block; transaction sender/destination and zero value; exact inner Coordinator `settleTimeout(review2)` call; decode protocol logs using matched deployed ABIs; obtain pre-state at N−1, state at receipt N, and fresh state; verify artifact/source/runtime/bindings; derive expected result from actual pre-state; compare actual economics and lifecycle. It accepts direct Coordinator calls or the previously observed MetaMask `redeemDelegations` wrapper `0xdb9b1e94b5b69df7e401ddbede43491141047db3` with exactly one default-mode, zero-value execution into Coordinator. Unknown/batched wrappers stop verification. Timeout is permissionless; record the actual sender rather than demanding Reviewer B.

Expected receipt contains exactly five protocol events, from the correct addresses:

1. Escrow `MilestoneDecisionRecorded(0,false,2)`.
2. Escrow `ProjectMadeRefundable(ReviewerTimedOutTwice, actualRefundPool)`.
3. Staking `StakeSlashed(review2,ReviewerB,Creator,deployedSlash)`.
4. Staking `StakeReleased(review2,ReviewerB,bond−slash)`.
5. Coordinator `ReviewSettled(review2,ReviewerB,project,TimedOut,0,slash,bond−slash)`.

Wallet bookkeeping may accompany these; it is reported separately and never used as evidence of an escrow payout. Reject any additional protocol/token events, transfers, review creation, staking deposit, reward/compensation payout, milestone finalization or refund claim. Check principal/locked/active/compensation changes exactly once and deadline/evidence/criteria unchanged. Read cumulative reward/refund/withdrawal totals and token balances rather than assuming absence of transfers proves all economics.

The receipt timestamp must be **strictly greater than 1791849696**. Equality is FAIL. Query canonical `StakeSlashed` logs for this review from acceptance through fresh head; require exactly one, in the supplied transaction. Read settled review/lock state and run a second timeout **simulation only**, requiring the decoded `AlreadySettled` contract error. An RPC failure is not proof of a revert. Never send the repeated call.

## Evidence limits and stop rules

N−1/N state comparisons cannot isolate multiple mutations in one block. The tool rejects other transactions to protocol/token/the same wallet wrapper and other protocol logs in the receipt block. If another indirect, eventless mutation could affect these ledgers, obtain transaction-index state replay before signing off. Any concurrent mutation, missing archive state, pruned lifetime logs, unknown wrapper or code mismatch produces FAIL requiring an independently complete read/replay; do not substitute cached snapshots. The available public fallback may still lack archive history. Fresh state is reported separately; later legitimate claims can differ from receipt state and need their own reconciliation.

Conservation checked: Staking custody = totalPrincipal + totalSlashCredit; Coordinator custody = totalAvailable + totalReserved + totalRefundable + totalRewardCredit; Escrow custody = contributed − withdrawn − refunded; earned credit = creatorWithdrawable + totalCreatorWithdrawn. For this controlled fixture exact equality is required. Unexplained token donations must be documented as excess custody, not assigned as earnings/refunds.

## Report to complete after the real transaction

- Overall: PENDING
- Timeout tx / sender / outer and inner route: PENDING
- Receipt / canonical block / timestamp / gas used: PENDING
- Review ID: `0x5f59e83200efd9107c8b8dc042999c7688d608351234015dce906da363de8630`
- Deadline: 1791849696; timestamp > deadline: PENDING
- Decoded events and exact slash: PENDING
- Principal / locked / available / active, before → receipt → fresh: PENDING
- Creator compensation before → receipt → fresh: PENDING
- Review / lock / milestone / rejection count / project: PENDING
- Coordinator available / reserved / closed / refundable: PENDING
- Escrow refundPool / remaining pool / remaining principal / total refunded: PENDING
- No unexpected payout/reward/refund; exactly one slash; repeat simulation AlreadySettled: PENDING
- Custody and credit conservation: PENDING
- Verification transactions submitted: 0
- Live acceptance: PENDING until all actual evidence is recorded.
