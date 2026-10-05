# Phase 3 frontend Step 1 — Reviewer dashboard và staking

Ngày 2026-10-05, Asia/Saigon. Baseline `main` / `c6be4339732406b90a9155692d8648aacafe28e3`. Phạm vi local implementation: dashboard + staking/withdrawal; không contract changes, deployment, network transaction, commit/push. Tài liệu frontend design là freeze; các câu NOT STARTED trong checkpoint lịch sử không thay evidence này.

## Route và cấu trúc

Route mới duy nhất `/sepolia/reviewer`, React Router lazy page. Reviewer link trong Sepolia navigation và portfolio. Navigation Sepolia dùng drawer dưới 1280px để thêm link không làm tràn tablet; Demo giữ breakpoint cũ.

- `pages/SepoliaReviewerPage/SepoliaReviewerPage.tsx`: status, network, Connect wallet, manual refresh, transaction status/hash/recheck, diagnostics, composition.
- `features/reviewer/ReviewerStakingCards.tsx`: `ReviewerStakingSummary`, `ReviewerCapacityCard`, `ReviewerStakeForm`, `ReviewerWithdrawalCard`.
- `features/reviewer/useReviewerAccount.ts`: selected provider, snapshot generation, dedupe/watchdog, invalidation, user-triggered writes/readback, original transaction identity/history.
- `blockchain/reviewerGateway.ts`: existing public transport/viem batching/provider utilities/transaction runner; reads, bindings, preflight, simulation, signer rechecks, receipts.
- `blockchain/reviewerModel.ts`: bigint units, client guards, consistency checks, capacity explanations, Vietnamese error copy.
- `blockchain/reviewerAbi.ts`: full ABI derived từ existing compiled ReviewerStaking artifact, including custom/library errors. Frontend tests check actual source signatures/getters/error names without requiring `contracts/out` in frontend CI. Không thay contract ABI hoặc contract source.

Invitations/Active reviews/Rewards chỉ là text “Chưa khả dụng”; không actionable controls, không giả empty on-chain lists.

## Cấu hình và trust boundary

`readReviewerConfig()` extends existing Registry configuration. Hai biến mới `VITE_SEPOLIA_REVIEWER_STAKING_ADDRESS`, `VITE_SEPOLIA_REVIEW_COORDINATOR_ADDRESS` bắt buộc trong dev và production build. `.env.example` để trống; không có address production được invent. Production vẫn dùng Registry/token manifests và chain11155111/public RPC pool; Anvil chỉ explicit dev như baseline. Unconfigured page hiển thị explanatory public mode, không RPC/wallet prompts và khóa connect/actions cần deployment.

Tại B: kiểm tra code của staking/coordinator/token/Registry; staking.token/coordinator, coordinator.registry/token/staking, Registry.fundingToken và decimals6; policy getters M=B100e6, cap4, delay172800. Sai binding/code/policy => không snapshot có thể write. Đây là runtime sanity checks, **không substitute source/constructor/bytecode deployment verification**. Phase 3 Sepolia deployment/source acceptance vẫn NOT STARTED.

## Read model và capacity

Mỗi read: verified RPC chain → head B → block hash/timestamp + code/bindings và mọi account getters pinned cùng B → consistency checks → re-read block hash để phát hiện reorg. `cacheTime:0`, existing `batch.multicall:true`; không getLogs critical.

Getters authoritative: `principal`, `lockedStake`, `pendingWithdrawal`, `withdrawalReadyAt`, `activeReviewCount`, `availableStake`, `remainingCapacity`, `isEligible`. Token `balanceOf`, `allowance(owner,staking)` cùng B. Không recompute primary A/K/eligibility để thay getter. Formula chỉ sanity check T=A+L+Q, L=N*B, N<=C, K=T<M?0:min(C−N,A/B), eligibility iff K>0; không đặt sai invariant Q<=A. Missing/error không default zero.

Summary primary human mUSDC, N/C, K, economic eligibility. Capacity reasons riêng: minimum principal, insufficient collateral, maximum4, pending withdrawal reservation. Không fake reviewer quality/independence badge. `formatUnits(...,6)`/strict decimal validation + `parseUnits(...,6)`; không financial float. Zero, negative, scientific notation, >6 decimals và >uint256 rejected; subminimum stake được phép. Raw amounts chỉ diagnostics.

## Wallet và refresh

Reuse `selectWalletProvider`, EIP-6963 retention, `inspectProvider`, `watchProviderChanges`, `walletRequestWithTimeout`, cùng `runTransaction` và `productionRpcTransport`; không Demo WalletContext hoặc wallet architecture thứ hai. Silent inspection chỉ eth_accounts/chainId; permission eth_requestAccounts chỉ sau explicit Connect wallet. Không auto network switch.

Account/chain/disconnect events invalidate reviewer snapshot và form identity ngay; generation guard bỏ late responses. Wrong chain hiển thị chain và yêu cầu Sepolia, không form dùng balances ví trước. Pending/unknown transaction hash và sender/action/chain vẫn gắn ví gốc. Account event không reload Phase 2 project/history.

Initial load, explicit “Đọc lại từ chain”, post-transaction và wallet invalidation là triggers. Không focus/visibility/pageshow polling. Refresh giữ confirmed cards với stale/refresh indicator và khóa uncertain actions; read failure giữ old snapshot có nhãn, explicit retry. Dedupe một group in-flight; watchdog30s đưa lỗi retry và bỏ late result. Sau confirmed receipt, head snapshot phải >=receipt.blockNumber để không re-enable từ RPC lag.

## Deposit và withdrawal

Deposit >0, <=wallet balance; exact spender staking. Insufficient allowance => explicit `Approve mUSDC` amount chính xác, refresh allowance sau receipt; **không auto stake**. Second explicit click `Stake mUSDC` gọi `stake(amount)`; sufficient allowance bỏ approval. Approval không tăng principal; top-up không reset pending maturity.

`requestWithdraw(amount)`: one pending request, 0<x<=available. Form hiển thị available, 48h delay, available sau request và giải thích reservation làm giảm collateral ngay, chưa transfer funds. Success refresh Q/readyAt/A/K.

Q>0: amount, requested time derived readyAt−verified delay, exact maturity UTC+07:00, `Cancel withdrawal` → `cancelWithdraw()`; request mới chờ48h lại. `Execute withdrawal` → `withdraw()` chỉ khi snapshot chain timestamp>=readyAt. Trước maturity disabled với số phút còn lại **theo snapshot**, không browser clock gate. Khi đến hạn user đọc lại chain; gateway luôn fresh head read + simulate trước write, equality hợp lệ. Không continuous countdown/RPC loop.

Mọi action gateway revalidates current wallet/network, current snapshot preconditions, simulation và signer/provider ngay trước write. Locked stake không withdrawable; contract inclusion vẫn ultimate authority.

## Transaction và errors

Idle → Preparing → wallet confirmation → Submitted/Confirming → Confirmed; rejected/reverted/unknown branches reuse baseline phases. Disable/double-click ref guard; không optimistic balances. Hash giữ ngay từ update, kể cả RPC confirmation timeout, account change, definite reverted receipt hoặc readback failure; approval và stake hashes giữ trong page history.

Confirmation timeout hiển thị “Confirmation status unknown” + Vietnamese recovery/hash/explorer; không báo chắc chắn failed, không auto resend. Unknown chặn writes đến receipt-only “Kiểm tra lại giao dịch”; canonical receipt blockHash được verify. Confirmed transaction + readback lỗi vẫn Confirmed/hash, dependent writes khóa. Snapshot/receipt orphan => không grant authority từ orphan hash.

ReviewerStaking custom errors được map theo frozen §15, including dynamic required/actual mUSDC và withdrawal maturity. Token approval/stake simulation có ABI cho bubbled token errors. Raw viem/RPC/selector details không primary UI; diagnostic area expandable chứa bindings/account/chain/B/hash/raw T/L/Q/transaction hash/error. Unknown errors dùng generic recovery, không fabricate contract outcome.

## Tests và validation thực tế

`bun run test`: **212 PASS / 0 FAIL**, 31 files: **51 new reviewer tests** +161 existing tests, gồm Phase 2 gateway/wallet reconnect/EIP-6963/receipt/portfolio/project and escrow lifecycle regressions. `bun run test:indexer`: **6 PASS / 0 FAIL**,21 assertions.

New suites: reviewer model/source ABI+unit tests, reviewer configuration tests, gateway mocked RPC/provider tests, reviewer page happy-dom lifecycle tests. Evidence gồm actual lazy route, disconnected/unconfigured, connected/wrong chain/account invalidation/late read, raw6 formatting/parsing/limits, collateral vs cap/pending eligibility, exact approval vs no extra approval, failed approval/stake, distinct hashes, post-confirmation readback failure, request/cancel/re-request/top-up maturity, W−1/W/W+1, fresh signer/chain check, receipt timeout/manual recheck, read watchdog/manual retry and focus0-RPC.

Full validation PASS:

- `bun run lint` (repository lint command = TypeScript `tsc --noEmit`; no separate ESLint configured).
- `bun run check:deployment-scripts`, `check:phase2-scripts`, `check:pinning-scripts`.
- `bun run test`, `test:indexer`.
- `bun run build`, `check:public-runtime` (no local API/Anvil RPC/server secrets in production assets; historical snapshot pin valid).
- `git diff --check`.

Local Chromium/Playwright browser fixture `scripts/browser-reviewer-smoke.cjs`: PASS at320/375/768/1280px, no horizontal overflow/page errors, direct route, explicit connect, EIP-6963 mock provider, invalid withdrawal disabled, account form reset, wrong-chain invalidation, focus/visibility0-RPC. At snapshot block10000000 (after Sepolia Multicall3 deployment): **cold9 JSON-RPC requests /1 actual aggregate3 eth_call** at each viewport; second account snapshot also one aggregate. No chain writes. Browser fixture is mocked RPC, **not live Sepolia or real-wallet acceptance**.

Reproduce fixture with Vite dev on loopback4301, dummy Registry `0xbb…bb`, token `0xcc…cc`, staking `0xdd…dd`, coordinator `0xee…ee`, registry deployment block1 via environment only. Run `node scripts/browser-reviewer-smoke.cjs` using externally available Playwright (`PLAYWRIGHT_MODULE`) and Chromium (`CHROMIUM_EXECUTABLE`); standard existing browser tooling convention, no frontend dependency/lock changes. Chromium here required existing `/tmp/trustlaunch-project-c-browser/libs/usr/lib/x86_64-linux-gnu` via LD_LIBRARY_PATH. Initial browser launch without these libraries failed; rerun passed. First tablet layout check failed from extra nav width; breakpoint fix verified at all four widths. A pre-Multicall synthetic block100 caused per-field fallback; final fixture deliberately uses block10000000 and asserts batching/cold<=12 budget.

Temporary logs `/tmp/trustlaunch-frontend-step1-{tests,checks,build}-final.log`, `/tmp/trustlaunch-step1-browser.log`; durable command/results/counts recorded here. No contract test rerun: no contract edits or unexpected ABI synchronization required, no121-pass claim for this task.

## Giới hạn và Step 2 dependencies

- Real Anvil integration and live Sepolia signed acceptance NOT RUN. Bindings remain unconfigured by default; configuration cần accepted deployment/source evidence later.
- All future protocol controls (proposal, accept, decisions, timeout/retry, rewards/refunds/slash-credit/enrollment) NOT STARTED. Step 2 cần coordinator typed state/ABI, verified project compatibility, bounded canonical discovery/history và relevant controls; không retrofit A/B/C.
- Session hash history chỉ memory trong mounted page; reload persistence chưa implemented. Receipt recheck canonical checks có, event/discovery reorg rollback thuộc later slices.
- Pending maturity presentation is snapshot-based, requires manual refresh at boundary; no local ticking countdown. Exact chain preflight protects writes.
- Browser viewport smoke không thay full screen-reader/keyboard/zoom audit hoặc live wallet permission test. No p95 live/performance benchmark; cold snapshot target đo thực tế, warm<=6 target chưa đạt/đo acceptance riêng (current reads intentionally recheck4 bytecodes every snapshot, khoảng9 requests). Immutable verification caching/performance broader Phase 3 acceptance remains future work; không drop safety reads để lấy số đẹp.

Matrix chỉ đổi rows có Step 1 evidence, statuses ghi rõ partial/U/C/G/B mocked và I/S NOT RUN; không blanket completion full Phase 3 frontend.

## Files và Git scope

Created: `reviewerAbi.ts`, `reviewerConfig.test.ts`, `reviewerFixtures.test-support.ts`, `reviewerGateway.ts`, `reviewerGateway.test.ts`, `reviewerModel.ts`, `reviewerModel.test.ts`; two reviewer feature files; reviewer page + page tests; browser-reviewer-smoke.cjs; report này.

Modified: `.env.example`, `src/vite-env.d.ts`, `src/blockchain/config.ts`, router, Header, SepoliaDashboardPage (link only), `docs/PHASE3_FRONTEND_ACCEPTANCE_MATRIX.vi.md` (pre-existing untracked document). `docs/PHASE3_FRONTEND_DESIGN.vi.md` pre-existing untracked, unchanged. New files remain untracked, tracked frontend modifications unstaged. Không commit/push. Contracts/Phase 2 project logic/deployment manifests/historical evidence/dependency lock untouched; unrelated `frontend/poc/` và `frontend/public/assets/trustlaunch-brand-source.png.png` untouched.

**PHASE 3 FRONTEND STEP 1 = IMPLEMENTED / TESTED**

**REVIEWER DASHBOARD + STAKING = COMPLETE**

**PHASE 3 FRONTEND PROPOSAL/ACCEPTANCE = NOT STARTED**

**PHASE 3 SEPOLIA ACCEPTANCE = NOT STARTED**

**PHASE 3 = IN PROGRESS**
