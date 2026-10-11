# TRUSTLAUNCH — PHASE 3 D2-M TIMEOUT #1

Overall: **PASS — timeout #1 executed and verified**.

The completed execution checkpoint below supersedes the preserved historical WAITING gate.

Read-only observation: 2026-10-11 06:25:47.709 +07. Authoritative Sepolia chainId **11155111**, block **11887811**, hash `0xce0224f9a035dc2a538caa4b546145b403b1ba352ab2a1b35aacad66f2c4c7cc`. Block hash was checked again after the pinned reads and matched.

Chain timestamp: **1791674736 — 2026-10-11 06:25:36 +07**. Coordinator review snapshot deadline and escrow reviewDeadline both equal **1791674844 — 2026-10-11 06:27:24 +07**, matching the accepted checkpoint. **108 seconds remain to deadline; equality is invalid.** The earliest valid chain timestamp is 1791674845; a future execution gate must read a fresh block strictly after the deadline.

## Pre-timeout authoritative state

Project: `0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840`. Escrow: `0xebc61474A89301946C830dC016c228a406515bD9`.

Review ID: `0x3ddd841ff3ec425b32656ec42c403e1764d40d32b10ad2a2343e89d51ce76ef5`, derived from Coordinator `reviewIdFor(projectId,0,1)` and matching the project's openReview. State **Accepted (1)**, milestone 0, attempt **1**, assigned Reviewer B `0x87Dd4D01056B295dEAe4396d8A7603175361A270`.

| Read | Observed |
| --- | --- |
| Reviewer principal | 100 mUSDC |
| Reviewer available | 0 mUSDC |
| Reviewer locked | 100 mUSDC |
| Reviewer active reviews | 1 |
| Reviewer pending withdrawal | 0 |
| Reviewer reward credit | 0 mUSDC |
| Creator slash compensation credit | 0 mUSDC |
| Project lifecycle | Active (1) |
| Milestone state | Submitted (2) |
| Rejection count | 0 |
| Retry deadline | 0 |
| Project reward budget available / reserved / refundable | 10 / 10 / 0 mUSDC |
| Budget closed | false |
| Creator milestone withdrawable | 0 |
| Total contributor refunds | 0 |
| Staking custody / total principal / total slash credit | 100 / 100 / 0 mUSDC |
| Coordinator token custody | 20 mUSDC |
| Escrow token custody | 1 raw = 0.000001 mUSDC |

Creator is `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce`. Live Coordinator bindings match Registry `0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547`, Staking `0xC13eE7952FcbBFf56B2538FF51e3c2fF2Df5B318`, and token `0xB6e887c91aEE5bF543545ccdF2Df717844ECd609`.

## Execution and verification

Timeout window valid: **NO**. Simulation: **NOT RUN**. Gas estimation: **NOT RUN**. Sender signing verification: **NOT RUN**. No signing material accessed. Intended future action is Creator → Coordinator `settleTimeout(reviewId)` with zero native value; it requires a new complete preflight after a fresh chain timestamp strictly exceeds the deadline.

Execution timestamp: **NONE**. Timeout tx: **NONE**. Receipt, gas used, inclusion block and decoded events: **NOT RUN / unavailable**. Transactions submitted: **0**.

Post-timeout state and settlement invariants: **NOT VERIFIED**, because timeout was not executed. No slash or compensation was applied by this task. Expected future changes remain principal100→90, locked100→0, active1→0, Creator compensation0→10, Review TimedOut, milestone Rejected/count1, project Active and reward budget20/0. These are expectations, not observed post-state.

Current retry eligible: **NO**; the current milestone is Submitted and attempt1 remains Accepted. Retry eligibility must be verified after a successful timeout receipt. Reviewer eligibility for another accepted review will additionally require the later 10 mUSDC top-up.

Current reads show no Creator payout credit, contributor refund, reviewer reward or terminalization. Double-slash protection and single compensation application after timeout remain unverified. Collateral is currently backed: staking custody100 = principal100 + slash credit0; available0 + locked100 + pending0 = principal100.

Contracts changed: **NO**. Indexer changed: **NO**. D2-M mutation: **NONE**. No top-up, evidence2, proposal2, acceptance2 or timeout2 was performed. Existing workspace changes were preserved.

Evidence: [block-pinned pre-timeout JSON](evidence/phase3-d2m-timeout1-2026-10-11/pre-timeout.json), [read-only gate script](evidence/phase3-d2m-timeout1-2026-10-11/gate.mjs). The initial script attempt failed locally because it requested a nonexistent `totalReleased` ABI getter; it was corrected before the successful collection and submitted no transaction.

**STOP.** Next action is a fresh timeout1 execution gate after the strict boundary. Only after timeout1 PASS is the next separately scoped step Reviewer B top-up exactly10 mUSDC and verification before attempt2.


## Resumed execution — final PASS checkpoint

Fresh resumed gate: Sepolia block **11887822**, timestamp **1791674868 = 2026-10-11 06:27:48 +07**, strictly24 seconds after deadline. Review/milestone deadlines matched1791674844. Pre-state matched the accepted fixture: Accepted attempt1, Submitted milestone, Active project, principal100/available0/locked100/active1, Creator compensation0.

Final signing preflight: block **11887828**, timestamp **1791674940 = 2026-10-11 06:29:00 +07**. Chain11155111, Creator sender `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce`, Registry project identity, escrow, assigned reviewer and review ID verified. Runtime bytes for Coordinator, Staking, Registry and token matched compiled artifacts outside compiler-declared immutable positions; live bindings were read by the gate. Sender was derived from existing local signing configuration without printing or saving key material. Latest/pending nonce agreed. Simulation **PASS**, gas estimate **531056**, gas limit **637268**, native value0. State and deadline were refreshed before signing.

Exact action: Creator → ReviewCoordinator `0x7526bDd1F33f98fb30FA60eaeA404A2023713555`, `settleTimeout(0x3ddd841ff3ec425b32656ec42c403e1764d40d32b10ad2a2343e89d51ce76ef5)`.

Transaction: **`0xc70bbec4b0ac0f38ab15ea6073c58bc3fe62d92383ada6ab087e6de24b89be67`**. Exactly one signing/broadcast attempt. Receipt **success**, block **11887830**, timestamp **1791674964 = 2026-10-11 06:29:24 +07**, gas used **447840**. Receipt waited for2 confirmations; inclusion block hash checked again after state collection. Transaction sender, target, input, zero value and chainId were independently checked against the mined transaction.

Decoded receipt events, in order:

| Event | Emitter | Log index | Verified values |
| --- | --- | --- | --- |
| MilestoneDecisionRecorded | Escrow | 417 | milestone0, approvedfalse, rejectionCount1 |
| StakeSlashed | Staking | 418 | review1, Reviewer B, Creator beneficiary,10000000 raw |
| StakeReleased | Staking | 419 | review1, Reviewer B,90000000 raw |
| ReviewSettled | Coordinator | 420 | review1/project D2-M, Reviewer B, TimedOut4, reward0, slash10000000, release90000000 |

Receipt-block authoritative post-state was compared to block11887829 immediately before inclusion:

| Field | Before | After |
| --- | --- | --- |
| Reviewer principal | 100 mUSDC | 90 mUSDC |
| Available stake | 0 | 90 mUSDC |
| Locked stake | 100 mUSDC | 0 |
| Active reviews | 1 | 0 |
| Pending withdrawal | 0 | 0 |
| Creator compensation credit | 0 | 10 mUSDC |
| Reviewer reward credit | 0 | 0 |
| Review attempt1 | Accepted | TimedOut |
| Collateral lock | Locked | Settled, timedOuttrue |
| Milestone | Submitted/count0 | Rejected/count1 |
| Project | Active | Active |
| Reward budget available/reserved/refundable | 10/10/0 | 20/0/0 mUSDC |
| Open review | review1 | zero |

Retry eligible: **YES**, Creator may resubmit through **1791847764 = 2026-10-13 06:29:24 +07**, inclusive. This is exactly timeout inclusion timestamp+172800. Reviewer principal90 is below the100 bond required for acceptance2; the later top-up remains necessary and was not performed.

All final invariant checks **PASS**: one slash event and principal delta10; one Creator credit increase10; one release90; one settlement with reward0; lock settled; no reviewer reward; creator withdrawable/total release credited/total withdrawn all0; total refunds0; no token Transfer events; Creator and Reviewer token wallets unchanged; project stays Active and milestone Rejected/count1; budget reservation released. Staking custody100 = total principal90 + total slash credit10, and reviewer principal90 = available90 + locked0 + pending0. A second settlement was simulated read-only and reverted **AlreadySettled**, establishing double-settlement rejection without another transaction.

The initial verification process had an event-field assertion error (`amount` instead of ABI field `slashAmount`). Decoded evidence already showed the correct10 slash. The assertion was corrected and verification rerun in read-only mode against the same receipt; every final check passed. No extra transaction was signed or submitted.

Final: **PASS**. Transactions **1**. Double slash **NO**. Unexpected payout **NO**. Unexpected refund **NO**. Contracts changed **NO**. Indexer changed **NO**. D2-M mutation **ONLY EXPECTED TIMEOUT #1**. No top-up, evidence2, proposal2, acceptance2, timeout2 or claim was performed.

Evidence: [fresh resumed gate](evidence/phase3-d2m-timeout1-2026-10-11/resume-gate.json), [execution preflight](evidence/phase3-d2m-timeout1-2026-10-11/execution-preflight.json), [receipt](evidence/phase3-d2m-timeout1-2026-10-11/receipt.json), [mined transaction](evidence/phase3-d2m-timeout1-2026-10-11/transaction.json), [events](evidence/phase3-d2m-timeout1-2026-10-11/events.json), [before inclusion](evidence/phase3-d2m-timeout1-2026-10-11/before-receipt-block.json), [post-state](evidence/phase3-d2m-timeout1-2026-10-11/post-state.json), [final verification](evidence/phase3-d2m-timeout1-2026-10-11/verification.json), [execution/verification script](evidence/phase3-d2m-timeout1-2026-10-11/execute.mjs).

**NEXT IF PASS: Reviewer B top-up exactly10 mUSDC, then verify before attempt2. STOP.**
