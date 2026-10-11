# D2-M timeout #2 preflight plan

Prepared 2026-10-11. READY as read-only tooling; live execution and Phase 3 acceptance remain PENDING. D2-M is frozen. This document authorizes no transaction.

Run from `frontend`:

```sh
bun scripts/d2m-timeout2-preflight.mjs
# At the later execution gate, use the actual intended sender:
bun scripts/d2m-timeout2-preflight.mjs --sender 0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce
```

The default simulation sender is Creator. `settleTimeout` is permissionless; this default does not select a signer or provide signing authorization. The script contains no wallet client, environment-key loading, send method or broadcast path. Its transport reuses the project's existing public Sepolia RPC pool and enforces a read-only method allowlist. Arguments outside the documented interface fail closed.

Canonical identities and full addresses are centralized in [read-only utilities](../frontend/scripts/d2m-timeout2-readonly.mjs). Project `0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840`; review `0x5f59e83200efd9107c8b8dc042999c7688d608351234015dce906da363de8630`; milestone ID 0; attempt 2. The exact call is **ReviewCoordinator `0x7526bDd1F33f98fb30FA60eaeA404A2023713555`.settleTimeout(reviewId)** with value 0. Never call the staking contract directly or substitute a proposal ID.

The script obtains fresh Sepolia chain ID 11155111 and latest block, pins every state read to that block, verifies canonical block hash, all contract runtime artifacts outside compiler-declared immutable slots, every artifact source digest, immutable Registry/Coordinator/Staking/Escrow/token bindings, token decimals and canonical review domain. Contract sources/artifacts must be built from the frozen audited implementation; any mismatch stops the gate. It reads reviewer principal, available/locked/pending stake, active reviews, lock identity/state, Creator compensation, reward credit, current proposal/review/project, milestone snapshot, all milestone allocations, total contributed/credited/withdrawn/refunded, refund counters, custody and global budget liabilities. A failed current read produces FAIL, never stale state.

**Authoritative deadline: 1791849696 = 2026-10-13 07:01:36 +07. Required timestamp > deadline.** Equality is invalid because deployed `ReviewCoordinator.settleTimeout` reverts on `block.timestamp <= r.snapshot.deadline`. The deadline comes from the accepted snapshot and is cross-checked against the authoritative checkpoint and escrow. `acceptReview` did not reset it. Host clock is irrelevant.

Before/equal deadline: validate state and accounting, print `NOT YET EXECUTABLE`, simulation NOT RUN, gas null, transactions 0, exit successfully. After deadline: only when the accepted attempt, matching Submitted milestone, count 1, active project, named reviewer, reserved reward and collateral are still consistent, run pinned `eth_call` simulation then pinned gas estimate. Any changed lifecycle requires reconciliation instead of forcing the expected path. A PASS is evidence for that block, not a durable permission to sign later. Re-run immediately before any separately authorized manual transaction.

## Derived transition

[Coordinator](../contracts/src/ReviewCoordinator.sol), [Staking](../contracts/src/ReviewerStaking.sol) and [Escrow](../contracts/src/MilestoneEscrow.sol) sources are matched to deployed runtime. Expected output is computed from current reads, not assigned as actual state:

| Ledger | Current checkpoint | Conditional result |
| --- | --- | --- |
| Reviewer principal | 100 mUSDC | principal − deployed inactivity slash = 90 |
| Locked / active | 100 / 1 | locked − bond = 0; active − 1 = 0 |
| Available | 0 | available + bond − slash = 90 |
| Creator compensation | 10 | credit + slash = 20 |
| Review / collateral lock | Accepted / Locked | TimedOut / Settled, timedOut true |
| Rejection count / milestone | 1 / Submitted | 2 / Failed |
| Escrow project | Active | Refundable |
| Coordinator budget available / reserved | 10 / 10 | 20 / 0 |
| Coordinator budget closed / refundable | false / 0 | false / 0, unchanged |
| Contributor refund pool | 0 | contributed − permanently credited = 1 raw |
| Reviewer reward, Creator release credit, payouts/refunds | 0 | unchanged |

Timeout releases the reward reservation into available budget. **Budget closure and budget-refund credit are separate later calls**, not automatic timeout effects. Slash creates a pull credit inside staking; it does not transfer tokens to Creator. No reward or escrow payout occurs. Custody is conserved.

Evidence: [initial live preflight](evidence/phase3-waiting-window-2026-10-11/preflight-before.json), [acceptance verification](PHASE3_D2M_ATTEMPT2_ACCEPTREVIEW_2026-10-11.md). Pre-deadline simulation has deliberately not run. Local rehearsal is separate from live execution. Future unsigned gas amount must come from a fresh successful estimate; do not invent it now.
