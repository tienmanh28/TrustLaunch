# Phase 3 final re-audit checklist

Prepared 2026-10-11. Checklist READY; **Phase 3 final acceptance PENDING**. Every checkbox below is pending final evidence review even where existing tests/checkpoints already support the behavior. Local green tests and production UI recovery do not imply live two-timeout acceptance.

For each item record: audited source SHA, network/contracts/policy, canonical block/hash/timestamp, tx hash if applicable, before/receipt/fresh reads, decoded logs, test name/output, verdict and limits. Mark N/A with evidence rather than silently omitting a path. New live actions require separate authorization; this checklist submits none.

| # | Required gate | Evidence / failure condition |
| --- | --- | --- |
| 1 | [ ] Reviewer staking | principal, available, locked, pending, capacity, custody/global totals; six decimals and exact transfers |
| 2 | [ ] Lock/unlock | review-domain ID, reviewer/beneficiary, fixed bond, one active-count increment/decrement, settled lock |
| 3 | [ ] Slash per timeout | one canonical StakeSlashed per accepted timed-out review, exact deployed 10 mUSDC |
| 4 | [ ] Compensation | two settlement-origin credits total 20; global pull claim distinguished from project attribution |
| 5 | [ ] Reward | accepted decisions earn only policy reward; timeout earns zero; unused reservation returns to available |
| 6 | [ ] No double slash | second timeout simulation AlreadySettled; repeated/reconciled escrow timeout paths locally tested; no second lock settlement |
| 7 | [ ] No unintended payout | receipt events, actor/custody token deltas and withdrawable/withdrawn credit counters unchanged on timeout |
| 8 | [ ] No unintended refund | transition credits pool without transfer; refundClaimed/totalRefunded/balances unchanged until authorized claim |
| 9 | [ ] Retry attempts | attempt1 rejected/timedout permits new evidence in retry window; attempt2 uses separate review ID; no attempt3 |
| 10 | [ ] Rejection counts | accepted review does not increment; first failure 0→1; second failure 1→2; no duplicate increments |
| 11 | [ ] Time boundaries | deployed decision <= deadline, timeout > deadline, equality timeout revert; acceptance minimum remaining time/acceptBy boundaries; retry deadlines |
| 12 | [ ] Evidence integrity | unchanged original bytes, Keccak256, public CID bytes, URI and criteria hash; no newline/encoding normalization; pin availability |
| 13 | [ ] Proposal lifecycle | creator identity, reviewer exclusion, nonce, cancelled/expired/stale closure, reserve accounting, latest project proposal ID |
| 14 | [ ] Acceptance | named reviewer consent, fresh eligibility/capacity, canonical domain, exact bond lock, proposal consumption; deadline unchanged |
| 15 | [ ] Project lifecycle | Registry binding; Active until failure2; Refundable terminal; no accidental Completed or silent reactivation |
| 16 | [ ] Milestone lifecycle | Submitted→Rejected/retry→Submitted→Failed; Approved/Released permanent earnings path remains correct |
| 17 | [ ] Refund accounting | refundPool=C−E, per-contributor mappings, sequential floor, last-claimant dust, no double claim; exclude earned allocations |
| 18 | [ ] Historical events | complete canonical ranges or explicitly partial; address/topic/order/deduplication/reorg checks; no missing range represented as empty success |
| 19 | [ ] UI vs chain | real Reviewer B account and Sepolia; fresh stake/review cards, exact IDs/deadlines, pending and accepted states; no actions from stale data |
| 20 | [ ] Wallet/session | disconnect/account/chain switch invalidation; wallet wrapper call decoding; user confirmation/unknown receipt prevents resend |
| 21 | [ ] Pruned/stale RPC | historical failure isolated; recent candidate + direct read renders; direct read failure blocks; identical pinned fallback; revert not retried as availability |
| 22 | [ ] Conservation | staking principal+slash liabilities; coordinator four liabilities; escrow credited+refund/withdrawal partitions; explain any custody residual |
| 23 | [ ] Historic D2 preserved | compare original D2 identity, project/milestones, financial/history receipts and current state with accepted baseline; no new transaction on D2 |
| 24 | [ ] Phase1/2 compatibility | escrow funding/release/withdraw/refund and Registry enrollment semantics; old EOA-reviewer projects, prior manifests and source-compatible interfaces |

## Completion sequence

1. Freeze accepted source and configuration from the authoritative worktrees; resolve pending unrelated release work explicitly. Record exact **final audited Phase3 SHA** only after final review, not the current main HEAD or a UI-only patch SHA.
2. Re-run contracts, frontend, typecheck/lint/build and indexer tests when its code changes. Review test coverage and failures, not just totals. Store complete logs with command and source identity.
3. Once fresh Sepolia time is strictly >1791849696, run [timeout2 preflight](PHASE3_D2M_TIMEOUT2_PREFLIGHT_PLAN.md). Stop on any identity/state/source/simulation mismatch. No automatic execution from this checklist.
4. After a separately authorized actual timeout, fill [receipt verification](PHASE3_D2M_TIMEOUT2_VERIFICATION_TEMPLATE.md). Never use local rehearsal as a live receipt.
5. Complete [reconciliation](PHASE3_D2M_FINAL_RECONCILIATION_PLAN.md); identify which claims were actually executed and which remain merely claimable. Verify claim receipts separately if final scope requires them.
6. Refresh original D2 and Phase1/2 baselines, evidence public readback, and actual production UI/config against source. Current localhost acceptance is not a deployment claim.
7. Resolve findings, record remaining limitations explicitly, fill [final acceptance template](PHASE3_FINAL_ACCEPTANCE_TEMPLATE.md), then finalize learning answers and Phase4 dependencies. Phase4 starts only under a new authorized implementation task.

## Evidence already available for final review

- [Attempt2 acceptance](PHASE3_D2M_ATTEMPT2_ACCEPTREVIEW_2026-10-11.md), deadline1791849696 unchanged.
- [Timeout1](PHASE3_D2M_TIMEOUT1_2026-10-11.md), [manual top-up](PHASE3_D2M_REVIEWER_TOPUP_2026-10-11.md), [evidence2](PHASE3_D2M_ATTEMPT2_EVIDENCE_2026-10-11.md), [proposal2](PHASE3_D2M_ATTEMPT2_REVIEWER_PROPOSAL_2026-10-11.md).
- [Waiting-window evidence](evidence/phase3-waiting-window-2026-10-11/), including read-only preflight and local rehearsal.
- Existing D2 successful lifecycle and D2-L failure/financial history reports remain retained. A final baseline comparison has not been replaced by a fabricated pass in this preparation.
