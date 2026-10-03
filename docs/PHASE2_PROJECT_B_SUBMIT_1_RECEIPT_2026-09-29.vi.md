# Project B — Submit evidence milestone 1 receipt và hậu kiểm

**Trạng thái:** **SUBMIT 1 CHECKPOINT CLOSED/PASS:** receipt/event/RPC/accounting/A isolation, local indexer replay/API và browser B+A Reload exact-block RPC đều PASS. Reviewer 1 signing gate vẫn CLOSED; không có transaction tiếp theo.

## Transaction và receipt

[Full verification](./evidence/phase2-sepolia-b/submit-1-receipt-verification-2026-09-29.json) cho tx `0x4123b90a957b2a0609fc2298d7e9ebc988aa08729144b1a125e759b614f5427e`: Sepolia chain `11155111`, receipt `success` tại block `11802208` (2026-09-29 01:07:36 UTC+7), canonical block hash khớp. Outer sender Creator `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce`, nonce `22`, ETH value `0`; outer target smart-account executor `0xDb9B1e94b5b69DF7e401dDBEdE43491141047Db3`. Packed calldata chứa **một** inner call đến B escrow `0x4358D56F29aEDb5Ddb630669D830594E16d54F51`, inner value `0`, exact `submitEvidence(1,hash,URI)` calldata từ [pre-sign gate](./PHASE2_PROJECT_B_SUBMIT_1_SIGNING_GATE_2026-09-29.vi.md). Không có call cho milestone 0, A, token hoặc withdrawal.

Receipt có **một** B escrow log index `44`: `EvidenceSubmitted(milestoneId=1, attempt=1, evidenceHash=0x9d5ede1b3a43b55d32febd640e32ad8fe993c7c06ac83a72165d3a8d3bd3e61d, evidenceURI=ipfs://bafkreihsh27sn266yetqaji7guegcfkcl4hroupazp3dcnxpu7wumlkv6a, reviewDeadline=1790791656)`. Deadline đúng mined timestamp `1790618856 + 172800s`, tức 2026-10-01 01:07:36 UTC+7. Một outer executor log index `45` được giữ raw vì repo không có ABI executor đã xác minh. Không có token, A escrow hoặc Registry log. Gas used `246026`, effective gas price `2447168875 wei`; Creator trả `602067169640750 wei = 0.000602067169640750 ETH`. Creator ETH `0.042968893743372445 → 0.042366826573731695`, nonce `22 → 23`.

## State trước/receipt/head

RPC tại block `11802207`, receipt block `11802208` và head `11802213` cho thấy trước tx A/B khớp full Finalize 0 baseline. Sau tx **chỉ** B milestone 1 đổi `InProgress (1) → Submitted (2)`, evidence hash/URI/review deadline được đặt như event. Milestone 0 vẫn Released, B vẫn Active/currentMilestoneId 1, credit/creatorWithdrawable 300 mUSDC, B escrow token 1.000 mUSDC, totalContributed/reviewer contribution 1.000, refund pool 0; Creator/Reviewer token balance không đổi. A Registry/escrow/milestones/token/contributions/allowances/refund fields khớp từng trường trước/sau/head. Head không có review/finalize/withdraw tiếp theo. Creator latest/pending nonce `23/23`, Reviewer `11/11` lúc kiểm tra.

## Indexer/API

[One-shot replay](./evidence/phase2-sepolia-b/submit-1-indexer-replay-2026-09-29.json) tới block `11802215` trên SQLite mới `/tmp/trustlaunch-submit1-replay-2026-09-29.sqlite`: 2 projects, 8 activity. [Local API readback](./evidence/phase2-sepolia-b/submit-1-indexer-api-2026-09-29.json) cho B trả đúng **một** row của tx này tại block `11802208`, log `44`, event `EvidenceSubmitted` với ID 1/attempt 1/hash/URI/deadline khớp receipt. Không có duplicate. Đây là local replay/API; hosted continuous indexer chưa được chứng minh.

## Browser closure đã hoàn tất

User đã gửi ảnh Project B sau Reload/Đọc lại từ chain block `11802238`: Creator/Sepolia, Active/1.000, credit 300/refund 0, milestone 0 Released, milestone 1 Submitted/700, hash/URI và on-chain history tx Submit 1 đúng. Ảnh Project A block `11802254` cho thấy Creator/Sepolia, A escrow, Funding/0, credit/refund 0, cả hai milestone Pending. Ảnh gốc ở hội thoại. [Exact-block B+A RPC comparison](./evidence/phase2-sepolia-b/submit-1-browser-ab-rpc-2026-09-29.json) đọc từng project tại **đúng cả hai block browser**, so Registry identity và mọi trường A/B escrow, milestone, token balance, contribution/allowance/refund với post-Submit receipt baseline: PASS; head `11802261` vẫn khớp. Browser isolation hoàn tất, checkpoint Submit 1 đóng tại đây.

Không gửi lại Submit 1 hoặc bấm transaction khác. Reviewer 1 browser/account, report assessment, fresh RPC/simulation và signing gate là checkpoint riêng chưa mở; hosted continuous indexer vẫn chưa được chứng minh.
