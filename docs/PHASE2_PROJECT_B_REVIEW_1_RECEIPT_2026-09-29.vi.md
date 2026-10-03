# Project B — Review 1 Approve receipt và machine checkpoint

**Trạng thái:** **REVIEW 1 CHECKPOINT CLOSED/PASS:** receipt/event/RPC/accounting/A isolation, local indexer/API và browser B+A exact-block RPC đều PASS. Finalize 1 signing gate **CLOSED** vì browser vẫn đang kết nối Reviewer. Không gửi thêm transaction.

## Transaction và receipt

[Full verification](./evidence/phase2-sepolia-b/review-1-receipt-verification-2026-09-29.json) cho tx `0x6cf07803220e39e67431798a169d9414b46c6567bd964a8e27aef077aa4600ce`: Sepolia `11155111`, receipt `success` tại canonical block `11802387`, 2026-09-29 01:43:24 UTC+7. Outer sender Reviewer `0xA52992d10d8E9a6bb0689109E953F0BAb98CBF69`, nonce `11`, ETH value `0`; outer target executor `0xDb9B1e94b5b69DF7e401dDBEdE43491141047Db3`. Outer calldata contains exactly one packed occurrence of B escrow `0x4358D56F29aEDb5Ddb630669D830594E16d54F51` + zero inner value + exact signed-gate `approveMilestone(1)` calldata `0xc438b40f0000000000000000000000000000000000000000000000000000000000000001`. No A address occurs in calldata. The repo lacks a verified ABI for the outer executor; this establishes the exact packed inner call and resulting logs/state, rather than a full semantic decode of the executor's other fields.

One B escrow log index `237` decodes to `MilestoneDecisionRecorded(milestoneId=1,approved=true,rejectionCount=0)`. The only other receipt log is from the outer executor and is retained raw. No Project A escrow, Registry or token Transfer log. Gas used `127200`, effective gas price `2535991707 wei`, fee `322578145130400 wei = 0.000322578145130400 ETH`. Reviewer ETH `0.052034145852670496 → 0.051711567707540096`, exactly the fee; nonce `11 → 12`.

## RPC state and accounting

At receipt−1 block `11802386`, full A/B Registry, escrow, milestones, token balances, contributions, allowances and refunds match the pre-sign baseline. At receipt block `11802387` and head `11802397`, the only project change is B milestone 1 `Submitted (2) → Approved (3)`. B remains Active/current milestone 1; milestone 0 Released/300, milestone 1 allocation 700, contribution 1.000, escrow token balance 1.000, totalReleaseCredited/creatorWithdrawable 300, refund pool 0, totalCreatorWithdrawn 0 mUSDC. No extra 700 credit, withdrawal or token movement. A remains Funding/0, both milestones Pending, credit/refund/token escrow 0; all A fields match exactly before/after/head. Creator ETH/token/nonce unchanged; Reviewer token unchanged. Latest/pending Creator nonce `23/23`, Reviewer `12/12` at verification.

## Local indexer/API

[One-shot replay](./evidence/phase2-sepolia-b/review-1-indexer-replay-2026-09-29.json) to block `11802398` on fresh `/tmp/trustlaunch-review1-replay-2026-09-29.sqlite`: 2 projects, 9 total activity. [Local API readback](./evidence/phase2-sepolia-b/review-1-indexer-api-2026-09-29.json) returns exactly one B row for this tx: block `11802387`, log `237`, `MilestoneDecisionRecorded`, `milestoneId=1`, `approved=true`, `rejectionCount=0`; no duplicate. This verifies local replay/API, not an external hosted indexer.

## Browser closure hoàn tất

User supplied B Reviewer/Sepolia Reload snapshot block `11802423`: Active/1.000, credit 300, milestone 0 Released/300, milestone 1 Approved/700 and exact Review 1 tx history row. A snapshot block `11802429`: Funding/0, credit/refund 0, both milestones Pending and no new history event. [Exact-block RPC comparison and fresh preparation](./evidence/phase2-sepolia-b/finalize-1-preparation-2026-09-29.json) matches **all** Registry/escrow/milestone/token/contribution/allowance/refund fields to the Review 1 receipt baseline at those precise blocks. No new A/B escrow logs between receipt and browser blocks. Review 1 checkpoint closes here. Finalize 1 is a separate checkpoint; do not Creator withdraw.
