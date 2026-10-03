# Project B — Finalize 1 receipt và machine checkpoint

**Trạng thái 2026-10-03:** receipt/event/RPC/accounting/A isolation, local indexer/API và browser B+A exact-block comparison **PASS**. Finalize 1 checkpoint **CLOSED**. Creator Withdraw signing gate **CLOSED**. Không gửi transaction tiếp theo.

## Transaction và receipt

[Full verification](./evidence/phase2-sepolia-b/finalize-1-receipt-verification-2026-09-29.json) cho tx `0x4023687e45c86300daf7dc306bb519876d81739ec75d0e9c7636091ca62ad832`: Sepolia `11155111`, receipt `success` tại canonical block `11802504` (2026-09-29 02:06:48 UTC+7). Outer sender Creator `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce`, nonce `23`, ETH value `0`; outer target executor `0xDb9B1e94b5b69DF7e401dDBEdE43491141047Db3`. Outer calldata contains exactly one packed occurrence of B escrow `0x4358D56F29aEDb5Ddb630669D830594E16d54F51` + zero inner value + exact gate `finalizeMilestone(1)` calldata `0x4b959a4f0000000000000000000000000000000000000000000000000000000000000001`; no A address occurrence. Repo lacks verified ABI for the executor, so this verifies the exact packed inner call and effects rather than fully decoding unrelated outer fields.

Exactly one B escrow log index `71` decodes to `MilestoneFinalized(milestoneId=1,releaseCredit=700000000)` (700 mUSDC). The only other receipt log is from the outer executor and is retained raw. No Project A escrow, Registry or token Transfer log; no milestone 0 Finalize event. Gas used `140337`, effective gas price `2486386648 wei`, fee `348932043020376 wei = 0.000348932043020376 ETH`. Creator nonce `23→24`; ETH decrease equals this gas fee.

## RPC state và accounting

At receipt−1 block `11802503`, full A/B Registry, escrow, milestones, token balance, contributions, allowances and refunds match the pre-sign baseline. At receipt block `11802504` and head `11802513`, B projectState changes `Active (1)→Completed (3)`, milestone 1 `Approved (3)→Released (5)`; milestone 0 remains Released/300. The only other changes are totalReleaseCredited and creatorWithdrawable `300→1000 mUSDC`, exactly +700 once. Current milestone ID remains 1, totalContributed and escrow token balance each remain 1000 mUSDC, remainingRefundPool/refundPool/totalCreatorWithdrawn 0. Creator/Reviewer wallet token balances unchanged; no ERC-20 transfer. Internal credit 1000 = allocations 300+700 = total contribution = escrow token balance, with no double-credit. Creator latest/pending nonce `24/24`; Reviewer `12/12` at verification, no pending transaction.

Project A is byte-for-byte unchanged against baseline in all read fields before/after/head: Funding/0, both milestones Pending (400/600), credit/refund/escrow token 0. No Project A event in receipt.

## Local indexer/API

[One-shot replay](./evidence/phase2-sepolia-b/finalize-1-indexer-replay-2026-09-29.json) to block `11802513` on fresh `/tmp/trustlaunch-finalize1-replay-2026-09-29.sqlite`: 2 projects, 10 total activity. [Local API readback](./evidence/phase2-sepolia-b/finalize-1-indexer-api-2026-09-29.json) returns exactly one B row for this tx: block `11802504`, log `71`, `MilestoneFinalized`, ID 1/releaseCredit 700000000. No duplicate. Local replay/API verified; external hosted continuous indexer not implied.

## Browser closure — 2026-10-03

User-reported Reload/“Đọc lại từ chain” observations were compared with [read-only historical RPC evidence](./evidence/phase2-sepolia-b/finalize-1-browser-snapshots-2026-10-03.json). B escrow snapshot `11832334` matches Registry identity, Completed, contribution/goal 1.000/1.000 mUSDC, credit 1.000, Released milestones 300+700, refund pool 0 and escrow token balance 1.000. B Registry/metadata was read at its separate browser block `11832333`; hash and URI match the creation evidence. A escrow snapshot `11832360` independently matches Registry identity, Funding, contribution/goal 0/1.000, credit/refund/escrow token 0 and Pending milestones 400+600. These are **not an atomic A/B snapshot**; isolation is supported by each project's own block and the prior Finalize receipt containing no A log.

Historical `eth_getLogs` returns zero B logs in `11830335–11832334` and zero A logs in `11830361–11832360`, matching the reported browser history. The Finalize 1 receipt/event is at `11802504`, outside both windows; absence from these windows is expected. Local indexer replay/API earlier proved exactly one Finalize 1 row; browser indexer UI was unavailable and is not claimed as verified. Historical RPC supported both requested blocks. Finalize 1 checkpoint **CLOSED**; Creator Withdraw gate remains **CLOSED**.
