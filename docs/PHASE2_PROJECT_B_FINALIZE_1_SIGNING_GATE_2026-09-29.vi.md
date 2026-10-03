# Project B — Finalize 1 signing gate

**FINALIZE 1 SIGNING GATE PASS** for exactly one user-signed `finalizeMilestone(1)` transaction. No transaction sent by preflight. Review 1 checkpoint is CLOSED/PASS. No Creator withdraw or later action authorized.

[Fresh pre-sign JSON](./evidence/phase2-sepolia-b/finalize-1-pre-sign-2026-09-29.json) checks browser Project B snapshot block `11802471` against full Sepolia RPC state and the Review 1 receipt baseline. User screenshot shows MetaMask EIP-6963 Creator `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce`, Sepolia `11155111`, Project B Active/1.000, milestone 0 Released/300, milestone 1 Approved/700, credit 300 and refund 0. RPC matches at that exact block; there are no new B escrow logs since the prior browser block. Earlier Project A browser block `11802429` and fresh head `11802481` match unchanged A baseline. At head B remains Active, escrow mUSDC 1.000, totalContributed 1.000, totalReleaseCredited/creatorWithdrawable 300, refund 0, no withdrawal.

Creator latest/pending nonce `23/23`; ETH `0.092366826573731695`. Reviewer nonce `12/12`. Direct `eth_call` as Creator to B escrow for `finalizeMilestone(1)` PASS at head `11802481`; direct gas estimate `50,982`, gas price `1,120,915,250 wei`. Actual MetaMask/executor gas may differ.

One transaction to verify in MetaMask:

- **Account:** Creator `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce`.
- **Network:** Sepolia `11155111`.
- **Target/inner target:** Project B escrow `0x4358D56F29aEDb5Ddb630669D830594E16d54F51`.
- **Function:** `finalizeMilestone(1)`; calldata `0x4b959a4f0000000000000000000000000000000000000000000000000000000000000001`.
- **ETH value:** `0`. If MetaMask shows smart-account executor as outer target, inspect its inner call and require exactly this one B escrow call, argument 1 and inner value 0. Reject any additional action or altered value/target/calldata. Expected outer nonce is 23, subject to MetaMask representation.

Expected receipt event `MilestoneFinalized(1,700000000)` exactly once. Contract source changes milestone 1 Approved→Released and B projectState Active→Completed; milestone 0 stays Released and currentMilestoneId stays 1. Internal totalReleaseCredited/creatorWithdrawable change 300→1.000 mUSDC. B escrow token balance and totalContributed remain 1.000; refund pool and totalCreatorWithdrawn remain 0. No ERC-20 Transfer occurs in Finalize; Creator withdraw is separate and not authorized. Project A remains Funding/0, both milestones Pending, credit/refund 0. After signing, receipt/event → exact RPC/accounting → indexer/API → B/A browser reload must pass before closing Finalize 1 checkpoint. Do not execute any later transaction.
