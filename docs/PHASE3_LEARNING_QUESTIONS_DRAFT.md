# Phase 3 learning and interview questions — draft

Prepared 2026-10-11. Question bank READY; answers, grading notes, final evidence citations and finalization **PENDING until Phase 3 actually completes**. Use conceptual reasoning, counterexamples and ledger diagrams rather than recalling function names. This will be the comprehension section after Phase3; future phases need their own sections.

For each answer require an explanation of the threat/benefit, a concrete failure scenario, the invariant that detects it and evidence that distinguishes local behavior from live acceptance. Evaluate reasoning and acknowledged limits, not vocabulary.

## Staking, collateral and consent

1. Why separate ReviewerStaking from project escrow? Which ownership and custody mistakes become easier to prevent, and what new cross-contract trust assumptions arise?
2. A reviewer has 300 principal, 200 locked and 50 pending withdrawal. How much can fund a new review, and why is “wallet balance” the wrong answer?
3. Why retain principal and locked as separate counters instead of subtracting the full bond at acceptance? Explain ownership before and after settlement.
4. How would unlimited simultaneous invitations differ from accepted reviews? At which boundary must capacity be checked?
5. Why does a Creator proposal not itself authorize a reviewer bond lock? Show what breaks without reviewer consent.
6. Reviewer tops up after a slash but before acceptance. Which eligibility/capacity checks need fresh reads, and why can't the proposal-time snapshot authorize locking?

## Deadlines and races

7. Why must accepting a review preserve the evidence submission's fixed review deadline? Explain the liveness exploit of resetting it on every acceptance.
8. If decisions are valid at timestamp==deadline, what race appears when timeouts are also valid at equality? Which outcome should the protocol permit at that block?
9. Host time is past deadline but latest Sepolia time is not. What can an operator safely conclude, and what should a preflight do?
10. Why can a gas estimate and simulation pass but a later signed transaction still revert? Give state-change, reorg and deadline examples.
11. Should late acceptance always be allowed if the reviewer consents? Analyze minimum remaining review time versus voluntary consent.
12. Compare a permissionless timeout keeper with a trusted automated keeper. Which safety checks stay on-chain regardless of the operator?

## Discovery and transaction authorization

13. Old eth_getLogs returns “pruned history unavailable” while a recent invitation is directly verifiable. Which UI functions can degrade independently and which must fail closed?
14. How can an indexer prove it has a complete range? Why is a successful query returning no records insufficient proof?
15. Why are event-discovered project IDs only candidates, not authority to enable acceptance? What must direct verification bind together?
16. Explain the original ascending-history cursor failure. Why did a valid new proposal never reach the render filter at all?
17. What risks arise if fallback retries replace a pinned block with latest? How should a reorg invalidate a snapshot or cursor?
18. Is disabling all currently verified invitations when one unrelated old project read fails an acceptable availability tradeoff? Propose a per-card alternative without allowing stale actions.

## Identity, lifecycle and retries

19. What separates proposal ID from review ID? Trace how swapping them can produce wrong calls, stale acceptance or misleading UI keys.
20. Why domain-separate review IDs by chain, coordinator, Registry, project, escrow, milestone and attempt? Give two collision/replay scenarios.
21. Why does a retry need new evidence and a new review domain rather than reopening the settled review's collateral lock?
22. Contrast a reviewer rejection with an inactivity timeout. Which accounting and state transitions are shared, and which differ?
23. Why doesn't acceptance increment rejection count? Derive the sequence from count0 to count2 through both attempts.
24. A cancelled invitation is reproposed with a fresh nonce. How should the UI handle an already prepared old acceptance dialog?

## Slash, reward and accounting

25. Give three double-slash scenarios: repeated timeout, direct escrow timeout then Coordinator reconciliation, and overlapping retry attempts. What prevents each?
26. Why does releasing a 100 bond after a 10 slash leave 90 principal rather than transferring 100 back to the wallet?
27. Explain why Creator compensation and unused reviewer-budget refund are different liabilities even if the same wallet receives both.
28. What ledger change restores a timeout's reserved reviewer reward? Why doesn't that automatically close the project's reward budget?
29. Staking has custody110, principal100 and compensation10. Derive the two-timeout result after a manual10 top-up, distinguishing credits from actual transfers.
30. Can a zero Transfer-event receipt prove no unexpected payout occurred? What counters and balances must supplement event inspection?
31. Why must global credit claims avoid invented per-project allocation when claim events do not include project IDs?
32. How do donations or fee-on-transfer tokens affect exact conservation checks? Which behavior does the deployed learning protocol support?

## Refunds and permanently earned allocations

33. A project contributed100, permanently credited60, withdrew20 and later failed. What is refundable, what is still owed to Creator and what custody remains?
34. Why must a later failure not reclaim an earlier finalized allocation? Distinguish release credit from actual withdrawal.
35. Compare sequential floor division using remaining pool/principal with computing each claim from original totals. Show where dust accumulates.
36. Why does the last claimant receive all remaining pool? Could claim order change a tiny rounding remainder without violating the protocol?
37. D2-M escrow contains1 raw while reviewer budget contains20 mUSDC. What mistakes would treating both as one pool cause?
38. How would you prove the complete contributor set when log history is partially unavailable? What can current contribution mappings prove in a single-contributor fixture?

## Evidence integrity and availability

39. Explain why CID, evidence Keccak hash and metadata criteria hash protect different things. Which bytes does each commit to?
40. A Markdown editor changes LF to CRLF after pinning. How should verification behave even if rendered text looks identical?
41. IPFS content matches its public CID but not the on-chain evidence hash. Which source authorizes the review, and what must the UI do?
42. Can immutable evidence still become unavailable? Distinguish integrity, pin persistence, gateway availability and reviewer ability to complete work.

## Debugging scenarios and evidence limits

43. Stake reads succeed but invitations vanish. Give a diagnostic sequence separating wallet/account, discovery, hydration, filters and render state.
44. What exact information distinguishes “Requested resource not found” caused by a pinned RPC block from a missing indexer HTTP resource?
45. A fresh proposal is correct but the account changes while the read is in flight. How should generation/session invalidation prevent rendering or signing for the old actor?
46. A receipt succeeds but a following state read fails. Why is retrying the transaction dangerous, and what can receipt-only recovery safely do?
47. What can pre-block/post-block comparisons prove when two relevant transactions share a block? When is transaction-index replay required?
48. A wallet transaction targets a DelegationManager instead of Coordinator. How do you prove the inner call, effective actor and collateral effect without blindly trusting the outer address?
49. Historical logs are pruned on both public providers. What evidence should remain pending, and why is repeated retrying not a correctness fix?
50. Why isn't an injected read-only browser wallet equivalent to inspecting the user's actual MetaMask session? Which user confirmation closes that evidence gap?

## Alternatives and security tradeoffs

51. Compare event-based bounded discovery, an on-chain reviewer proposal index and a trusted API. Discuss gas, liveness, completeness and authorization.
52. Would automatically topping up a slashed reviewer improve usability? What consent and economic risks make manual approval important?
53. Why do immutable contracts simplify some trust assumptions while making recovery and migration harder? What must deployment/config audits preserve?
54. Which failures are objectively provable on-chain, and which are judgments about research quality? Why does this distinction matter for slashing?

## Phase 4 changes

55. How does a provisional decision differ from Phase3's immediate settlement? Why must Creator receive no disputed allocation before final settlement?
56. Why keep collateral locked through the challenge window and resolution? What happens if it is released at the provisional decision instead?
57. Analyze a fixed challenge bond: what griefing cost does it create, and what fairness/availability tradeoffs remain?
58. Why use immutable primary2-of-3, then timed-out backup2-of-3, then deterministic fallback? What liveness failure does each stage address?
59. Why should subjective overturn not automatically slash the reviewer? Describe objective/provable faults that may justify slashing separately.
60. Why must a challenge not consume the milestone's retry attempt? Explain rejection1→retry2→rejection2 Refundable under dispute semantics.
61. How can v2 serve new projects while permanently preserving v1 behavior? What breaks if an existing v1 client silently routes old projects into v2?
62. Which Phase3 acceptance artifacts and exact audited SHA must be frozen before Phase4 implementation, and why is a green UI-only commit insufficient?

## Finalization gate

After real timeout2 and final re-audit, add evidence-backed answers and worked numerical examples, classify questions as foundational/scenario/design-review, record unresolved limitations, and add a short practical exercise diagnosing a pruned-history trace. Do not finalize answers against conditional expected state. Publish the comprehension section with the completed Phase3 learning report; no claim of completed Phase3 is made here.
