# Phase 3 frontend Step 5 — reward, unused budget và inactivity compensation

Ngày 2026-10-05, Asia/Saigon. Baseline `main`, `16986f2c16b8ceace2115d78f7b6a912bf42d277`. Scope chỉ financial readback/claims, terminal budget cleanup bắt buộc, tests và local evidence. Contracts nguyên vẹn; không deploy public/frontend, không gửi Sepolia transactions, không bắt đầu Sepolia acceptance, không commit/push/stage.

## Accounting và UX

Đối chiếu đầy đủ frozen frontend design/matrix, hai implementation reports, core security review, Step3/4 reports và actual `ReviewCoordinator.sol`/`ReviewerStaking.sol` (escrow terminal predicates cũng đối chiếu source). Không thêm accounting/claim API hoặc custom errors suy đoán.

| Khoản | Nguồn chain / scope | UI / write |
|---|---|---|
| Reviewer reward | Coordinator `rewardCredit(account)`, global per wallet | Reviewer dashboard: **Claimable reviewer reward**, nhãn **Reviewer reward available across Phase 3 projects**; `claimRewards()` nhận toàn bộ credit |
| Unused reviewer budget | Coordinator `getProject(projectId).refundable`, project-specific | Public project summary; chỉ Creator thấy claim `claimProjectRefund(projectId)` |
| Inactivity compensation | Staking `slashCredit(account)`, global per beneficiary | Creator account card tại dashboard và project của mình; nhãn **Global wallet credit**; `claimSlashCredit()` tại **ReviewerStaking**, không Coordinator |

Ba causes/amounts/actions tách biệt, kể cả một ví vừa Creator vừa Reviewer. Không generic Available balance; không cộng reward/compensation vào principal/contributor funds. Reward chỉ từ quyết định approve **hoặc reject** hợp lệ đã settle; accept chưa kiếm reward, timeout không success reward. Compensation copy: “Khoản này được ghi nhận vì reviewer đã nhận nhiệm vụ nhưng không đưa ra quyết định trước hạn.” Không subjective punishment.

Project financial summary hiển thị funded ban đầu theo verified registered terms `2 × milestoneCount × REWARD_PER_REVIEW`, available/reserved/refundable từ same-block getters. Không derive used/paid amount từ residual hoặc global credit. Raw buckets/B/hash ở diagnostics. Six-decimal bigint formatting reuse `musdc`, ví dụ12.345678 mUSDC; không float hoặc raw units primary. Wallet token balance hiển thị theo snapshot và refresh sau claim; receipt + protocol credit vẫn là authority.

## Refund eligibility và hai giao dịch

Actual `closeProjectBudget` yêu cầu registered/notclosed, escrow **Completed hoặc Refundable**, `openProposal == 0`, `openReview == 0`, reserved0. Approved chưa finalized vẫn Active và không terminal. Proposal/accepted/retry/old terminal economics chưa cleanup đều khóa; không chỉ milestone status text. Closed/refundable chưa được suy từ available.

Creator panel có **Chốt ngân sách reviewer** → receipt/readback `closed/refundable` → **Claim unused reviewer budget**, hai confirmations và hashes riêng, không auto-claim. Contract close permissionless; UI placement primary tại Creator, gateway không đặt creator-only authority giả cho close. Zero-available close vẫn hợp lệ; claim0 khóa. Reward credit reviewer chưa claim không chặn close/refund và không bị clawback. Refund khác contributor escrow refund.

## Preflight, identity và transaction handling

Mỗi action lưu kind/amount/project context. Ngay trước write: verify selected provider/current account/network/session; fresh `gateway.read(account)` cho global credit hoặc `readProjectReview(projectId,account)` cho refund/close. Tất cả authorization/amount/Registry identity/coordinator buckets/escrow terminal fields cùng block B và canonical hash. Account reads verify code/bindings/token decimals/policy; refund identity match Registry/escrow/Coordinator. Simulate actual selector tại B; verify signer/session lần nữa trước ký. Production cần Sepolia11155111; Anvil31337 chỉ explicit dev config.

Own global credit>0; refund caller=verified Creator, closed+cleanup complete và current refundable>0. Nếu current amount khác confirmation amount, không sign; yêu cầu đọc lại/xác nhận mới. Không dùng stale UI balance cấp quyền. No approval cho ba claims hoặc close.

Reuse mounted transaction controller serializes tất cả writes: Preparing → Wallet confirmation → Submitted/Confirming → Confirmed hoặc **Chưa xác định được trạng thái xác nhận**. Operation/unresolved hash khóa duplicate và cross-type submission. Giữ original sender/chain/hash/kind/amount/project context qua account change; history giờ giữ full typed action thay vì chỉ string kind, nên refund/compensation hashes không overwrite context. Hash truncate, accessible full title và copy. **Kiểm tra lại giao dịch** chỉ lookup receipt + canonical hash rồi refresh, tuyệt đối không resend.

Receipt watermark và generation invalidation refresh account token/credit + project financial snapshot tại >=receipt block. Không optimistic zero; refreshing giữ last confirmed value và khóa dependent writes. Success receipt/readback RPC fail giữ Confirmed/hash và balance cũ, manual refresh mới cập nhật. accountsChanged/chainChanged invalidates prepared dialogs và reload own slices; không sign prepared action của ví A bằng ví B. Modal reuse focus trap/Escape/focus return, full-width44px financial buttons, textual disabled reasons và aria-describedby. Actual NothingToClaim map theo từng claim, Unauthorized/OutstandingReview/ProjectNotTerminal/AlreadyClosed/token errors map Vietnamese, raw details chỉ diagnostics.

## Validation và regression

**379 frontend tests PASS**, 40 files, **42 tests thêm** so với337 baseline. **6 indexer tests PASS**, indexer không sửa. Typecheck/lint repository là `tsc --noEmit` (không ESLint riêng).

- G/C: reward/compensation authoritative getters, six decimals, positive/zero/unknown amounts, amount-changed re-confirmation, correct target/no args/no allowance, Creator authorization, terminal same-block preflight, active proposal/review/reserved/Approved/retry blocks, zero close, Refundable gate, failed/repeated claims, new credit later.
- C: three balances/actions/global-vs-project separation, observer no creator buttons, account/network modal invalidation, confirmed-readback failure giữ credit/hash, independent serialized history amounts/hashes.
- C/G: **mỗi claim class** unknown polling/hash retention/duplicate blocking/receipt-only recheck/readback, wrong chain/current signer checks, keyboard confirmation guards. Failure fixtures mock revert/readback; không claim đã chạy fault-token integration mới.
- I/B: real local two-project approvals→global reward20→claim; separate accepted timeout→credit10→Creator compensation claim; Completed terminal close/refund10 trước reviewer reward claim; exact token/protocol deltas.

PASS commands: `bun run test`, `test:indexer`, `lint`, `check:deployment-scripts`, `check:phase2-scripts`, `check:pinning-scripts`, `check:review-step2-scripts`, **`check:review-step5-scripts`**, `build`, `check:public-runtime`; `node --check scripts/browser-review-step5-smoke.cjs`, local Step5 browser, existing production public browser smoke, `git diff --check`. Public smoke live/primary429/primaryTimeout/offline đều PASS, zero transaction requests/page exceptions/local API violations. Production assets không ship Anvil RPC hoặc local API. Existing Phase1/2/Steps1–4 test regressions PASS; contracts không rerun Forge hoặc security audit vì không sửa source.

## Browser evidence và reproduction

[Structured Anvil evidence](./evidence/phase3-step5/anvil-browser-2026-10-05.json): **ANVIL ONLY — NOT SEPOLIA ACCEPTANCE**. Ghi local31337 addresses/deployment block,15 browser preparation+claim transactions (sender/target/decoded args/canonical block/hash/timestamp), finalize receipt, mỗi financial claim before/after pinned protocol + token balance. [Production browser regression](./evidence/phase3-step5/public-browser-read-only-2026-10-05.json) chỉ Sepolia **reads**, không Phase3 acceptance/write.

| Write | Receipt block | Hash |
|---|---|---|
| `closeProjectBudget` | 33 | `0x2631dd1fd592e855f13975d55dc3e365915c3218eeaf372a1a2d9465607657fd` |
| `claimProjectRefund` | 34 | `0xa8c2b5da6c854791759778798ecfc57530baafb0f433682d0dd92ae04a2b808c` |
| `claimRewards` | 35 | `0xf59a2436c13bea812316435f4090a0bbbf192b45e31037d469861ca62b1e64c6` |
| `claimSlashCredit` | 40 | `0x6f6ddbaae13b8240998daa99c4251d3e7662c985c65191b928398586e07ac7fd` |

Flow A: hai real accepted/approved projects ghi reviewer global20; claim20→0, token800→820 mUSDC. Flow C: finalize project0→Completed, available10→close refundable10; close không token movement; claim refund10→0, Creator token8640→8650; global reviewer credit20 vẫn nguyên trước reward claim. Flow B: accepted reviewer timeout được xử lý qua browser; reward0, Creator own global slashCredit10; claim10→0, token8650→8660 mUSDC. Không gán global reward20 vào project0. UI zero credit/refundable sau authoritative readback được browser assert, không chỉ button busy/disabled.

Browser **320/375/768/1280px** trên dashboard/project financial cards: không horizontal overflow/page exception; Tab trap/Escape/return focus, observer Creator-action gates, wrong-network disabled, focus/visibility0 wallet requests sau explicit chainChanged read hoàn tất. Screenshots ephemeral `/tmp/trustlaunch-step5-{reward,budget,compensation}.png`; logs `/tmp/step5-{tests,setup,browser,build,public-runtime,public-browser}.log`.

Reproduce: fresh `anvil --host 127.0.0.1 --port 18548 --silent`; `ANVIL_RPC_URL=http://127.0.0.1:18548 bun run setup:review-step5-anvil` trong frontend. Fixture `/tmp/trustlaunch-step5-anvil.json`. Start Vite port4304 với explicit dev chain31337/RPC/Registry/token/Coordinator/Staking + registry deployment block2/coordinator block3 từ fixture; không sửa env/manifests. `bun run smoke:review-step5-browser` mặc định origin4304, external Playwright/Chromium module/executable/libs như Step2–4; inject unlocked local accounts,25% gas margin. `STEP5_EVIDENCE_PATH` cho output khác. Setup dùng artifacts có sẵn, không sửa/deploy public contracts.

## Limitations và remaining review

- Mounted controller history/hash context chưa persist full reload hoặc route unmount (baseline behavior). Không coi displayed historical hint là authorization; cần future final review cho persistence/reorg/live-wallet races.
- Local browser giữ pre-existing React duplicate-key console warnings từ baseline historical rows của synthetic projects; không page exception và không sửa unrelated history.
- Không full canonical payout-event archive hoặc project credited/paid totals; getter0 không được gọi “đã nhận toàn bộ trong lịch sử”. REWARD04 còn PARTIAL vì event attribution/history chưa tải. Multiple-project compensation có C, real I/B fixture chỉ một timeout; fault-token payout/reverted receipt restore integration không chạy mới, chỉ mock frontend failure và inherited reviewed contract evidence.
- Browser Completed refund path chạy real; Refundable close/claim gate có C/G, không mới real terminal Refundable financial claim. No full screen-reader/200% zoom/live-wallet acceptance.
- Global claim amount có thể thay đổi giữa signing/inclusion do credit mới, contract nhận toàn bộ current own credit; confirmation/preflight bound display nhưng không invent partial-claim API. Chain receipt/readback là kết quả cuối.
- Financial reads direct/getters, không backend/unbounded discovery/new critical logs. Một extra slashCredit getter trong grouped account snapshot và milestoneCount trong project group. Reuse bounded existing project hydration, Anvil pinned eth_call fallback. Chưa đo Sepolia Phase3 cold/warm/p95 budgets hoặc public multicall performance mới; không claim frozen performance targets đạt.
- Các non-claim acceptance rows chưa chạy giữ nguyên trạng thái; **frontend core implementation checkpoint** không đồng nghĩa mọi final-review/matrix/production-acceptance row PASS. No frontend/contract integration blocker found; default production Phase3 vẫn chưa cấu hình deployment.

## File inventory và Git

Created (7):

- `frontend/src/blockchain/financialClaims.ts`
- `frontend/src/features/reviewer/FinancialClaimCards.tsx`
- `frontend/scripts/setup-review-step5-anvil.ts`
- `frontend/scripts/browser-review-step5-smoke.cjs`
- report này và hai JSON dưới `docs/evidence/phase3-step5/`.

Modified (14): `frontend/package.json`; blockchain `reviewerGateway.ts`, `reviewerModel.ts`, `reviewGateway.ts`, `reviewModel.ts`, `reviewerGateway.test.ts`, `reviewGateway.test.ts`; reviewer `ProjectReviewerPanel.tsx`, `ReviewerInvitations.tsx`, `ReviewTransaction.tsx`, `useReviewerAccount.ts`, `ReviewLifecycle.test.tsx`; `SepoliaReviewerPage.tsx`; acceptance matrix chỉ Step5 financial rows/status summary.

Branch main, tracked edits unstaged/new files untracked. Không commit/push/stage. Contracts, interfaces/libraries, deployments/manifests, lockfile, indexer source giữ nguyên. Preserve/exclude pre-existing untracked `frontend/poc/`, `frontend/public/assets/trustlaunch-brand-source.png.png`, `docs/PHASE3_FRONTEND_DESIGN.vi.md`.

**PHASE 3 FRONTEND STEP 5 = IMPLEMENTED / TESTED**

**REWARD / REFUND / COMPENSATION = COMPLETE**

**PHASE 3 FRONTEND CORE = IMPLEMENTED / TESTED**

**PHASE 3 FRONTEND FINAL REVIEW = NOT STARTED**

**PHASE 3 SEPOLIA ACCEPTANCE = NOT STARTED**

**PHASE 3 = IN PROGRESS**
