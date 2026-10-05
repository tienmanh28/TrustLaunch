# Phase 3 frontend Step 2 — proposal và acceptance

Ngày 2026-10-05, Asia/Saigon. Baseline `main`, `a15125eb93bb706e39ba0be72ed638f2707aad46` (`feat: add Phase 3 reviewer staking frontend`). Step 1: 212 frontend tests và 6 indexer tests PASS. Step 2 chỉ triển khai lời mời của Creator, discovery/display, reviewer chấp nhận, current stake/capacity preflight và public/role readback. Không commit/push; không Sepolia/site deployment hoặc giao dịch Sepolia.

Đã đối chiếu toàn bộ frontend design, frontend acceptance matrix, hai contract implementation reports, core security review, actual ReviewCoordinator/ReviewerStaking và Step 1 frontend. ABI Coordinator derive từ compiled artifact hiện có, checked against Solidity source. Không sửa contracts hoặc protocol APIs. Không phát hiện contract/API deficiency cần dừng implementation.

## 1. Creator proposal UX và validation

Project detail có `#review`: milestone hiện tại (số hiển thị và ID), lần đánh giá / 2, proposal state, proposed/assigned wallet, thời hạn và current open-review context. Creator có form **Mời reviewer**; confirmation **Gửi lời mời review** chứa Project ID, milestone, attempt, wallet, acceptBy dự kiến và immutable review deadline. Sau receipt, getter `acceptBy` thay estimate. Estimate = min(chainTime + 24h, D − 24h); equality còn đúng 24h được phép và có cảnh báo thời gian nhận có thể hết ở block tiếp theo.

Gates: connected wallet đúng Creator, đúng network, deployment/bindings/policy verified, enrolled project Active, current Submitted/count 0..1, không open proposal/review, current review Absent, chưa closed, available reward >= 10 mUSDC, admission window >= 24h. Address phải hợp lệ, khác zero/Creator/escrow/Coordinator/Staking; không ban smart-wallet address chỉ vì có bytecode. Wallet/network/session được kiểm tra lại trước simulation và trước ký.

**Stake, eligibility và capacity của candidate không phải proposal gates.** Không đọc candidate staking để cấp quyền proposal. Copy rõ reviewer có thể stake sau khi được mời. Candidate lookup warning-only không cần cho tính đúng đắn và không được thêm trong slice này. Transaction thực: `proposeReview(projectId, currentMilestoneId, reviewer)`.

## 2. Invitation discovery và display

`/sepolia/reviewer` có Invitations, chỉ dùng connected real provider account, không Demo wallet. Discovery dùng public canonical logs của configured Coordinator: `ReviewProposed` lọc `proposedReviewer`, `ReviewAccepted` lọc `assignedReviewer`. Không backend/indexer mới, không enumerate toàn Registry.

Start từ `VITE_SEPOLIA_REVIEW_COORDINATOR_DEPLOYMENT_BLOCK` khi có deployment evidence; config malformed/trước Registry bị reject. Khi chưa cung cấp, dùng Registry deployment block làm **safe lower bound**, có thể tốn nhiều tranches hơn nhưng không bỏ sót lịch sử. Block tương lai không được render thành empty inbox. Không có addresses accepted trên Sepolia mặc định; Step 2 không bật deployment giả.

- Mỗi window <= 2,000 blocks, hai streams concurrent 2; mỗi tranche <= 20 getLogs calls tổng, kể cả retry. Range rejection giảm window; không retry vô hạn.
- Cursor/coverage hiển thị rõ; incomplete khác empty. Có dừng tải, tải tiếp và phân trang; <= 10 candidates/page, hydration concurrency <= 4.
- Dedup theo candidate Project ID; duplicate/removed logs không cấp quyền. Mỗi card đọc live getProject/getProposal/getReview/Registry/escrow/lock/staking cùng B. Latest reviewer đã đổi thì không giữ old invitation như actionable.
- Cursor hash canonical mismatch reset toàn bộ candidates/coverage. Hash cuối snapshot được kiểm tra lại trước publish data. RPC/hydration failure hiển thị lỗi, không biến thành danh sách rỗng đã xác minh.
- Ô **Mở dự án bằng Project ID** hoạt động độc lập với logs và có public readback không cần wallet. Stake Step 1 không chờ discovery complete; cancelled/stalled discovery không khóa stake độc lập.

Cards dọc: project fallback ID, Creator, milestone/attempt, proposed wallet, acceptBy/D theo UTC+07:00, required bond **100 mUSDC**, available stake, active N / 4 và remaining capacity của đúng ví reviewer. Không gắn stake của Creator vào lời mời reviewer khác. Addresses checksum + truncate + copy full. States có chữ: Đang chờ reviewer / Đã hết hạn / Đã chấp nhận / Đã thay thế hoặc không còn hiệu lực. Accepted không có nghĩa milestone được approved. Khi chain time > D, accepted card ghi quá hạn, chờ xử lý; không tự slash/settle.

## 3. Acceptance preflight và economic re-check

Confirmation **Nhận đánh giá** giải thích khóa 100 mUSDC collateral, khóa khác phí đã chi, chỉ objective inactivity timeout có fixed slash 10 mUSDC; nhận lời mời không gia hạn D. Không ERC20 approval cho acceptance.

Ngay trước `acceptReview(proposalId)`, gateway acquire fresh head rồi đọc lại toàn bộ state:

1. Selected provider/account/chain/session vẫn đúng; connected account == proposed reviewer.
2. Latest proposal ID/open pointer/snapshot còn đúng; không expired theo **chain timestamp**, accept <= X và D−chainTime >= 24h.
3. Enrolled/compatible project, reserved reward đúng 10, review Absent; exact live milestone/evidence/criteria/count/deadline còn match.
4. CURRENT staking T/L/Q/A/N/K/isEligible và verified minimum/bond/capacity constants: T >= 100, A >= 100, N < 4, K > 0. Kiểm tra invariants A=T−L−Q, L=N×B và getter capacity; inconsistent data fail closed.
5. Simulation tại cùng B; verify signer và generation lại ngay trước wallet write. Inclusion race vẫn có thể revert; contract là ultimate authority.

Reasons chính xác gồm stake chưa đủ, stake khả dụng không đủ, pending withdrawal đang giữ stake, tối đa 4 reviews, wrong reviewer, stale proposal hoặc hết hạn. Plain preflight errors dùng typed Vietnamese error, không bị generic “Transaction failed” che mất lý do. Relevant nested Coordinator/Staking/escrow/Registry custom errors được map; diagnostic riêng, không raw error-name làm primary UX.

## 4. Atomic readback, roles và wallet lifecycle

Không optimistic assigned state. Chỉ getters sau receipt/canonical checks xác nhận acceptance/lock/count/available. Lock simulation/reverted receipt không làm local accepted state. Proposal reservation còn nguyên nếu accept lock fails.

Post-confirmation: record receipt minimum block theo account và chain; invalidate pre-receipt in-flight reads; refresh current wallet cả khi đã đổi account lúc pending. Staking summary được đọc tại B >= receipt; project panel và toàn bộ invitation cards hydrate Coordinator + staking **cùng B với refreshed account snapshot**. Receipt recheck cũng dùng cùng minimum-block flow. Hash/block của snapshot và receipt được kiểm tra canonical; stale read/error giữ data cũ có nhãn, khóa writes đến fresh read.

Creator thấy proposal controls; named proposed reviewer thấy acceptance; observer/unrelated wallet chỉ status, không accept action. Public project read không dùng cached/history data để cấp quyền. EOA Phase 2 behavior giữ nguyên. Chỉ thêm `break-words` vào existing reviewer-address mismatch notice để địa chỉ Coordinator dài không làm project overflow trên phone; không đổi Phase 2 financial gates/actions.

`accountsChanged`/`chainChanged`/disconnect invalidate account slice, invitation list, input/modal preparation và generation; old responses không overwrite ví mới. Generation guard chặn cả đổi A→B→A trước ký. Hash đã gửi vẫn giữ sender/chain/action ban đầu. Old read watchdog không overwrite account mới. Review controller key theo route Project ID, không unmount khi parent Registry refresh; hash đã gửi được giữ và writes khóa trong lúc Registry chưa verified. Manual refresh reload fresh account + invitations; focus/visibility không RPC hay wallet prompt.

## 5. Transaction lifecycle

Reuse `runTransaction` và Step 1 controller: Preparing → Wallet confirmation → Submitted/Confirming (hash) → Confirmed. Có double-click/operation lock. Unknown confirmation là **Chưa xác định được trạng thái xác nhận**, giữ hash/explorer/sender/chain/args, có manual chain read và receipt-only recheck, không auto resend. Receipt success nhưng readback lỗi giữ Confirmed/hash và disable dependent writes. Project transaction diagnostics tách khỏi primary copy.

## 6. Test evidence và validation

Final frontend: **283 PASS / 0 FAIL**, 37 files; **71 tests thêm so với baseline 212**. Existing 212 tests vẫn PASS, bao gồm Phase 2 project/escrow lifecycle, wallet reconnect/provider, receipt/hash, metadata, portfolio và transport regressions. Indexer: **6 PASS / 0 FAIL**, 21 assertions; indexed schema/data/code không đổi.

New suites: `coordinatorAbi.test.ts`, `reviewModel.test.ts`, `reviewGateway.test.ts`, `reviewDiscovery.test.ts`, `ReviewCards.test.tsx`, `ReviewLifecycle.test.tsx`; thêm coordinator discovery-block validation trong existing config suite. Existing reviewer page suite chỉ thêm isolated discovery mock/config field cho dependency mới, không bỏ tests hoặc nới financial expectations.

Coverage có useful assertions: Creator/non-Creator; malformed/zero/excluded address; unstaked candidate được propose; occupied slot; D−now24h equality±1; correct/wrong reviewer; X±1; stale proposal/snapshot; bond human formatting; top-up then accept; current Q/A and cap4 re-check; simulation lock fail atomic; same-block/hash; unknown hash for **both** methods; receipt-only recheck; post-confirmation readback; current-wallet refresh after original sender changed; cancelled/replaced/discovered candidates; reorg cursor reset; 20-call budget/window reduction/10-card hydration/concurrency4; partial coverage/direct ID; cancel/watchdog; late reads; account/chain/modal invalidation; focus0-RPC; keyboard trap/Escape.

Commands PASS:

- `bun run test`, `bun run test:indexer`.
- `bun run lint` = repository TypeScript `tsc --noEmit`; no separate ESLint configured.
- `bun run check:deployment-scripts`, `check:phase2-scripts`, `check:pinning-scripts`, `check:review-step2-scripts`.
- `bun run build`, `bun run check:public-runtime`: production assets không chứa local API/Anvil RPC/server secrets, pinned historical snapshot valid.
- `git diff --check` và contract/excluded-file scope checks.

### Browser + real local contract integration

`scripts/setup-review-step2-anvil.ts` chỉ chấp nhận fresh **Anvil 31337**, unlocked local test accounts, deploy disposable MockUSDC/Registry/Coordinator/child, seed hai enrolled Active/Submitted projects. Không keys, không sửa deployment manifests. `scripts/browser-review-step2-smoke.cjs` dùng Chromium/Playwright + injected test wallet qua loopback RPC và actual frontend gateways. Test wallet estimate gas với 25% margin; Anvil unlocked default exact estimate đã gây out-of-gas trong lần thử đầu, trace xác nhận, fixture được sửa. Không contract/API change cho lỗi fixture này.

Browser PASS tại **320/375/768/1280px**: dashboard/invitations và project/proposal không horizontal overflow; real proposal → stake100 → accept; second proposal → top-up150 → request withdrawal100 → accept disabled/A50 → cancel → accept; canonical lock/account readback; unrelated observer/no wallet read-only; wrong-network invalidation; focus0 wallet requests; confirmation Tab/Shift+Tab trap và proposal hash vẫn giữ sau parent Registry refresh. Không page exception. Metadata deliberately unavailable trong fixture, không cản authoritative proposal/accept state.

Sau accept1: T100/L100/A0/N1. Sau top-up150 và request100: T250/L100/Q100/A50/N1, proposal2 còn open/openReview0. Sau cancel và accept2: **T250/L200/Q0/A50/N2**. D không được reset bởi acceptance. Chuỗi receipts/snapshot cuối ghi ở phần evidence bên dưới.

Reproduce: chạy fresh `anvil --host 127.0.0.1 --port 18546 --silent`, từ `frontend` chạy `bun run setup:review-step2-anvil`; fixture public addresses tại `/tmp/trustlaunch-step2-anvil.json`. Chạy Vite port4302 bằng explicit dev env `VITE_ONCHAIN_CHAIN_ID=31337`, RPC/Registry/token/Coordinator/Staking và Coordinator deployment block từ fixture (Registry lower bound1). `PLAYWRIGHT_MODULE`, `CHROMIUM_EXECUTABLE`, `LD_LIBRARY_PATH` theo browser tooling có sẵn, rồi `bun run smoke:review-step2-browser`. Không đưa fixture addresses vào production `.env` hoặc manifest.

### Exact local receipts và snapshot

Chain31337, Coordinator deployment block3; final snapshot block **27**, hash `0x5bae9aa2179cd72389454d3f84b4d272e7ef405340cff8c050252ad260ddb94f`, chain timestamp `1791176453`.

- Creator: `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266`.
- Reviewer: `0x70997970C51812dc3A010C7d01b50e0d17dc79C8`.
- Registry: `0xe7f1725e7734ce288f8367e1bb143e90bb3f0512`.
- Coordinator: `0x9fe46736679d2d9a65f0992f2272de9f3c7fa6e0`.
- Staking: `0x75537828f2ce51be7289709686A69CbFDbB714F1`.
- Token: `0x5fbdb2315678afecb367f032d93f642f64180aa3`.

P1: `0xfc43f40dfc2f87133cc83b7515f53c52dc4fba8a65741b145281ba7dee2c48bc`; X1: `0x7b4273b0351f7d55ce51e9582fd6dd6ddcac31a1fe1b2a726f981fe96805e818`; review ID `0xff6aab30692798c376c5aec4b33c01aaaa5829fd4b1344f019877988c0d7d318`; milestone0/attempt1, acceptBy `1791262783`, immutable D `1791349183`.

P2: `0xa7639c8117445baac45de5aae39b2279aaed107bc611bc9a6aaba07b7843641f`; X2: `0x06609aaab13ede2f6f0e5b604059352a49f9e6c0e35f450c6a9152e20f24ee47`; review ID `0x949770348d8ec1adcf88fcae14cdf768a84accb71e17f11aabe12c2db8f3969d`; milestone0/attempt1, acceptBy `1791262783`, immutable D `1791349183`.

| # | Sender | Target | Function/args | Canonical success tx hash |
|---|---|---|---|---|
| 1 | Creator | Coordinator | `proposeReview(P1, 0, reviewer)` | `0x2e10c82d4bfdb8c90feb30ff5e8673ec216bfdc35aa1d1434a01ecb1b3e8bd6c` |
| 2 | Reviewer | Token | `approve(Staking, 100e6)` | `0xbbbaa0e24f8ff24a5c4a158d6f8633fe90808c9c81c1336ba7a6b1415fccb7d9` |
| 3 | Reviewer | Staking | `stake(100e6)` | `0x45d095f27018aa6f5e9bbaf80c5c45c06dc7b137edf433305d50b61dfd634ac2` |
| 4 | Reviewer | Coordinator | `acceptReview(X1)` | `0xbd58283c4bfd41e8745fe1fe262a39d4f3b3223c555075c540d84c7714473148` |
| 5 | Creator | Coordinator | `proposeReview(P2, 0, reviewer)` | `0x27cf787b68cfca9e94ef6d210738d498db09e9502a478033656a5e52ec726617` |
| 6 | Reviewer | Token | `approve(Staking, 150e6)` | `0x5e5d596b175045487116daf0680494cfa26a9ad6bf950145cc78d7fa2dae73ae` |
| 7 | Reviewer | Staking | `stake(150e6)` | `0x2d1854447398df09e08b5ae79b2f9965468b3bab38d121829864644e70845703` |
| 8 | Reviewer | Staking | `requestWithdraw(100e6)` | `0xa16514bc13da00d1bc7314bd22845fc3dcee2c332768fdff9c4b717b756f9c6a` |
| 9 | Reviewer | Staking | `cancelWithdraw()` | `0x799e1d17c613ce4ca262281a36f5cc318a91dcb59c1cfb283717308d638d3248` |
| 10 | Reviewer | Coordinator | `acceptReview(X2)` | `0x308ff6e1d74718c3519a679e18f406be736e17172e9e4f7573b2637f8b9742f6` |

Local logs: `/tmp/trustlaunch-step2-tests.log`, `-build.log`, `-browser.log`, `-anvil-setup.log`, `-readback.json`. Các logs/fixture ephemeral; số liệu, IDs, hashes và commands ở report này là durable evidence.

## 7. Giới hạn và deferred scope

- Sepolia accepted deployment/source manifest, live wallet/HTTPS và multi-day protocol acceptance **NOT RUN**. Default Phase 3 vẫn unconfigured; local disposable contracts không là deployment release.
- Proposal cancel/expire cleanup, enrollment UI/budget controls, decisions/rationale, timeout/retry writes, reward/refund/slash-credit claims **NOT STARTED** trong slice này. Không migrate/retrofit historical A/B/C.
- Dashboard/project fields của slice cùng B; public Sepolia cold/warm request budgets và p95 **chưa đo**. Anvil dùng pinned eth_call fallback khi Multicall3 chưa có code; không claim đó là Sepolia multicall performance. Immutable checks vẫn re-read như Step 1; không drop safety reads để đạt request target.
- Cursor/candidates chỉ in-memory; coordinator block config thiếu dùng conservative Registry lower bound nên có thể cần nhiều tranches. UI coverage/continue/direct ID giữ tính đúng đắn. Candidate IDs không là permission source.
- Tx hash/context giữ trong mounted controller; full browser reload/session persistence chưa implement, như Step 1. Receipt-only recheck sau known hash có, không auto resend. Signature request timeout không có returned hash/live wallet pending races chưa có end-to-end evidence.
- Project title dùng fallback ID nếu metadata chưa available/verified. Historical attempt/query selection và full active-review/paid history thuộc các bước sau. Không hash-verify evidence contents trong Step 2; decision flow chưa bắt đầu.
- Keyboard confirmation được test; full screen-reader/200% zoom audit chưa chạy. Baseline historical activity React duplicate-key warning với synthetic local projects được ghi nhận, không page exception hoặc protocol effect; không sửa unrelated history behavior trong Step 2.

## 8. Files và Git

Created:

- `frontend/src/blockchain/coordinatorAbi.ts`, `coordinatorAbi.test.ts`, `reviewModel.ts`, `reviewModel.test.ts`, `reviewFixtures.test-support.ts`, `reviewGateway.ts`, `reviewGateway.test.ts`, `reviewDiscovery.ts`, `reviewDiscovery.test.ts`.
- `frontend/src/features/reviewer/ProjectReviewerPanel.tsx`, `ReviewCards.tsx`, `ReviewCards.test.tsx`, `ReviewConfirmation.tsx`, `ReviewLifecycle.test.tsx`, `ReviewTransaction.tsx`, `ReviewerInvitations.tsx`.
- `frontend/scripts/setup-review-step2-anvil.ts`, `browser-review-step2-smoke.cjs`; report này.

Modified: frontend `.env.example`, `package.json`, `src/vite-env.d.ts`, blockchain `config.ts`, `reviewerConfig.test.ts`, `reviewerGateway.ts`, `reviewerModel.ts`; `features/reviewer/useReviewerAccount.ts`; Sepolia project/reviewer pages và reviewer page test; single CSS wrapping class trong SepoliaEscrowPage; relevant Step 2 rows trong acceptance matrix.

Contracts, deployment manifests, dependency lock và indexer source/data unchanged. Không rerun full Forge suite vì không contract edits; không claim một contract security review mới. Không commit/push/stage. Trên `main`, tracked edits unstaged và new files untracked. Giữ nguyên unrelated untracked **`frontend/poc/`**, **`frontend/public/assets/trustlaunch-brand-source.png.png`**, **`docs/PHASE3_FRONTEND_DESIGN.vi.md`**.

**PHASE 3 FRONTEND STEP 2 = IMPLEMENTED / TESTED**

**PROPOSAL + ACCEPTANCE = COMPLETE**

**PHASE 3 FRONTEND REVIEW DECISION = NOT STARTED**

**PHASE 3 SEPOLIA ACCEPTANCE = NOT STARTED**

**PHASE 3 = IN PROGRESS**
