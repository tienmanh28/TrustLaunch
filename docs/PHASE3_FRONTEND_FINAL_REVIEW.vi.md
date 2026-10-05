# Phase 3 — frontend final review

**Re-review 2026-10-05: PHASE 3 FRONTEND FINAL REVIEW = PASS — READY FOR SEPOLIA ACCEPTANCE PREPARATION.** FR-01 và FR-02 CLOSED bằng implementation, tests và real local browser receipts. Open/accepted counts: **BLOCKER 0 / HIGH 0 / MEDIUM 3 / LOW 2 / INFO 1**. Đây là readiness cho preparation, không Sepolia acceptance hoặc production deployment. Chi tiết closure và evidence ở phần “Re-review HIGH blockers” cuối tài liệu.

**Lịch sử review ban đầu được giữ nguyên dưới đây.** Các verdict BLOCKED/OPEN trong lịch sử mô tả checkpoint trước remediation; verdict hiện tại là phần re-review.

Ngày 2026-10-05, Asia/Saigon. Baseline thực tế: `main`, `1df332727b088d887c40ad21eae3217051a9da93` (`feat: add Phase 3 financial claims frontend`). Đây là review adversarial implementation, không deployment hoặc Sepolia acceptance. **ANVIL / LOCAL ONLY — NOT SEPOLIA ACCEPTANCE** cho mọi signed-flow evidence mới.

## Phạm vi và kết luận

Đã đọc frontend design freeze, acceptance matrix, đầy đủ năm Step reports và core security review; inspect actual gateways, model/gates, discovery, wallet/provider, transaction controller, project/reviewer/create/escrow pages, dialogs, tests và contracts liên quan. Contract source là authority cho enrollment, timestamps, retry, capacity và accounting. Không phát hiện protocol issue cần dừng vì contract; không sửa contracts, economics, retry semantics, deployments, lockfile, indexer hoặc historical assets. Không commit/push.

**Frontend hoàn chỉnh chưa sẵn sàng cho Sepolia acceptance preparation.** Happy path sau khi fixtures enroll ngoài browser hoạt động, nhưng người dùng chưa thể enroll project qua frontend; unaccepted invitation không có cancel/expire cleanup UI. Hai HIGH này là thiếu requirements đã freeze, không phải yêu cầu feature mới. Fix policy của task review không cho mở thêm một implementation slice; báo rõ gaps thay vì lấy seeded fixtures làm proof frontend end-to-end đầy đủ.

Tổng finding: BLOCKER **0**, HIGH **2**, MEDIUM **4**, LOW **5**, INFO **2**. Đã xử lý 1 MEDIUM, 2 LOW và 1 INFO; còn mở/accepted: HIGH2, MEDIUM3, LOW3, INFO1. Severity của finding đã fix vẫn được giữ để traceability. Chỉ HIGH1/2 ngăn verdict readiness; accepted MEDIUM/LOW không tự được nâng thành blocker.

## Findings và fixes

| ID | Mức | Evidence / tác động | Kết quả |
|---|---|---|---|
| FR-01 | HIGH | `SepoliaCreateProjectPage` không có opt-in Phase3/verified Coordinator/budget; retry default259200 thay vì172800. `ProjectReviewerPanel` unenrolled chỉ có text. `ReviewerAction`/gateway không có `registerProject` hoặc approval cho Coordinator. Registry tạo được project bằng reviewer address nhập tay, nhưng không thể enroll qua UI; activate baseline không chặn unenrolled. Contract chỉ cho register ở Funding, nên activate trước mất admission permanently. | **OPEN**. Cần hoàn tất ENROLL01..04 đã freeze; không sửa contracts. Setup scripts enroll ngoài browser, không tính là frontend acceptance. |
| FR-02 | HIGH | ABI/contracts có `cancelProposal`/`expireProposal`, nhưng controller/actions/cards không có hai writes. Proposal reserve10 và open pointer còn tồn tại khi reviewer không accept; proposal/retry/close gates đều chặn pointer này. Accepted `settleTimeout` không thay cleanup unaccepted proposal. | **OPEN**. Cần frozen creator cancellation + permissionless expiry/stale cleanup, receipts/live buckets; PROPOSAL04/05, TIMEOUT04. Không slash unaccepted reviewer. |
| FR-03 | MEDIUM | Stake/approve/request/cancel/withdraw preflight tại B nhưng simulation không truyền B, khác các review/financial paths. Getter/time/allowance tại B có thể khác simulation latest. Contract vẫn bảo vệ inclusion, nhưng UX preparation không consistent. | **FIXED**: simulation pinned `fresh.blockNumber`; existing five-action gateway test strengthened để assert B100. |
| FR-04 | MEDIUM | Tx/hash/history/unresolved guard chỉ memory trong mounted `useReviewerAccount`. Full reload hoặc route unmount mất hash/context và duplicate guard; contract không mất receipt/state. | **ACCEPTED LIMITATION**, option E. Thêm copy yêu cầu sao chép hash trước reload/navigation và kiểm tra receipt/state trước resend. Không persist secrets, wallet session, rationale hay permissions. Chi tiết options phía dưới. |
| FR-05 | MEDIUM | `wallet.writeContract` signature/send promise chưa có bounded timeout; promise không trả làm operation busy không giới hạn. `runTransaction` classify mọi pre-hash exception ngoài4001 là reverted: ambiguous wallet transport error sau broadcast chưa được phân biệt khỏi definite rejection/revert. Receipt timeout **sau returned hash** xử lý đúng unknown. | **OPEN / LIMITATION**: live-wallet signature timeout/late-hash recovery chưa chứng minh; cần localized adapter giữ late hash và ambiguous state, không thêm timer có thể bỏ mất late hash. Không claim case này PASS từ receipt-timeout tests. |
| FR-06 | MEDIUM | Account reads reverify4 code/bindings/policy mỗi lần. Project snapshot re-read account + Registry/escrow state, timeline IDs; connected project đã có account snapshot vẫn đọc account group lần nữa. Warm targets/marginal<=3 multicall/p95 Sepolia chưa chứng minh. | **OPEN / ACCEPTED FOR PREPARATION**: measured fallback counts và synthetic account batch bên dưới; không bỏ safety reads hoặc speculative large cache refactor. |
| FR-07 | LOW | Timeout disabled CTA có reasons trong text nhưng chưa liên kết `aria-describedby`; refresh/wrong-network block chưa có explicit reason gần CTA. | **FIXED**: unique `useId`, linked reasons/connect/verification status. Existing timeout/component/browser regressions PASS. |
| FR-08 | LOW | Create-page wallet diagnostics vẫn listen focus và inspect lại eth_accounts/chainId mặc dù focus không đổi signer. | **FIXED**: bỏ focus listener; thêm idle focus/visibility/pageshow test0 wallet requests. Manual refresh/provider events giữ nguyên. |
| FR-09 | LOW | Có38 distinct declared Phase3 custom errors (17 staking,28 coordinator,7 shared), mapping35/38. Missing `AlreadyRegistered`, `EnrollmentTooLate`, `UnsupportedProjectTerms`. | **OPEN / dependency FR-01**. Đây là enrollment-only paths chưa exposed; không invent mappings cho actions hiện không gọi. Generic diagnostic fallback còn dùng được. |
| FR-10 | LOW | Query milestone/attempt selection chưa implement; timeline chỉ hai attempts của current milestone. Old review card có immutable hash nhưng URI explicit là **current** URI, không archive old bytes/rationale. | **ACCEPTED LIMITATION**: URL không cấp authority, stale decision/timeout bị exact snapshot/ID guard. Không claim historical selection hoặc complete archive PASS. |
| FR-11 | LOW | 320px không overflow nhưng panel nhiều long hashes/diagnostics và duplicated summaries nên rất dài/dense. Terminal invitation header có generic stale label; actual decision card/timeline có outcome riêng. | **ACCEPTED**: actual labels/time/wrap xem screenshots; không redesign. Full screen-reader và200% zoom chưa chạy. |
| FR-12 | INFO | Step4 selector chọn tất cả tx links, gặp current + history sau Step5; reviewer fixture chưa biết slashCredit/discovery. Cold account metric bị lẫn independent20-log tranche. | **FIXED TEST HARNESS**: scope current status section; thêm real getter fixture và empty log response; đếm critical prefix đến canonical block check thứ2, giữ target<=12/one multicall; discovery **riêng** assert20 calls. Không giảm assertions hoặc sửa Phase2 tests để green. |
| FR-13 | INFO | Chưa có accepted Sepolia Coordinator/Staking addresses/deployment block; default page explanatory/read-only. | **EXPECTED PREPARATION DEPENDENCY**, không invent addresses. Config model nhận build-time addresses được; deployment/source verification và HTTPS vẫn NOT STARTED. |

## End-to-end flows và receipts

Flow A chạy `setup:review-step5-anvil` + `browser-review-step5-smoke.cjs` trên fresh local31337/18558, Vite4314. Creator invites → reviewer approve exact token allowance → stake200 → accept project0/1 → explicit evidence-other-source acknowledgment/rationale → approve hai reviews → collateral release/global reward20 → creator finalize project0 ngoài browser → Completed close10 → refund10 trong browser, reviewer credit20 không bị clawback → reviewer claim20 → accepted project2 timeout → Creator compensation claim10. **15 browser transactions**, canonical success receipts, decoded targets/args/events và pinned before/after financial/token values. Finalization fixture transaction cũng có receipt riêng. Không claim browser create/enrollment/evidence uploader/finalize acceptance.

Flow B chạy `setup:review-step2-anvil` + expanded `browser-review-step4-smoke.cjs`, fresh31337/18559, Vite4315. Invite A → stake100 → accept1 → advance local timestamp D+1 → observer timeout → T100→90/L100→0/N1→0, reward0, compensation10 → retry evidence qua existing escrow API ngoài browser → invite B đang unstaked → stake100 B → accept2 distinct ID → old A read-only → advance D2+1 → timeout2 → Failed/Refundable/count2, no invite3 → Creator global compensation20 claim → close entire unused20 → refund20. **13 browser receipts**, token Creator tăng40 mUSDC cho compensation+refund; closed/available/reserved/refundable readback đúng. Không shorten live-chain delay hoặc thực hiện Sepolia writes.

| Flow | Final B / canonical hash | Readback |
|---|---|---|
| Success/financial | 40 / `0x0e23fa9518404777c0365774bf5f544da6b82602e996e56191e8f088b4f838e4` | project0 Completed/closed/refundable0; reviewer reward0 sau claim; project2 timeout/retry pending |
| Timeout/retry | 34 / `0xba4c5b366b918752a05b206d0514f771cb0749deaa3c3273c79e8ea51a15a9fd` | project0 Refundable/closed/all buckets0; A/B principal90/locked0/active0/capacity0; reward0/Creator slashCredit0 sau claim |

Durable evidence: [Flow A](./evidence/phase3-frontend-final-review/anvil-success-financial.json), [Flow B](./evidence/phase3-frontend-final-review/anvil-timeout-retry.json), [canonical receipts/events/readback](./evidence/phase3-frontend-final-review/canonical-receipts-readback.json). JSON scopes local only; hash/sender/target/calldata/blockHash/timestamps/events không substitute deployment/source verification.

## Adversarial audit coverage

| Nhóm | Result / evidence và giới hạn |
|---|---|
| Creator / proposed / assigned / old reviewer / observer | Model/component suites + signed flows verify role-specific CTAs. Creator cannot decide; named proposal controls acceptance; assignment immutable; old A cannot decide B; public reads no provider/connect required. Cleanup accepted review intentionally permissionless. Enrollment/cancel gaps giữ FR01/02. |
| Một ví Creator+Reviewer | Capabilities per project/address, không global exclusive enum; financial component harness render distinct reward/refund/compensation, own account/new amount tests. No new multi-role signed Anvil scenario claimed. |
| EIP-6963, connect, account/network/disconnect/reconnect | Existing provider/reconnect and lifecycle suites PASS; synthetic EIP6963 explicit permission1/no auto prompt; account/chain invalidation resets forms/modals; session generation guards include A→B→A before signing. Local injected wallet không thay extension/live-wallet acceptance. |
| Prepared vs submitted identity | Wallet changes cancel unsigned authority; hash/sender/chain/action remain original during mounted confirmation. RegistryVerified parent refresh disables writes without unmounting keyed project controller. Pending account race refreshes new wallet at >=receipt block. |
| Lifecycle mỗi implemented write | stake/approve/request/cancel/withdraw; propose/accept including retry; decision true/false; timeout; reward/close/refund/compensation đều `runTransaction`, Preparing wrapper, signature, pending/hash, confirmed/reverted/unknown. No optimistic ledger update. Enrollment/cancelProposal/expireProposal absent, không fake lifecycle PASS. |
| Cross-flow leakage | Separate typed action/history with amount/project/snapshot/decision; operation+unresolved guard serializes same mounted controller. Proposal→accept, decision→timeout→retry and refund↔compensation tests; reward/compensation target+amount tests. Histories carry originals; no global role/balance authority from displayed hash. Unmount limitation FR04. |
| Stale/external chain change | Fresh head + same-block reads + action snapshot/ID comparison + simulation + provider recheck; manual/post-tx refresh, generation/watchdog reject late reads. Existing stale proposal/attempt, changed amount, wrong wallet, external decision/timeout tests PASS. Chain state converges when explicitly refreshed; không autonomous polling claim. |
| Same-block | Account/Registry/escrow/proposal/review/lock/claims all blockNumber B + canonical hash recheck. Account slice/card B match gate. Staking simulation corrected FR03. Parent Phase2 display snapshot can be a different B, but không dùng nó cấp Phase3 write authorization. |
| Deadline | All review authority chainTime<=D; timeout strictly>D. Tests D−1/D/D+1, X±1, withdrawal W equality, retry evidence boundary PASS; local Date.now only RPC deadlines/render timing. Browser real timeout D+1, exactD inclusion synthetic only. |
| Attempt isolation | Permanent reviewId + immutable project/milestone/attempt/evidence/criteria/D bound preflight; records/locks max2 at current milestone; two IDs/reviewers and no attempt3 asserted on real Anvil. Direct escrow timeout→new evidence before old reconciliation U/G PASS, real browser direct-first NOT RUN. |
| Accounting | Authoritative rewardCredit/slashCredit global per wallet; refundable project-specific; distinct contract targets and confirmations. Getter balances used, no residual project reward allocation. Completed and Refundable close/claims read back; reviewer reward preserved before refund. Full event archive/paid attribution NOT IMPLEMENTED. |
| Capacity / approval | Getter primary K plus T=A+L+Q, L=N*B, cap4 consistency; bigint6-decimal quantities. Q>A valid; no new eligibility gate on already-assigned decisions. Exact necessary staking allowance, explicit approval≠stake; accept/decisions/claims no ERC20 approval. Coordinator enrollment approval absent FR01. |
| Error / failure injection | RPC read/watchdog, failed simulation,4001, reverted receipt, returned-hash confirmation timeout, receipt-only recovery/not-found/orphan canonical check, wrong chain, wallet changes and changed chain state covered existing C/G suites. Definite reverted receipt never success; missing receipt never fabricated success. Pre-hash send stall/ambiguity FR05 not claimed PASS. No new fault-token browser integration. |
| Public/mobile/accessibility | Wallet-free final states at320/375/768/1280, no horizontal overflow or clipped controls. Financial and retry active UI in signed scripts; explicit approve/reject and three claim names, textual statuses/live progress. Tab/ShiftTab trap/Escape/focus-return browser assertions PASS. Timeout reasons localized fix. Full screen-reader/zoom/live-extension NOT RUN. |
| Loading / refresh | Project/reviewer no focus/visibility polling; explicit manual/post-tx/provider triggers,30s read watchdog, stale cards retained and writes gated. Create diagnostics focus listener removed. Discovery stalled/partial doesn't block own verified staking/reward. No background transaction resend. |
| Trust/testnet | Evidence hash/reference≠verified evidence bytes; verified metadata criterion only after matching hash. Assigned wallet≠verified identity/quality. Objective inactivity slash10, không slash bad review. mUSDC/testnet wording, no real-money/security guarantee; contribution/reviewer principal/reward/compensation separated. |

## Hash preservation / storage decision

| Event | Actual production behavior |
|---|---|
| Same component rerender | Tx/hash/original context/history retained |
| Manual chain refresh | Retained; failed readback keeps confirmed tx/hash and stale dependent gates |
| Parent Registry refresh | Retained via project-ID keyed controller; existing browser assertion checks current hash after refresh |
| Account/network refresh | Returned hash retained with original sender/context; unsigned dialogs/actions invalidated |
| Full browser reload | **Lost in production UI**, receipts/chain state rebuilt from chain; fixture wallet localStorage hash list is test infrastructure, không application persistence |
| Route navigation that unmounts controller | **Lost**; histories/unknown duplicate guard are per mounted hook, not app-level persistent tx store |

Options evaluated: A in-memory hiện có; B sessionStorage ưu tiên nếu persistence được triển khai sau này (tab lifetime, bounded versioned public tx identity, receipt verification, chain/deployment scope); C localStorage lâu dài/cross-tab/stale deployment dễ gây nhầm; D URL dễ share context nhầm project/attempt và không phù hợp history; E document limitation. **Chọn E trong review này**, thêm UI warning và source/evidence comparison. Không bắt buộc persist để protocol reads đúng; small ad-hoc hash-only store không đủ giữ action/attempt identity và unresolved safety across controllers. Session hint phải display-only, never restore authorization/balance, validate receipt/transaction sender/target/selector/current config và canonical block trước status. Không persist provider session, private keys, seed, rationale plaintext hoặc secret wallet data. Pending/unknown cần copy hash trước reload và kiểm tra receipt/chain trước bất kỳ resend; missing hash ambiguous case thuộc FR05.

## RPC/performance và discovery

[Read profiler](../frontend/scripts/audit-review-reads-anvil.ts), [raw measurements](./evidence/phase3-frontend-final-review/rpc-reads.json), [mocked Sepolia aggregate3/browser](./evidence/phase3-frontend-final-review/dashboard-multicall.json). Profiler checks chain31337/Anvil+loopback và **chỉ đọc**. Five runs/path, one-milestone seeded final states; counter actual fetch JSON-RPC + logical getter list/block tags. Parent Registry/Phase2 escrow page reads, wallet provider calls, metadata/discovery và simulation **excluded explicitly**, không gọi đây là complete page total.

| Critical path | Logical getters | Actual Anvil RPC / eth_call | Same-block / batch |
|---|---:|---:|---|
| A public project Phase3 snapshot | 48 | 58 /48 | B40; code5/block3/chain1/head1;0 logs/0 actual multicall, fallback pinned |
| B dashboard account / global reward / compensation | 23 | 31 /23 | B40; code4/block2/chain1/head1;0 logs/0 actual multicall |
| C propose/accept/retry preflight snapshot | 48 observed shared reader | 58 /48 snapshot only | Same reader as project, plus simulation1 and selected-provider checks; gates may reject before simulation; exact active-branch counts not independently profiled |
| D decision preflight | same shared reader | same observed snapshot reference | Exact immutable ID/snapshot, simulation B; no critical logs |
| E timeout/retry preflight | same shared reader | same observed snapshot reference | Reconciliation branch separate from new attempt; simulation B |
| F reward/compensation vs close/refund | 23 vs48 | 31 vs58 | Global own read vs full verified project snapshot, plus simulation1 |

Account observed durations `[27,14,12,11,12]`ms, public project `[25,22,21,19,18]`ms, account-project preflight `[18,18,17,18,17]`ms. Five-sample nearest-rank p95=max:27/25/18ms **local snapshot only**, không live/public Sepolia p95 hoặc full critical-ready render SLO. Warm rechecks vẫn cùng code/bindings cost. Actual Sepolia-shaped fixture account tại all widths: **9 requests /1 aggregate3**, cold<=12 preserved; independent discovery20 calls, không cộng vào critical account metric. Full project cold<=18, increment<=3 groups, preflight<=8+simulation, warm account<=6 và live p95 **NOT PROVEN**; FR06 documents overhead. Không lấy58 Anvil fallback requests làm kết luận Sepolia58 requests.

Discovery verified: configured Coordinator deployment block, fallback Registry lower bound (không genesis); topics indexed đúng proposed/assigned wallet; each window<=2000 blocks, streams concurrency2,20 getLogs total/tranche including retries/range shrinking, cursor/canonical reset, direct-ID bypass. Max10 project candidates/page, hydration concurrency4, live sameB filters, partial≠empty. No enumerate all projects/reviewers. Candidate Set có thể lớn dần theo nhiều user-requested tranches, không global memory bound; không auto all-history scan. History/event attribution không là authorization. Metadata/history không nằm trong write critical path.

## Full validation

- Frontend **380 PASS /0 FAIL**,40 files; baseline379 preserved, thêm create idle-focus regression và strengthened five-action simulation-block assertion. Existing Phase1/2 wallet/provider/reconnect/portfolio/metadata/receipt/focus and all Steps1–5 tests PASS.
- Indexer **6 PASS /0 FAIL**,21 assertions, untouched code/schema.
- `bun run lint` = `tsc --noEmit` PASS; repository không có separate ESLint. `check:deployment-scripts`, `check:phase2-scripts`, `check:pinning-scripts`, `check:review-step2-scripts`, `check:review-step5-scripts` PASS. Steps3/4 browser scripts are JS, `node --check` PASS; reviewer/Step2/3/4/5/final-readback JS syntax checked. New read-profiler checked with `tsc --ignoreConfig --noEmit --target ES2022 --module ESNext --moduleResolution bundler --types node,vite/client src/vite-env.d.ts scripts/audit-review-reads-anvil.ts` PASS. Initial standalone command missing Vite types failed; corrected explicit type context, không sửa source để hide errors.
- Production build + `check:public-runtime` PASS: no local API/Anvil URL/server secrets in assets, historical snapshot valid. [Production browser](./evidence/phase3-frontend-final-review/public-browser.json): live/primary429/primaryTimeout/offline PASS; read-only public RPC,0 transaction requests/0 page errors/0 local API violations, route/reload/history/manual refresh/no polling and fallback bounds. Đây là Phase2 read regression, **không Phase3 Sepolia acceptance**.
- Anvil signed success + timeout/retry/financial browser PASS; mocked Sepolia Reviewer browser PASS. [16 final-state viewport checks +4 direct reloads](./evidence/phase3-frontend-final-review/viewport-final-states.json) PASS. Chromium1243/Playwright external installation, injected unlocked **local** wallet with25% gas margin; no keys/dependency install. Modal browser focus/Escape assertions inherited actual flow scripts; representative320px panel screenshots inspected visually, ephemeral `/tmp/final-review-*-320.png`.
- `git diff --check` PASS. `git diff --name-only -- contracts` empty; contracts protected untouched. No new Forge run/CI result claimed; baseline security report121 remains prior evidence. Excluded three untracked paths preserved byte-for-byte by no writes.

Local logs `/tmp/final-review-{final-tests,final-checks,checks,setup4,setup5,browser4,browser5,rpc,rpc-typecheck,dashboard-browser,viewports,public-browser}.log`. Durable JSON outcomes linked above. Expanded final Flow B additionally checks40 invitation/active/overdue/modal state-width combinations; full reload explicitly loses current hash, rebuilds terminal chain state and sends0 transactions. [Hash behavior evidence](./evidence/phase3-frontend-final-review/tx-hash-reload-behavior.json) distinguishes production memory from fixture wallet storage.

Synthetic local project pages còn baseline React duplicate-key console warnings ở historical activity (đã ghi trong Steps2–5); không page exception. Không sửa unrelated historical rows hoặc coi warning này là contract failure.

Initial browser runs surfaced harness selectors/account-vs-discovery measurement and a terminal test expecting close CTA to stay visible; corrected tests follow actual post-close UI, retaining receipt/token/budget assertions. No failed run hidden as protocol failure or final PASS.

## Configuration và future Sepolia acceptance plan — không execute

Required new build keys: `VITE_SEPOLIA_REVIEWER_STAKING_ADDRESS`, `VITE_SEPOLIA_REVIEW_COORDINATOR_ADDRESS`, recommended verified `VITE_SEPOLIA_REVIEW_COORDINATOR_DEPLOYMENT_BLOCK`. All default absent; malformed/zero addresses fail closed, block before Registry rejected. Production `readRegistryConfig` gets Registry/token/block from checked-in accepted `contracts/deployments/sepolia/registry-manifest.json`; dev overrides `VITE_SEPOLIA_REGISTRY_ADDRESS`, `VITE_SEPOLIA_REGISTRY_DEPLOYMENT_BLOCK`, `VITE_SEPOLIA_MOCK_USDC_ADDRESS`, `VITE_SEPOLIA_RPC_URL`. Production chain11155111/public RPC pool; `VITE_ONCHAIN_CHAIN_ID=31337` only dev. Production Registry/token **not** replaced by VITE overrides. Future Coordinator must bind accepted existing Registry/token; a different Registry requires separate accepted manifest change, không hardcode future addresses in source.

Runtime code/binding/decimals6/constants checks không substitute accepted bytecode/source/constructor evidence. Deploy Coordinator with verified Registry; its constructor creates child Staking; get `staking()` and verify child token/coordinator/bond/minimum/cap4/delay48h and Coordinator registry/token/reward/admission/review/retry. Record deployment receipt/block and source verification before config/build.

Concrete future sequence, after separately authorized live deployment/signatures:

1. Resolve FR01/02 with localized frozen UI implementation and receipt/readback tests. Settle FR05 behavior before relying on ambiguous wallet send recovery; choose/hash-persistence policy explicitly. Re-measure project/preflight batching using real configured Sepolia before declaring performance targets PASS.
2. Prepare creator C, reviewer R1 and optional R2/observer O, approved wallet providers, Sepolia ETH gas + explicitly **test** MockUSDC. Never paste keys; no wallet warning bypass. Verify chain/provider/accounts in application.
3. Deploy/verify Coordinator+child as above; record accepted address/deployment block evidence; configure existing build keys, build/typecheck/runtime; prepare HTTPS and direct-route fallback. Publishing/network signatures require later authorization. Historical A/B/C remain unchanged.
4. Create a **new** opted-in project, reviewer=verified Coordinator, review/retry172800; Creator approve exact2*n*10 to Coordinator if needed then separate register while Funding. Verify two receipts/exists/buckets/token delta. Contributor funding/activation only after enrollment verified; submit correct evidence/criteria hash.
5. Reviewer exact necessary approval/stake100 or more; Creator proposes correct named reviewer sufficiently early; R1 accepts before acceptBy and while >=24h review time remains. Verify lock100/N/A/K and immutable D from receipts/live sameB snapshot.
6. R1 inspect evidence hash/reference, explicit acknowledgment when byte verification unavailable, download normalized rationale, approve or reject current exact ID; receipt/events/collateral release/reward10. Separate claimRewards, token delta and credit0. Approve requires separate finalize; terminal close/refund unused amount via separate receipts. Reject1 requires retry evidence before retryDeadline; attempt2 distinct ID and terminal outcome.
7. Separate voluntarily agreed inactivity project: accept1 early, schedule **actual48h** review deadline, wait chain>D, permissionless timeout, verify slash10/release90/reward0/global Creator credit10; separate compensation claim. Creator retry evidence within actual48h retry window, propose/accept2; either valid decision or second inactivity timeout with scheduled real delay. Verify exhausted/no attempt3, terminal close/refund. No evm time manipulation on Sepolia.
8. Withdrawal request/cancel/re-request + mature48h schedule if acceptance matrix requires: verify Q/time/capacity, no locked withdrawal, real receipt/token deltas. Explicit calendar schedule based on inclusion deadlines, not browser clock prediction.
9. At every meaningful state: public HTTPS wallet-free readback, direct project URL/current dashboard discovery coverage, full reload, route navigation, wallet reconnect/account/network switch, correct original tx identity, canonical receipt/events/blockHash and exact getter/token deltas. Copy hashes before navigation under current accepted persistence limitation. Unknown tx never automatic resend. Capture full evidence and only then close SEP rows/Phase3.

## Git inventory

Created: this report; `frontend/scripts/audit-review-reads-anvil.ts`; `frontend/scripts/browser-review-final-readback.cjs`; structured evidence under `docs/evidence/phase3-frontend-final-review/` (flows A/B, canonical receipts/events/readback, viewport finals, RPC reads, mocked dashboard, production public regression, finding/hash/validation summaries).

Modified: acceptance matrix only actual review evidence/statuses; `reviewerGateway.ts` and existing gateway test; `ReviewTimeoutCard.tsx`; `ReviewTransaction.tsx`; create page and its test; `browser-review-step4-smoke.cjs`; `browser-reviewer-smoke.cjs`. Diff/status captured after final documentation. No staging/commit/push. Unrelated untracked **`frontend/poc/`**, **`frontend/public/assets/trustlaunch-brand-source.png.png`**, **`docs/PHASE3_FRONTEND_DESIGN.vi.md`** untouched/excluded.

[Final git diff/status](./evidence/phase3-frontend-final-review/git-summary.txt):9 tracked files modified,109 insertions/35 deletions;14 new review files (report,2 scripts,11 evidence artifacts) remain untracked. Existing three excluded untracked entries unchanged. Temporary Anvil/Vite/preview processes created for this review were stopped after evidence capture.

**PHASE 3 FRONTEND FINAL REVIEW = BLOCKED**

**BLOCKERS = FR-01 (frontend create/enrollment/activation guard), FR-02 (unaccepted invitation cancel/expire cleanup)**

**PHASE 3 SEPOLIA ACCEPTANCE = NOT STARTED**

**PHASE 3 = IN PROGRESS**


## Re-review HIGH blockers — 2026-10-05

Scope chỉ FR-01/02 và prerequisite error mapping FR-09. Giữ nguyên toàn bộ valid Final Review edits/artifacts trước đó, không reset/stage/commit/push, không sửa contracts/deployments/manifests, không deploy public hoặc gửi Sepolia transaction. Sources: frozen frontend design/matrix, Reviewer system design/ADR/Coordinator implementation, Steps1–5, initial final review và actual four contracts.

### FR-01 / HIGH-1 — CLOSED

Original finding/root cause: Phase2 Registry form nhận human reviewer/retry72h; không có opt-in, approve-to-Coordinator/register action hoặc fresh activation admission guard. `registerProject` chỉ Funding nên activation trước enrollment làm mất admission permanently.

Fix: additive opt-in `/sepolia/create`, verify Coordinator Registry/token/Staking/decimals/policy bindings trước create; escrow reviewer=verified Coordinator, review/retry48h, budget20 mUSDC/milestone tách funding goal. Registry creation giữ transaction riêng, không tự approve/register/activate hoặc claim enrollment success. Link project tới public enrollment panel; hiển thị periods/milestone count/budget/allowance/status từ same-block reads, wallet-free enrollment status, Creator-only approve/register. Exact allowance approval tới Coordinator → receipt/readback → explicit register; insufficient balance/allowance, wrong terms, already enrolled hoặc enrollment too late bị chặn. Register transfers toàn bộ `2*n*10` một lần cho project; không per milestone enrollment.

Activation: existing escrow button có fresh `guardActivation` trước simulation/write: Creator UI gate, Funding và `totalContributed == fundingGoal`; nếu immutable reviewer binding là configured Coordinator, same B authoritative Registry/escrow/Coordinator/Staking bindings và constants, enrollment exists, escrow/creator identity, periods48h, available đúng full initial budget, reserved/openProposal/openReview0/notclosed. Simulation pinned B; canonical hash/signer checks trước ký. Account/chain event invalidate activation preparation kể cả đổi rồi quay về account cũ. Unconfigured contract reviewer được kiểm tra Coordinator binding; RPC failure không được xem như legacy success. Legacy Phase2 human/EOA reviewer không cần Phase3 enrollment; không đổi A/B/C hoặc default Phase2 terms. Contract `activateProject` itself permissionless; Creator restriction là existing UI policy, không tuyên bố creator-only contract.

Tests: creation opt-in + separate-success copy; enrollment terms/role/allowance/balance/duplicate/late; exact spender/calldata; public no-wallet status; fresh external enrollment changes; configured/missing-config/legacy activation; all four added writes unknown hash/context, duplicate controller block, receipt-only recheck, wallet/network invalidation và post-confirmation authoritative readback.

Browser: real UI tạo project hai milestones → exact approve40 → verify approval alone not enrolled → register → public authoritative exists/available40 → activate; trước enrollment, fully-funded Activate fresh preflight sends0 transactions và báo nguyên nhân. [New flow evidence](./evidence/phase3-frontend-final-review/high-blockers-anvil-browser.json).

### FR-02 / HIGH-2 — CLOSED

Original finding/root cause: ABI có cancel/expire nhưng typed controller/gateway/cards không dispatch; open pointer/reserved10 không tự hết hạn, chặn replacement/retry/budget close. Accepted timeout không dọn proposal chưa nhận.

Fix: creator-only “Hủy lời mời reviewer”, permissionless “Dọn lời mời hết hạn” (hoặc stale snapshot), explicit modal project/milestone/attempt/reviewer/action, same-block fresh authorization/open pointer/proposal ID/snapshot/time preflight trước actual API simulation. `expireProposal` mirror strict `timestamp > acceptBy`; proven stale `_matches` cho cleanup trước hạn. Expired-but-open label **Hết thời hạn chấp nhận — chưa dọn trạng thái**; không fake close theo wall clock. Closed reasons Cancelled/Expired/Stale chỉ từ canonical `ProposalClosed` event cho exact retained proposal, bounded recent20,000-block window; missing/pruned history giữ generic unknown, accepted status lấy review getter. Không slash reviewer chưa accept.

Receipt xong mới refresh Coordinator pointer/reserved/available; replacement chỉ sau actual pointer cleanup. Unknown cancel/expire giữ original sender/context/hash, block duplicate/all writes, receipt-only recheck không resend. Wallet/network changes invalidate dialogs, submitted evidence không mất. Accept-first, cleanup-first, expiry/accept boundary và external acceptance trước cancel confirmation đều fresh preflight guards; simulation/inclusion vẫn là protocol authority nếu mutation xảy ra sau preflight.

Browser: invite A → cancel → reserved returned/closed event label → invite B same attempt/new nonce+ID; actual Anvil X−1/X/X+1 expire simulation = blocked/blocked/allowed; noncreator cleanup → canonical closedExpired + reserved0/available40. Sau X+1 còn dưới24h nên replacement current attempt đúng luật bị chặn; direct baseline timeout + retry evidence → UI replacement attempt2 succeeds. Prepared creator cancel modal → reviewer stake/accept externally → confirm → fresh preflight sends0 stale cancellation, accepted UI replaces cleanup. Cancel-first stale acceptance also rejects simulation. [Receipts/boundaries/race/readback](./evidence/phase3-frontend-final-review/high-blockers-anvil-browser.json).

### Validation, mobile và performance

Final full suite **413 frontend tests / 42 files PASS**, **6 indexer tests PASS**; typecheck/lint (`tsc --noEmit`), deployment/Phase2/pinning/Phase3 Step2+Step5 script checks, production build, public-runtime, browser syntax và `git diff --check` PASS. No standalone ESLint configured. Existing public production browser modes live/429/timeout/offline PASS,0 transaction requests/local API violations/page errors. Existing Step4 timeout/retry/exhaustion/terminal claims, Step5 financial claims, mocked reviewer/dashboard browser regressions PASS. Không claim new Forge/security audit; source contracts unchanged.

New UI **320/375/768/1280**: no horizontal overflow; creation address wrapping fixed after first local viewport failure. Enrollment approval/register and cancel/expire dialogs: Tab trap, Escape, focus return PASS; status text explicit.36 state-width checks in new browser evidence; baseline financial/timeouts cũng verified4 widths. Full screen-reader/200% zoom/live wallet chưa claim acceptance.

[RPC re-measurement](./evidence/phase3-frontend-final-review/high-rpc-reads.json): dashboard unchanged23 logical/31 fallback requests; public project50/60 (before48/58), connected51/61 (before48/58): +2 review/retry getters, +1 connected allowance. Closed-unaccepted proposal alone adds one bounded event lookup and canonical event-block check for closure reason; no unbounded logs/new polling/focus/visibility refresh loops. New creation/activation preflight deliberately verifies bindings on explicit action; does not run continuously. Anvil lacks Multicall3, these are individual pinned fallback counts; real Sepolia p95/multicall targets remain unproved FR-06.

Durable regression evidence: [Step4](./evidence/phase3-frontend-final-review/high-regression4-browser.json), [Step5](./evidence/phase3-frontend-final-review/high-regression5-browser.json), [production read-only](./evidence/phase3-frontend-final-review/high-public-browser.json), [mocked dashboard](./evidence/phase3-frontend-final-review/high-dashboard-browser.json), [validation](./evidence/phase3-frontend-final-review/high-validation.json). All new signed evidence **ANVIL / LOCAL ONLY — NOT SEPOLIA ACCEPTANCE**.

Reproduce new flow: fresh localhost Anvil → `ANVIL_RPC_URL=... bun run setup:review-step2-anvil`; dev Vite with explicit31337/RPC/Registry/token/Coordinator/Staking config from fixture and local metadata API (`METADATA_DIR` only31337). `SMOKE_ORIGIN=... HIGH_FIXTURE_PATH=... node scripts/browser-review-high-blockers.cjs`; Playwright module/Chromium/library env as existing Step reports. Setup seeds baseline projects, nhưng **new project under test created/enrolled via actual UI**, không seeded enrollment substitute. Fresh separate Anvil fixtures for Step4/5 regressions; scripts use unlocked local accounts, no private keys/public writes.

### Re-evaluation toàn bộ findings

| Finding | Current status / readiness |
|---|---|
| FR-01 HIGH | CLOSED, new creation/enrollment/activation evidence above |
| FR-02 HIGH | CLOSED, canonical cleanup/boundary/race evidence above |
| FR-03 MEDIUM | Prior fixed same-block staking simulation retained; full regressions PASS |
| FR-04 MEDIUM | Accepted mounted-memory hash limitation remains; copy warnings retained; not full-reload persistence PASS |
| FR-05 MEDIUM | OPEN/accepted preparation limitation: pre-hash wallet stall/ambiguous transport/late hash recovery not proven; receipt-timeout handling with returned hash PASS. Must assess live-wallet acceptance separately |
| FR-06 MEDIUM | Open/accepted preparation: bounded extra reads measured; Sepolia p95/multicall unproved |
| FR-07 LOW | Prior timeout accessibility fix retained/PASS |
| FR-08 LOW | Prior create focus refresh fix retained/PASS |
| FR-09 LOW | CLOSED as FR-01 prerequisite: actual AlreadyRegistered/EnrollmentTooLate/UnsupportedProjectTerms Vietnamese mappings added |
| FR-10 LOW | Accepted current-milestone timeline/history selection limitation unchanged |
| FR-11 LOW | Accepted density/full-screen-reader limitation; new controls widths/keyboard PASS |
| FR-12 INFO | Prior corrected harness retained/PASS |
| FR-13 INFO | Expected future verified Sepolia Coordinator/Staking/config deployment dependency, NOT STARTED |

No remaining finding newly prevents **acceptance preparation**; remaining limitations are explicit, not proof Sepolia acceptance. Original severity inventory still0/2/4/5/2 (history), resolved2 HIGH/1 MEDIUM/3 LOW/1 INFO; unresolved/accepted0/0/3/2/1. No change to any SEP acceptance row.

Git: `main`, HEAD unchanged `1df332727b088d887c40ad21eae3217051a9da93`; original dirty Final Review work preserved, all remediation unstaged/uncommitted, no push. Four protected Solidity sources and all contract tree have empty git diff. Excluded `frontend/poc/`, brand-source PNG and untracked frontend design remain untouched. Current inventory in [git summary](./evidence/phase3-frontend-final-review/high-git-summary.txt).

**PHASE 3 FRONTEND FINAL REVIEW = PASS**

**READY FOR SEPOLIA ACCEPTANCE PREPARATION**

**BLOCKER: 0 / HIGH: 0 / MEDIUM: 3 / LOW: 2 / INFO: 1 (remaining open/accepted)**

**PHASE 3 SEPOLIA ACCEPTANCE = NOT STARTED**

**PHASE 3 = IN PROGRESS**
