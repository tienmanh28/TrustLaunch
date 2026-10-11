# TRUSTLAUNCH — D2-M ATTEMPT #2 REVIEWER PROPOSAL

Overall: **PASS**. Exactly one Creator proposal transaction executed and independently verified. Stopped before acceptReview.

Project `0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840`, escrow `0xebc61474A89301946C830dC016c228a406515bD9`, Coordinator `0x7526bDd1F33f98fb30FA60eaeA404A2023713555`. Creator `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce`; proposed Reviewer B `0x87Dd4D01056B295dEAe4396d8A7603175361A270`.

## Pre-state and preflight

Sepolia11155111, block11888002, timestamp2026-10-11 07:04:12 +07, block hash `0xa47641f95e322d777a04cd8f7c2ae2ad7e1c859432b0e7c69d0f8f6999b1a46b`. Current evidence hashH2 `0x9a5e3bf15b32d3208cc34b3a6b738457eb033d289c3041af9c6150519c4e9d97`, URI `ipfs://bafkreihqggq6mwxmbyquoxct4i2rvogkveaq5zrf6ujz3wtsbd6da66ijy`; milestoneSubmitted/count1, projectActive, reviewDeadline1791849696. No open proposal/review, no attempt2 review accepted. Budget20 available/0 reserved. Reviewer principal/available100, locked0, active0, pending0, isEligibletrue and remaining capacity positive. Creator compensation10 and reviewer reward0.

Creator signer matched live authenticated project and immutable escrow Creator. Coordinator runtime matched compiled artifact outside immutable positions; live escrow/Registry/token/Coordinator bindings verified. Exact method `proposeReview(projectId,0,ReviewerB)`, native value0. Attempt2 is derived by protocol from rejectionCount1 and snapshotH2/deadline, not supplied as an arbitrary argument. Simulation **PASS**, gas estimate **791040**; fee/fund and latest/pending nonce checks passed. Final state/network/nonce refreshed before signing. No secret was printed or saved.

## Receipt and proposal

Transaction **`0x59845cce1d2893499f4d895363e63f7330ae6158752f4e4ce8a168e646f5024e`**. Receipt **success**, block **11888003**, inclusion **2026-10-11 07:04:24 +07**, gas **778614**. Two confirmations awaited; sender, target, calldata, value and chainId verified from mined transaction. Inclusion and fresh-read hashes rechecked canonical. One signing/broadcast attempt and one ReviewProposed event.

Proposal ID: **`0x06d2db65dc223032f43b177b5f1d891145174a2cf59a3e3dddfbab11aa519fd4`**.

Attempt2 review ID: **`0x5f59e83200efd9107c8b8dc042999c7688d608351234015dce906da363de8630`**.

Decoded ReviewProposed event emitter Coordinator, log index426: proposal/review IDs above, proposedReviewerB, projectD2-M, milestone0, attempt2, nonce1, acceptBy1791763296, deadline1791849696, hashH2 and current criteria hash. Event identities match stored proposal and domain-derived reviewIdFor(projectId,0,2).

**Accept by: 2026-10-12 07:01:36 +07**, inclusive according to protocol. It equals min(proposal timestamp+86400, review deadline−86400); deadline−86400 is the tighter boundary here. This is an invitation expiry, distinct from the review deadline.

**Unchanged attempt2 review deadline: 2026-10-13 07:01:36 +07**,1791849696. Acceptance does not reset this deadline.

## Post-state and invariants

Stored proposal exists/open with Reviewer B and attempt2 snapshot. Project openProposal equals proposal ID; openReview remainszero; review2 stateAbsent0. Reviewer B is **proposed**, with acceptance pending. No accepted assignment or collateral lock yet.

| Field | Verified post-state |
| --- | --- |
| Reviewer principal / available | 100 /100 mUSDC |
| Locked | 0 |
| Active reviews | 0 |
| Creator compensation | 10 mUSDC credit |
| Reviewer reward | 0 |
| Milestone | Submitted |
| Rejection count | 1 |
| Project | Active |
| Budget available / reserved / refundable | 10 /10 /0 mUSDC |
| EvidenceH2 / URI2 | unchanged |
| Review deadline | unchanged1791849696 |

All final checks PASS: one proposal, nonce1 for this distinct review ID, snapshot correct, no accepted review/lock/slash/reward/payout/refund, no rejection increment or terminalization, no token movement. Creator release/payout/refund counters0; wallet and escrow/Staking/Coordinator token balances unchanged. Expected economic change is only reservation10 from available20→10/reserved0→10. No review acceptance transaction occurred.

Transactions **1**. Contracts/indexer/frontend changed **NO**. D2-M mutation **ONLY EXPECTED ATTEMPT #2 PROPOSAL**. No evidence resubmission, acceptance, collateral lock or timeout2 executed.

Evidence: [preflight](evidence/phase3-d2m-attempt2-proposal-2026-10-11/submission-preflight.json), [receipt](evidence/phase3-d2m-attempt2-proposal-2026-10-11/receipt.json), [transaction](evidence/phase3-d2m-attempt2-proposal-2026-10-11/transaction.json), [events](evidence/phase3-d2m-attempt2-proposal-2026-10-11/events.json), [before/after/fresh state](evidence/phase3-d2m-attempt2-proposal-2026-10-11/post-state.json), [verification](evidence/phase3-d2m-attempt2-proposal-2026-10-11/verification.json), [guarded script](evidence/phase3-d2m-attempt2-proposal-2026-10-11/propose.mjs).

**NEXT IF PASS: Reviewer B acceptReview(proposalId), then verify collateral lock and record final timeout2 checkpoint. STOP.**
