# Phase 3 frontend Step 4 — timeout và retry

Ngày 2026-10-05, Asia/Saigon. Baseline `main`, `86d21506804e6d9759854d5851c740c58d4d5f53`. Scope chỉ timeout/retry; không sửa contracts, deploy Sepolia, claim reward/refund/slash credit, commit hoặc push.

## Overdue và permissionless timeout

Đối chiếu actual ReviewCoordinator `settleTimeout`, `_matches`, `_reconciled`; ReviewerStaking `settleLock`; MilestoneEscrow `processMilestoneTimeout` và `submitEvidence`. Deadline exact: decision hợp lệ khi chain timestamp <= D; timeout chỉ > D. D−1/D không có timeout CTA; D+1 có “Quá hạn — chưa xử lý timeout”, không gọi TimedOut từ đồng hồ. Refresh thủ công lấy chain time; local clock không chuyển protocol state.

CTA **Xử lý review quá hạn** dành mọi ví đúng mạng: Creator/reviewer/observer. Public disconnected có CTA disabled và hướng kết nối ví. Không dùng ngôn ngữ phạt chủ quan. Confirmation ghi project/milestone/attempt/review ID, assigned reviewer, D và actual configured slash. Reuse modal focus trap/Escape/focus return.

Ngay trước ký: acquire head B; verify Registry identity/bindings, Coordinator project/current accepted openReview/reserved reward, immutable prepared review ID/snapshot, escrow compatible state, timestamp > D, matching lock/beneficiary. Simulation `settleTimeout(reviewId)` cùng B; verify provider/account/network/session trước simulation và trước write. Không caller-role restriction. Fresh decision-settled state chặn timeout; timeout-settled state chặn decision. Impossible reconciliation fail closed; không retarget old prepared action.

Direct escrow timeout1 + new retry submission được nhận diện là old economics pending. Reconciliation xử lý ID cũ, không gửi timeout vào D/evidence mới; proposal2 vẫn bị khóa khi openReview cũ còn tồn tại. Defensive Approved/Released reconciliation branch không reachable trong ordinary one-open-review flow; không mở thêm authority frontend.

## Settlement và collateral readback

Sau receipt canonical hoặc receipt-only recheck, controller invalidate pre-receipt generations và refresh minimum block >= receipt. Coordinator/escrow/locks/slash constant/Creator global slashCredit được đọc cùng B; connected wallet staking T/L/A/N/K dùng cùng snapshot. Timeline lấy tối đa hai actual canonical review IDs, review records và locks của milestone hiện tại, reuse records đã đọc. Không thêm critical log stream hoặc indexer.

Chỉ khi ReviewState TimedOut + collateral Settled/timedOut được đọc từ chain mới hiển thị inactivity slash. Số tiền từ `INACTIVITY_SLASH()`; không gọi toàn bộ bond100 là bị slash. Copy: “Reviewer đã nhận nhiệm vụ nhưng không đưa ra quyết định trước hạn.” Compensation read-only là **tổng credit của Creator**, có thể từ nhiều projects; không claim hoặc gán global balance thành riêng project.

Real attempt1: T100/L100/A0/N1 → T90/L0/A90/N0/K0, slash10 và Creator credit10. Capacity không được giả tăng lên1: principal90 dưới minimum100. Real attempt2 reviewer B sau timeout cũng T90/L0/A90/N0/K0. Final global Creator credit20; rewardCredit của cả A/B =0. Pending withdrawal/other locks không được local decrement; tất cả summary lấy getters.

## Retry, stale state và identity

Timeout1 làm escrow Rejected/count1 với retryDeadline48h. UI “Attempt 2 — Chưa bắt đầu · Đang chờ evidence mới”, exact retryDeadline, hướng existing milestone evidence flow. Không tạo evidence uploader mới. Creator gửi evidence trước/đúng retryDeadline; Submitted/count1/D mới mới cho mời reviewer2. Admission vẫn >=24h.

Reuse Step2 propose/accept gateway: candidate economics không gate proposal, unstaked B được mời; acceptance CURRENT stake/available/capacity/pending withdrawal và named proposal recheck cùng B, khóa fresh bond theo attempt2 ID. Same reviewer được phép theo actual address exclusions; vẫn cần fresh eligibility.

Timeline giữ attempt1/2 với actual IDs, reviewer, D, outcome và settled slash. Current proposal/decision components key theo proposal/review identity; old reviewer A được giữ read-only trong bounded dashboard history, không bị mất chỉ vì latest reviewer B thay đổi. Decisions sau D không còn được offer. Prepared decision đóng khi settlement/deadline/identity đổi; rationale/ack reset khi identity đổi. Proposal confirmation đóng khi milestone/count/deadline đổi; gateway binds UI proposal vào prepared evidence/criteria/D/attempt để tránh retarget.

Attempt2 terminal outcome → **Đã hết lượt review lại**, no invite3. Creator-missed-retry terminal cũng exhausted; passed retryDeadline nhưng chưa processed chỉ nói đã qua hạn evidence, không fabricate on-chain terminal state.

## Transactions và errors

Reuse Preparing → Wallet confirmation → Submitted/Confirming → Confirmed hoặc **Chưa xác định được trạng thái xác nhận**. Hash/sender/chain/review snapshot được giữ trong mounted controller, không gắn sang wallet mới. Unknown polling không optimistic TimedOut/slash; unresolved guard khóa duplicate submissions. Kiểm tra lại giao dịch chỉ receipt lookup, không resend, rồi refresh chain.

accountsChanged/chainChanged invalidate prepared timeout/proposal/accept/decision controls; Sepolia bắt buộc cho production writes, Anvil31337 chỉ explicit dev. Actual errors dùng ABI và Vietnamese mapping, thêm DeadlineNotReached và RetryUnavailable. Contract **không có RetryExhausted, AttemptNotActive, ReviewNotExpired hoặc WrongReviewer**: không invent ABI/errors; exhaustion là getter-based UX.

## Validation và browser evidence

**337 frontend tests PASS**, 40 files (27 thêm so với310); **6 indexer tests PASS**, indexer không sửa. PASS: `bun run test`, `test:indexer`, `lint` (`tsc --noEmit`, không ESLint riêng), `check:deployment-scripts`, `check:phase2-scripts`, `check:pinning-scripts`, `check:review-step2-scripts`, `build`, `check:public-runtime`, `node --check scripts/browser-review-step4-smoke.cjs`, `git diff --check`.

U/C/G gồm D−1/D/D+1, public overdue, all permissionless roles, direct timeout + resubmission reconciliation, impossible/duplicate settlement, actual slash/account readback, decision/timeout orderings, unique prepared identity, same-wallet retry, evidence prerequisite, exhaustion, wallet modal invalidation, unknown timeout hash/duplicate prevention/receipt-only recheck. Existing Phase1/2/Step1–3 regressions vẫn PASS.

Real disposable Anvil31337 + Chromium/Playwright + unlocked injected local test wallet: project → invite A → stake100 → accept1 → mine D+1 → observer timeout → actual slash/collateral/credit readback → new retry evidence → invite unstaked B → stake100 B → accept2 → old A read-only → mine D2+1 → timeout2 → Failed/Refundable/exhausted/no invite3. Retry evidence dùng existing escrow method bằng local fixture wallet; **không claim browser evidence uploader acceptance**. Keyboard trap trên accept/timeout; project timeline tại **320/375/768/1280px**, no horizontal overflow/page exception.

Durable [structured evidence](./evidence/phase3-step4/anvil-browser-2026-10-05.json): local addresses/deployment block, both attempt IDs, all browser transaction hashes/calldata/senders/targets/canonical receipt blocks/timestamps, retry evidence receipt, final pinned Coordinator/escrow/staking/account/reward/credit readback. Final block31, hash `0x4384cfbc1532f21cec1ebba0dc8215b963d075b140e8abe70f9693ae60b3883b`, timestamp1791525580. This is **Anvil evidence, NOT Sepolia acceptance**.

Reproduce fresh `anvil --host 127.0.0.1 --port 18547 --silent`; from frontend `ANVIL_RPC_URL=http://127.0.0.1:18547 bun run setup:review-step2-anvil`. Fixture `/tmp/trustlaunch-step2-anvil.json`; Vite port4303 with explicit `VITE_ONCHAIN_CHAIN_ID=31337`, `VITE_SEPOLIA_RPC_URL`, Registry/token/Coordinator/Staking addresses and deployment blocks from fixture. `SMOKE_ORIGIN=http://127.0.0.1:4303 bun run smoke:review-step4-browser`, Playwright/Chromium module/executable/library env per local tooling. No production env/manifests changed. Local logs `/tmp/step4-{setup,tests,build}.log` and browser JSON ephemeral; durable artifact above.

## Limitations và Git

- Browser vẫn có pre-existing React duplicate-key console warnings từ Phase2 historical activity trên synthetic local projects; không page exception, không sửa unrelated history.
- Direct-first escrow/reconciliation scenarios có U/G, chưa real browser I; exact D inclusion có U/C/G, real Anvil chỉ D+1.
- Timeline bounded hai attempts của **current milestone**, không full prior-milestone archive/query selector. Discovery giữ existing windows/cursor/page bounds.
- Hash/rationale không persist full reload; same mounted controller giữ pending history. Không claim live-wallet/reorg/full screen-reader/200% zoom acceptance.
- Public Sepolia request budgets/p95 chưa đo. Anvil dùng pinned eth_call fallback; extra bounded history/slash getters không là proof Sepolia performance target.
- Baseline direct escrow timeout vẫn hiện qua Phase2 flow; accepted economics cần Coordinator reconciliation. Unaccepted proposal expiry/cancel cleanup vẫn ngoài slice, TIMEOUT04 giữ PLANNED; không slash reviewer chưa accept.
- No integration blocker found. Contracts, deployment manifests, lockfile, indexer unchanged; không rerun Forge/security review.

Created: `frontend/src/features/reviewer/ReviewTimeoutCard.tsx`, `ReviewTimeoutCard.test.tsx`, `frontend/src/blockchain/reviewTimeout.test.ts`, `frontend/scripts/browser-review-step4-smoke.cjs`, report và evidence JSON.

Modified: `frontend/package.json`; blockchain `reviewModel.ts`, `reviewGateway.ts`, `reviewGateway.test.ts`, `reviewerGateway.ts`, `reviewerModel.ts`, `reviewDiscovery.ts`; reviewer `ProjectReviewerPanel.tsx`, `ReviewerInvitations.tsx`, `ReviewCards.tsx`, `ReviewCards.test.tsx`, `ReviewDecisionCard.tsx`, `ReviewTransaction.tsx`, `ReviewLifecycle.test.tsx`; timeout/retry rows acceptance matrix.

`main`; tracked edits unstaged/new files untracked; không commit/push/stage. Preserve unrelated untracked `frontend/poc/`, `frontend/public/assets/trustlaunch-brand-source.png.png`, `docs/PHASE3_FRONTEND_DESIGN.vi.md`.

**PHASE 3 FRONTEND STEP 4 = IMPLEMENTED / TESTED**

**TIMEOUT + RETRY = COMPLETE**

**PHASE 3 FRONTEND REWARD/REFUND = NOT STARTED**

**PHASE 3 SEPOLIA ACCEPTANCE = NOT STARTED**

**PHASE 3 = IN PROGRESS**
