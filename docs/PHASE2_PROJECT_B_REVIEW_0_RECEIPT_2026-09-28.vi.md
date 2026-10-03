# Project B — Review milestone 0 receipt và hậu kiểm

**Trạng thái:** **REVIEW 0 CHECKPOINT CLOSED: ON-CHAIN RECEIPT / ACCOUNTING / A ISOLATION / LOCAL INDEXER REPLAY / BROWSER A+B RELOAD RPC MATCH PASS.** User gửi hash và ảnh MetaMask “Đã xác nhận” cho Reviewer trên Sepolia. Chưa mở signing gate `finalizeMilestone(0)` hoặc giao dịch tiếp theo.

## Transaction và receipt

[Full verification](./evidence/phase2-sepolia-b/review-0-receipt-verification-2026-09-28.json) cho tx `0xdda2cb8fce10758d329508accb5b45b5ee87df40971bfbf84465f5ba99bbc3ef`: chain `11155111`, receipt `success` ở block `11800177` (2026-09-28 18:20:48 UTC+7), canonical block hash khớp. Outer sender Reviewer `0xA52992d10d8E9a6bb0689109E953F0BAb98CBF69`, nonce `10`, value `0`; outer target smart-account executor `0xDb9B1e94b5b69DF7e401dDBEdE43491141047Db3`. Packed calldata chứa **một** inner target escrow B `0x4358D56F29aEDb5Ddb630669D830594E16d54F51`, inner value `0` và exact `approveMilestone(0)` calldata từ [pre-sign gate](./PHASE2_PROJECT_B_REVIEW_0_SIGNING_GATE_2026-09-28.vi.md). Không phải ERC-20 Approve, Reviewer reject hoặc Finalize.

Receipt có một B escrow `MilestoneDecisionRecorded(milestoneId=0, approved=true, rejectionCount=0)` ở log index `38`, cộng một executor log. Không có token, Registry hay escrow A log. Gas used `127188`, effective gas price `2573251637 wei`; Reviewer trả đúng `327286729206756 wei = 0.000327286729206756 ETH`. Reviewer ETH `0.052361432581877252 → 0.052034145852670496`, nonce `10 → 11`; Creator ETH/nonce và cả hai ví token không đổi. Latest/pending nonces ở snapshot sau là Creator `21/21`, Reviewer `11/11`.

## State trước/sau ở các block cố định

Verifier đọc block ngay trước receipt, block receipt và head mới. Trước tx, toàn bộ A/B khớp [pre-sign snapshot](./evidence/phase2-sepolia-b/review-0-pre-sign-2026-09-28.json). Ở receipt **chỉ** B milestone 0 đổi `Submitted (2) → Approved (3)`; B vẫn Active/current milestone 0, milestone 1 Pending. Evidence URI/hash/criteria/deadlines, rejection count `0`, allocation 300/700 mUSDC không đổi. B escrow token và contributed vẫn `1,000,000,000 raw = 1.000 mUSDC`, creator withdrawable/credited/withdrawn và refund pool/refunded `0`, reviewer contribution `1.000 mUSDC`. **Approve không giải ngân hoặc tạo credit.** A Registry/escrow/milestones/token/contribution/accounting khớp từng trường trước/sau và tại head mới. Snapshot hiện tại khớp receipt; chưa có finalize effect.

[Indexer one-shot replay](./evidence/phase2-sepolia-b/review-0-indexer-replay-2026-09-28.json) vào SQLite mới `/tmp/trustlaunch-review0-replay-2026-09-28.sqlite` tới block `11800191`: 2 projects, 6 activity. [Row check](./evidence/phase2-sepolia-b/review-0-indexer-row-2026-09-28.json) xác nhận đúng tx hash, B project ID, block `11800177`, log index `38`, event name và `approved=true/rejectionCount=0`. SQLite cũ theo `.env.local` không còn trong `/tmp`; replay mới chứng minh projection có thể dựng từ on-chain logs, không chứng minh local API/watch liên tục hay hosted indexer.

## Browser closure và RPC isolation

User đã gửi ảnh dApp sau **Đọc lại từ chain**: Project B tại block `11800255`, Reviewer/Sepolia, Active, 1.000/1.000 mUSDC, milestone 0 Approved, creator credit/refund 0; Project A tại block `11800264`, Funding, 0/1.000 mUSDC, milestone 0 Pending, creator credit/refund 0. Ảnh gốc nằm trong hội thoại, chưa có file trong workspace.

[Read-only RPC comparison và Finalize 0 simulation](./evidence/phase2-sepolia-b/finalize-0-browser-isolation-preflight-2026-09-28.json) đọc riêng từng escrow tại **đúng block browser tương ứng** và so toàn bộ Registry identity, mọi project field, cả hai milestone, escrow token, contribution/allowance/refundClaimed của Creator/Reviewer với baseline Review 0 receipt: A/B khớp từng trường. Head `11800355` vẫn khớp; Creator nonce `21`, Reviewer nonce `11`, pending bằng latest, không thấy giao dịch ví mới. Browser A+B Reload/isolation được đóng tại đây.

Checkpoint Review 0 đã đóng. [Finalize 0 preflight](./PHASE2_PROJECT_B_FINALIZE_0_PREFLIGHT_2026-09-28.vi.md) là bước chuẩn bị riêng; **Finalize 0 signing gate vẫn CLOSED**, chưa có transaction Finalize. Phase 2 và hosted continuous indexer chưa PASS. Không gửi lại Review 0 nếu tab cũ còn hiển thị Submitted; receipt on-chain đã success.
