# Phase 3 frontend Step 3 — review decision

Ngày 2026-10-05, Asia/Saigon. Baseline `main`, `13193a7ccf01a8d33dc35509d0bd06a49b48b903`; Step 2 có 283 frontend tests. Scope chỉ active review/public readback và Approve/Reject. Không sửa contracts, deploy, giao dịch Sepolia, commit hoặc push.

## Discovery và active review UX

Reuse bounded Step 2 discovery: targeted ReviewProposed/ReviewAccepted logs, windows <=2,000 blocks, <=20 log calls/tranche, <=10 project candidates/page, hydration concurrency <=4. Không thêm event stream, Registry enumeration hoặc unbounded scan. Invitations chỉ render unaccepted records; Active reviews có current accepted reviews và latest settled records read-only trên trang đã hydrate. Cursor/coverage/pagination và direct Project ID giữ nguyên. Đây không phải full historical attempts archive; old reviewer không có quyền trên latest replacement reviewer.

Card chứa Registry project ID/fallback title, creator, milestone ID/số hiển thị, attempt, assigned wallet, exact deadline UTC+07:00, immutable criteria/evidence hashes, current evidence URI, current escrow milestone/project state, collateral lock và action reasons. Public project panel đọc được khi không wallet; observer chỉ đọc. Approved khác accepted invitation. Quá hạn chưa xử lý không bị gọi TimedOut. Metadata title/criterion được fetch độc lập; chỉ hiển thị verified criterion khi cả metadata hash và criterion hash đúng. Endpoint failure/mismatch không được gắn badge verified.

## Evidence và rationale

HTTPS và validated IPFS external links dùng gateway `https://ipfs.io/ipfs/`, `noopener noreferrer`, không iframe/script. Unsafe URI chỉ text; hashes/URI wrap và copy full. Frontend không fetch/verify evidence bytes, copy nói rõ. Reviewer phải chọn acknowledgment đã kiểm tra tiêu chí/tài liệu đúng hash bằng nguồn khác trước confirmation. Current URI có thể thuộc attempt mới; hash trong card thuộc immutable review snapshot.

Thời điểm submit suy ra `snapshot.deadline − 48h`; label nói rõ derived, không giả event timestamp. Coordinator policy 48h đã được verified trong read group.

Rationale bắt buộc non-whitespace. CRLF/CR normalize LF, giữ nguyên whitespace còn lại, Keccak256 exact UTF-8. Preview text/hash và tải `.txt` bằng cùng normalized text. Chỉ nonzero bytes32 hash đi on-chain qua actual `recordDecision(reviewId, approved, rationaleHash)`. Plaintext chỉ memory, không automatic storage/pinning hoặc promise phục hồi từ contract.

## Role gates, preflight và attempt binding

Controls chỉ reviewer assigned của current accepted open review. Enabled khi connected verified network, fresh snapshot, Active/Submitted/current milestone/count, exact evidence/criteria/deadline, active matching collateral lock và chain timestamp <=deadline. Không gate decision theo eligibility/capacity hoặc minimum principal mới; obligation đã nhận vẫn có thể quyết định sau slash ở project khác.

Prepared action lưu project/review ID và toàn bộ immutable snapshot: milestone, attempt, deadline, evidence/criteria hashes. Modal đóng/clear trên wallet/network/in-flight invalidation hoặc identity change. Fresh gateway preflight acquire head B, re-read Registry/escrow/Coordinator/Staking cùng B, kiểm tra current action against prepared identity; mismatch báo **Review attempt has changed. Reload current state before signing.**, không write. Simulation cùng B; selected provider/account/network/session kiểm tra lại ngay trước signing. Old action không được retarget vào attempt mới, kể cả assigned wallet giống nhau.

Exact boundary: chain D−1 và D cho phép decision; D+1 chặn. Date.now không cấp hoặc thu quyền. Status near-deadline lấy snapshot chain, không automatic local timeout. Contract/inclusion là authority cuối cùng.

## Approve, Reject và transactions

Buttons explicit **Approve milestone** / **Reject milestone**, tách dọc, >=44px. Confirmation ghi approving/rejecting, project/milestone ID/attempt/reviewer/D và evidence/criteria/rationale hashes. Reuse ReviewConfirmation focus trap, Escape, focus return.

Lifecycle reuse Preparing → wallet confirmation → Submitted/Confirming/hash → Confirmed. Approve dùng bool true, reject false; không ERC20 approval và không gọi escrow trực tiếp. Approve không auto finalize/withdraw. Reject1 escrow Rejected, reject2 Failed/Refundable; UI hiển thị actual getter, không locally project một outcome chung.

Operation lock/unknown hash chặn duplicate decisions. Unknown confirmation giữ original sender, chain, decision, project/milestone/attempt và rationale/hash; receipt-only recheck không resend. Wallet change không chuyển tx identity sang wallet mới. Hash/context giữ trong mounted controller, chưa persist full reload.

Sau receipt hoặc receipt recheck, minimum block watermark và generation invalidation buộc staking/reward account read tại >=receipt; discovery/project hydration cùng account B đọc lại coordinator, escrow và lock. Staking T/L/A/N/K đọc getters, không hard-code unlock. `rewardCredit(wallet)` read-only cùng account snapshot; reward available khác token đã claim, không claim controls.

Forwarding/simulation/reverted receipt không optimistic settlement/unlock/reward. Error giữ authoritative pre-transaction state đến refresh; manual refresh có. Actual decision custom errors được map Vietnamese, gồm NotAssignedReviewer, ReviewExpired, DuplicateDecision, InvalidRationaleHash, EscrowStateMismatch và nested escrow errors; không invent AttemptNotActive ABI error.

## Tests và validation

**310 frontend tests PASS**, 38 files, 27 thêm so với 283 baseline; Phase 1/2 và Step 1/2 regressions vẫn PASS. **6 indexer tests PASS**, source/index schema không đổi.

- U/G: approve/reject calldata pinned B, D−1/D/D+1, browser clock ahead, wrong wallet/network/zero hash, stale attempt replacement, no capacity/minimum decision gate, deterministic rationale, unknown receipt/hash/recheck no resend, forwarding simulation atomic failure.
- C: active/public card fields, acknowledgment/nonempty rationale, explicit approve/reject confirmation, focus trap, successful refresh/account/collateral/reward readback, unknown duplicate prevention/context, wallet/network invalidation, prepared replacement clear, attempt2 rejected Failed readback, safe links, verified criterion and mismatch.
- B/I: real disposable Anvil proposal → stake → accept → approve/reject, receipts and chain readback; keyboard Tab/Escape/focus return, observer/public, wrong network, focus0 wallet requests; 320/375/768/1280px without horizontal overflow/page errors.

PASS commands: `bun run test`, `test:indexer`, `lint` (tsc --noEmit; repository has no ESLint command), `check:deployment-scripts`, `check:phase2-scripts`, `check:pinning-scripts`, `check:review-step2-scripts`, `build`, `check:public-runtime`; `node --check scripts/browser-review-step3-smoke.cjs`, `git diff --check`. Production runtime contains no local RPC/API/server secrets; historical pinned snapshot valid. No full Forge rerun/security-review claim because contracts untouched.

## Browser reproduction và evidence

Reuse `setup:review-step2-anvil` on fresh loopback Anvil31337, port18546; fixture `/tmp/trustlaunch-step2-anvil.json`. Vite port4302 với explicit dev chain31337/RPC/Registry/token/Coordinator/Staking/deployment-block env từ fixture; không đổi production env/manifests. `bun run smoke:review-step3-browser` dùng externally available Playwright/Chromium như Step 2, loopback injected unlocked test wallet với gas margin25%.

Durable [browser/receipt evidence](./evidence/phase3-step3/anvil-browser-2026-10-05.json) ghi toàn bộ tx hashes, sender/target/calldata rationale/review IDs, receipt B/hash và final getter readback. Screenshots local `/tmp/trustlaunch-step3-approve.png`, `/tmp/trustlaunch-step3-reject.png`; logs `/tmp/trustlaunch-step3-{setup,browser,tests,build}.log` ephemeral.

Hai decision receipts: approve block28 `0x8128f9aa7b1027487a978e1fd8b3f984c80ff3bb6b38eaed429e0ee6d4770678`; reject block29 `0x29bee217bdaec08a6e086d8f45eab1ec54d1762144d0b0d5c1318e64cba17d18`. Final block29 hash `0x7dacc9d8ca2696dae63438fcfd57e765bbd31116b2de73b8b86b9da3d941a212`. Before decisions T250/L200/A50/N2; after approve L100/A150/N1; after reject **T250/L0/A250/N0**, rewardCredit20 mUSDC. Escrow approve state3 Approved; reject1 state4 Rejected. Both success receipts verified; no finalize/claim transaction.

## Limitations, performance và deferred scope

- Browser fixture vẫn có baseline historical-activity duplicate-key React warnings với synthetic project IDs (đã ghi Step2); không page exception/protocol effect, không sửa unrelated history.
- Full reload hash/rationale persistence và historical attempt archive chưa implement. Discovery bounded/page coverage không bảo đảm mọi active project visible trên một page; direct ID luôn có.
- Evidence byte verification chưa implement; explicit acknowledgment fallback theo frozen design. Criterion metadata fetch có failure/mismatch labels, không là on-chain permission source.
- Real Anvil attempt2 reject, exact-deadline inclusion và downstream fault-contract integration chưa chạy; tương ứng C/G/U assertions có, không claim I coverage. Keyboard/viewport smoke không thay full screen-reader/200% zoom/live-wallet audit.
- Reuse same-block read infrastructure; không thêm critical getLogs ở decision preflight. Metadata fetch ngoài critical chain reads; reward adds một logical getter trong cùng account parallel/multicall group. Không đo full Sepolia cold/warm/p95/read budget; không claim performance target đạt từ Anvil pinned eth_call fallback.
- Timeout/retry, reward/refund/slash compensation claims và Sepolia acceptance chưa bắt đầu. No integration blocker discovered; contracts nguyên vẹn. Default Phase3 Sepolia deployment vẫn unconfigured.

## Files và Git

Created: `frontend/src/features/reviewer/ReviewDecisionCard.tsx`, `frontend/src/blockchain/reviewDecision.test.ts`, `frontend/scripts/browser-review-step3-smoke.cjs`, report này và durable browser evidence JSON.

Modified: blockchain `reviewModel.ts`, `reviewGateway.ts`, `reviewerGateway.ts`, `reviewerModel.ts`, `reviewFixtures.test-support.ts`, `reviewGateway.test.ts`, `reviewerGateway.test.ts`; reviewer `ProjectReviewerPanel.tsx`, `ReviewerInvitations.tsx`, `ReviewTransaction.tsx`, `ReviewLifecycle.test.tsx`; `SepoliaReviewerPage.tsx`, `scripts/browser-reviewer-smoke.cjs` (reward getter fixture ABI), `package.json` (Step3 browser command), acceptance matrix chỉ Step3 decision rows/status summary.

Tracked edits unstaged, new files untracked; branch main. Không commit/push/stage. Contracts, lockfile, deployment manifests và indexer source không sửa. Pre-existing untracked `frontend/poc/`, `frontend/public/assets/trustlaunch-brand-source.png.png`, `docs/PHASE3_FRONTEND_DESIGN.vi.md` giữ nguyên, không include vào task.

**PHASE 3 FRONTEND STEP 3 = IMPLEMENTED / TESTED**

**REVIEW DECISION APPROVE/REJECT = COMPLETE**

**PHASE 3 FRONTEND TIMEOUT/RETRY = NOT STARTED**

**PHASE 3 FRONTEND REWARD/REFUND = NOT STARTED**

**PHASE 3 SEPOLIA ACCEPTANCE = NOT STARTED**

**PHASE 3 = IN PROGRESS**
