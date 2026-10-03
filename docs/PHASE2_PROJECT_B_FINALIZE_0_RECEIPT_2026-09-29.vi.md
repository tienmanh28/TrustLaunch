# Project B — Finalize milestone 0 receipt và hậu kiểm

**Trạng thái:** **FINALIZE 0 CHECKPOINT CLOSED/PASS:** receipt/event/RPC/accounting/A isolation, local indexer replay/API và browser B+A Reload đối chiếu đúng block đều PASS. Chưa mở signing gate transaction tiếp theo.

## Transaction và receipt

[Full verification](./evidence/phase2-sepolia-b/finalize-0-receipt-verification-2026-09-29.json) cho tx `0xdd5d9aba14de07fd42fcbb4e5ed155e9453866cbfe09a2d916eaa0df8cfc0bcc`: Sepolia chain `11155111`, receipt `success` tại block `11802053` (timestamp `1790616996`, 2026-09-29 00:36:36 UTC+7), canonical block hash khớp. Outer sender Creator `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce`, nonce `21`, ETH value `0`; outer target smart-account executor `0xDb9B1e94b5b69DF7e401dDBEdE43491141047Db3`. Packed calldata chứa **một** inner target B escrow `0x4358D56F29aEDb5Ddb630669D830594E16d54F51`, inner ETH value `0`, exact `finalizeMilestone(0)` calldata `0x4b959a4f` + 32 byte zero theo [pre-sign gate](./PHASE2_PROJECT_B_FINALIZE_0_SIGNING_GATE_2026-09-29.vi.md). Không có inner call tới A, token, milestone 1 hoặc withdraw.

Receipt gồm **một** B escrow log ở index `94`, decode `MilestoneFinalized(milestoneId=0, releaseCredit=300000000 raw)`; một outer executor log ở index `95` được giữ raw trong evidence vì không có ABI executor đã xác minh trong repo. Không có log từ token, A escrow hoặc Registry; đặc biệt không có ERC-20 `Transfer`. Gas used `213938`, effective gas price `2563110549 wei`; Creator trả `548346744631962 wei = 0.000548346744631962 ETH`. Creator ETH `0.043517240488004407 → 0.042968893743372445`; nonce `21 → 22`. Reviewer nonce giữ `11`; Creator/Reviewer token balance không đổi.

## State trước/receipt/head

Verifier đọc block `11802052`, receipt block `11802053` và head `11802066`. Trước tx, toàn bộ A/B khớp Review 0 baseline. Sau tx, chỉ B thay đổi như sau: milestone 0 `Approved (3) → Released (5)`, milestone 1 `Pending (0) → InProgress (1)`, currentMilestoneId `0 → 1`, B vẫn Active; totalReleaseCredited và creatorWithdrawable `0 → 300000000 raw` (300 mUSDC). B escrow token `1000000000 raw` (1.000 mUSDC), totalContributed/reviewer contribution `1000000000 raw`, totalCreatorWithdrawn `0`, refundPool/remainingRefundPool/remainingRefundPrincipal/totalRefunded `0` đều giữ nguyên. Creator token vẫn 900 mUSDC. Cả A Registry/escrow/milestones/token/contributions/allowances/refund fields khớp từng trường trước/sau/head. Head vẫn đúng post-finalize state: không double-credit, chưa release milestone 1, chưa withdraw.

Invariant: `creatorWithdrawable + totalCreatorWithdrawn = totalReleaseCredited = 300 mUSDC`; `creatorWithdrawable + remainingRefundPool = 300 ≤ escrow token 1.000`; `totalReleaseCredited + refundPool = 300 ≤ totalContributed 1.000`. Latest/pending Creator `22/22`, Reviewer `11/11`; không có pending wallet transaction lúc kiểm tra.

## Indexer/API

[Fresh one-shot replay](./evidence/phase2-sepolia-b/finalize-0-indexer-replay-2026-09-29.json) vào SQLite mới `/tmp/trustlaunch-finalize0-replay-2026-09-29.sqlite` tới block `11802069`: 2 projects, 7 activity. [Local API readback](./evidence/phase2-sepolia-b/finalize-0-indexer-api-2026-09-29.json) cho B có đúng **một** row tx này: log index `94`, `MilestoneFinalized`, args `milestoneId=0`, `releaseCredit=300000000`; không có duplicate. Đây là local replay/API trên database mới, chưa chứng minh hosted continuous indexer đã catch up.

## Browser isolation đã hoàn tất

User đã Reload và **Đọc lại từ chain**: Project B block `11802100` hiển thị Creator/Sepolia, B escrow, Active/1.000, credit 300, refund 0, milestone 0 Released, milestone 1 In progress; lịch sử RPC có Finalize tx block `11802053` log `94`. Project A block `11802105` hiển thị A escrow, Funding/0, credit/refund 0, hai milestone Pending. Ảnh gốc trong hội thoại, chưa có file trong workspace. [Exact-block RPC comparison](./evidence/phase2-sepolia-b/submit-1-preparation-2026-09-29.json) đọc **đúng từng block**, so Registry identity và mọi trường A/B escrow, hai milestone, token balance, contribution/allowance/refund với post-Finalize receipt baseline: khớp từng trường. Head `11802120` vẫn khớp. Checkpoint Finalize 0 đóng tại đây.

UI Project A báo indexer chưa khả dụng; local replay/API đã PASS như phần trên, nhưng hosted/browser indexer vẫn là giới hạn riêng của Phase 2 acceptance. Không gửi lại Finalize, không bấm Creator withdraw. [Submit evidence 1 preparation](./PHASE2_PROJECT_B_SUBMIT_1_PREPARATION_2026-09-29.vi.md) chỉ là read-only; signing gate bước kế tiếp vẫn CLOSED.
