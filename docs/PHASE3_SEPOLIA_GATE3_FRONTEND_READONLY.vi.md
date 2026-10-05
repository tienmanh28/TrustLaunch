# Phase 3 Sepolia — Gate 3 local frontend / read-only

Ngày 2026-10-06, Asia/Saigon. **PHASE 3 SEPOLIA GATE 3 = PASS** cho local configuration, production build và read-only integration. Không giao dịch/signature, không deploy/publish, không tạo D/E, không bắt đầu Gate 4. Evidence: [gate3](./evidence/phase3-sepolia/gate3/).

## 1. Repository / nguồn

`main`; HEAD và local `origin/main` = `bdc5eccc136d6babba780fa0440f7e6633fd1441`. Tracked/index tree sạch ở precheck. Không fetch; không khẳng định remote server mới nhất. Đọc preparation, Gate1/Gate2, final frontend review và actual config/gateway/RPC code. Final review re-review PASS là authority cho readiness; giữ các limitations đã accepted.

Ba excluded paths giữ nguyên: `docs/PHASE3_FRONTEND_DESIGN.vi.md`, `frontend/poc/`, `frontend/public/assets/trustlaunch-brand-source.png.png`. Precheck còn thấy **existing untracked Gate3 artifacts** và ignored `.env.local` đã có canonical configuration: khác inventory dự kiến, nhưng không tracked drift. Giữ nguyên các artifacts có sẵn, tạo fresh snapshots/harness riêng; không dùng kết quả cũ để claim checks mới PASS. Saved `browser-result.json` cũ BLOCKED do ambiguous selector; fresh result bên dưới là successful run mới. Không sửa tracked frontend/contracts/manifests/matrices.

## 2. Exact keys / local values

Authority: `frontend/src/blockchain/config.ts`, không thêm biến duplicate. `frontend/.env.local` ignored bởi `.gitignore`; canonical values hiện có được kiểm tra và giữ lại, không đưa secrets/local runtime file vào Git.

| Key | Local value |
|---|---|
| `VITE_ONCHAIN_CHAIN_ID` | `11155111` |
| `VITE_SEPOLIA_REGISTRY_ADDRESS` | `0xD41e0f22C003F6df0F6ff6A69b279A6d29dc2c3e` |
| `VITE_SEPOLIA_REGISTRY_DEPLOYMENT_BLOCK` | `11793704` |
| `VITE_SEPOLIA_MOCK_USDC_ADDRESS` | `0xB6e887c91aEE5bF543545ccdF2Df717844ECd609` |
| `VITE_SEPOLIA_REVIEW_COORDINATOR_ADDRESS` | `0x3af777bfc0679574ce946be46b2a2b4464cee2bf` |
| `VITE_SEPOLIA_REVIEWER_STAKING_ADDRESS` | `0x6308117261a2c2fe9229d5203a186a8dd1f70926` |
| `VITE_SEPOLIA_REVIEW_COORDINATOR_DEPLOYMENT_BLOCK` | `11850586` |

Registry/token/block env overrides chỉ dùng DEV; PROD đọc accepted Registry/token manifests. Phase3 keys dùng cả DEV/PROD. `VITE_SEPOLIA_RPC_URL` được parser đọc trong DEV nhưng Sepolia transport luôn dùng PublicNode/Tenderly pool; không fallback Anvil. Existing legacy escrow keys thuộc Phase1 `/sepolia`, không dùng làm Phase3/project addresses. Không đổi Cloudflare environment.

Actual parser được bundle trực tiếp từ source với Vite-loaded env cho DEV và PROD: [config-validation.json](./evidence/phase3-sepolia/gate3/config-validation.json) **PASS**, chain11155111, all four addresses normalize/checksum đúng, nonzero/canonical, deployment block đúng. Checksum Coordinator `0x3Af777bfC0679574Ce946BE46b2a2b4464cEE2BF`; Staking `0x6308117261a2c2FE9229D5203a186a8DD1F70926`. Không active placeholder hoặc Anvil address.

## 3. Build / tests

`npm run lint` = `tsc --noEmit`, đồng thời typecheck/lint của repo; không standalone ESLint. **PASS**. `npm test`: **413 tests / 42 files PASS**. `npm run build`: production Vite **PASS**, local Sepolia Phase3 env loaded, không missing config error. Không publish output. Logs: [typecheck/lint](./evidence/phase3-sepolia/gate3/typecheck-lint.txt), [tests](./evidence/phase3-sepolia/gate3/frontend-tests.txt), [build](./evidence/phase3-sepolia/gate3/production-build.txt). Actual PROD parser kiểm tra anchors từ manifests, không chỉ tìm address strings trong bundle.

## 4. Coordinator readback

Live reads qua actual `ReviewerGateway` và `readProjectReview`; gateway kiểm tra code cả Registry/token/Coordinator/Staking, chain, decimals6, bindings và policy. Snapshot trước B **11851483**, sau B **11851491**, canonical hashes rechecked. [Before](./evidence/phase3-sepolia/gate3/fresh-before.json), [after](./evidence/phase3-sepolia/gate3/fresh-after.json).

Coordinator code tồn tại; Registry/token/staking đúng canonical. `policyHash = 0xf870c1d31a6107a92fc1dd6af30c63fdc2a22f62866eaaef8aac06139300ca41`. `REWARD_PER_REVIEW=10000000`, `ACCEPTANCE_TIMEOUT=86400`, `MINIMUM_REVIEW_TIME=86400`, `REVIEW_PERIOD=172800`, `RETRY_PERIOD=172800`. `totalAvailable/totalReserved/totalRefundable/totalRewardCredit=0`. Exact constants/bindings assertions: [validation](./evidence/phase3-sepolia/gate3/economic-and-binding-validation.json). Gate2 runtime/source verification vẫn là deployment evidence; không claim explorer source verification mới.

## 5. Staking readback

Staking code tồn tại; token=canonical MockUSDC, coordinator=canonical Coordinator. `MINIMUM_STAKE=BOND_PER_REVIEW=100000000`, `INACTIVITY_SLASH=10000000`, `WITHDRAWAL_DELAY=172800`, `MAX_CONCURRENT_REVIEWS=4`. `totalPrincipal=totalSlashCredit=0`. Reviewer A principal/locked/pending/active/available/capacity/reward/compensation đều0, eligible=false; không fabricate capacity từ cap4. Gateway đọc balance/allowance cùng pinned block.

## 6. Browser read-only

Local Vite **http://127.0.0.1:4304**, route `/sepolia/reviewer`, headless Chromium. [Fresh browser result](./evidence/phase3-sepolia/gate3/browser-fresh-result.json), [observer screenshot](./evidence/phase3-sepolia/gate3/reviewer-fresh-observer.png), [live reads screenshot](./evidence/phase3-sepolia/gate3/reviewer-fresh-live-reads.png).

Wallet-free direct/reload/navigation-back: valid observer copy, không wrong-config warning, **0 RPC** trước account connect theo actual design. Disconnected dashboard không tự lấy staking account/global snapshot; hiển thị chưa đọc được thay vì invent zero/account. Phase3 binding/stats được verified qua gateway và connected identity fixture. Không transaction prompt/signature request; no page exception, no critical RPC error. Có React development console warnings được ghi LOW bên dưới, không claim console hoàn toàn sạch.

Browser RPC được Playwright `route.fetch` chuyển đến **actual public Sepolia endpoints**, không mock contract state. Timing là controlled local execution-host network, không đại diện production browser/CORS/mobile network. Public origin rollout/CORS acceptance không thuộc gate này.

## 7. Wallet / reload / reconnect

**Real MetaMask = NOT RUN**; không cần wallet ownership để kiểm tra Gate3 reads. Injected EIP1193/EIP6963 provider chỉ cung cấp canonical A/Creator identities, rejects mọi method ngoài `eth_accounts`, `eth_chainId`, `eth_requestAccounts`; không ký, không chứng minh quyền kiểm soát thật.

Explicit connect A → live snapshot/invitations PASS; disconnect event → observer/clear forms PASS; explicit reconnect → refresh PASS; Creator account change → correct account/balance1900 mUSDC PASS; simulated chain1 → mismatch warning/clear stake form PASS. Direct route và wallet-free reload PASS; navigation từ A/B/C trở lại reviewer PASS. Connected persisted extension session/full reload và manual MetaMask reconnect **NOT RUN**, không suy diễn từ fixture. [Wallet requests and scenarios](./evidence/phase3-sepolia/gate3/browser-fresh-result.json).

## 8. Phase2 project regression

Direct detail routes của actual Registry A/B/C render “Live from Sepolia · Registry verified” và “Không áp dụng hệ thống reviewer Phase 3 cho dự án này.” Public reads không cần wallet. Gateway snapshots: `supported=false`, enrollment/project/proposal `exists=false`; immutable EOA reviewers không đổi. Không giả gán enrollment mới cho legacy projects. A Funding, B Completed, C Funding vẫn baseline; metadata/creator/escrow/terms và Phase3 state fields đã so before/after. Không claim audit mọi storage slot.

## 9. Public RPC snapshot

Một successful run, không statistically stable p95/target closure. [Counts/groups/latency](./evidence/phase3-sepolia/gate3/rpc-read-snapshot.json).

| Sample | Completed RPC | Rough latency |
|---|---:|---:|
| Reviewer wallet-free initial |0|1041ms page marker |
| Reviewer A explicit connect + live reads/discovery |13|1342ms |
| Reconnect |12|1010ms |
| Creator account change |12|802ms |
| A/B/C full detail + Phase3 panel |23 /24 /26|2089 /2094 /2093ms |
| Gateway config/account validation, pinned B |7|612ms |
| Gateway public project Phase3 snapshot A/B/C |16 mỗi project|1048 /1170 /1034ms |

Successful browser total **110 RPC**: chainId4, blockNumber7, getBlock22, code32, eth_call39, logs6. Individual latency88–321ms, mean114.5ms. Reads gồm pinned head/block/hash, code/bindings/constants/decimals, Multicall3 account/group reads, bounded discovery logs, Registry/escrow/project enrollment + review states, canonical rechecks. Zero RPC timeout/error trong successful run. Boundary counts phụ thuộc completed readiness markers; in-flight request có thể sang sample kế tiếp. Sandbox-only first attempt bị DNS/socket restrictions; network-enabled read-only retry PASS, không contract/config failure.

## 10. Empty states

Wallet disconnected: observer + unknown/unread account value, không fake zero. Connected A: authoritative zero stake/reward/compensation, economic ineligibility copy, empty active reviews, “Không có lời mời trong toàn bộ phạm vi đã kiểm tra.” No reward/compensation claim available. Project count3, chưa D/E, A/B/C không supported Phase3 là expected empty protocol state, không config error.

## 11. No public writes

[Proof](./evidence/phase3-sepolia/gate3/no-public-write-proof.json): B11851483→11851491, both canonical. Registry count **3→3**. Creator/A/B token balances, totalSupply, role nonces unchanged; Coordinator/Staking ledgers unchanged; Coordinator/Staking custody0. A/B/C enrollment absent before/after. **0 logs** trên inclusive interval cho Registry, MockUSDC, Coordinator, Staking và all3 existing escrows, bao gồm ERC20 approval/transfer, enrollment/staking/review events.

All recorded RPC methods allowlisted reads; không estimate/simulation hoặc wallet write/sign trong harness. Transaction hashes created **[]**. No MetaMask confirmation vì không extension tham gia; không claim đã quan sát hoạt động MetaMask thật. Đây là scope-specific before/after + event proof, không global guarantee cho unrelated wallets. Không faucet/approve/stake/enroll/activate/invite/create/publish. Không commit/push.

## 12. Findings

| Severity | Finding | Disposition |
|---|---|---|
| BLOCKER |0|Contract/config/build/read-only checks PASS |
| HIGH |0|No newly observed HIGH |
| MEDIUM |0 new|FR04/05/06 accepted prior limitations giữ nguyên; one-sample metrics không close p95/performance acceptance |
| LOW |1|8 React duplicate sibling-key warnings tại project detail A/B/C. Actual `HistoricalActivity` và `ProjectReviewerPanel` cùng `key=projectId` trong sibling set (`SepoliaProjectPage.tsx`). Page/readback vẫn đúng; no exception. Ghi nhận cho localized follow-up, không sửa tracked source trong configuration gate |
| INFO |2|Pre-existing Gate3 untracked artifacts/config được giữ và independently reverified; real MetaMask ownership/persistence NOT RUN, identity fixture only |

Existing harness selector issues (ambiguous Snapshot block và formatted1,900 balance) được sửa trong **new untracked** `browser-fresh.cjs`; actual app code không đổi. Existing failed evidence giữ nguyên để traceability. Final fresh successful result là gate evidence.

## 13. Verdict / next gate / stop

**PHASE 3 SEPOLIA GATE 3 = PASS**

**LOCAL SEPOLIA FRONTEND CONFIG = PASS**

**READ-ONLY PHASE 3 INTEGRATION = PASS**

**READY FOR GATE 4 — PROJECT D CREATION + ENROLLMENT**

**PHASE 3 SEPOLIA ACCEPTANCE = IN PROGRESS**

**PHASE 3 = IN PROGRESS**

STOP. Gate4 readiness không authorization cho create/enroll hoặc signature. Gate4 cần fresh metadata/deadlines/wallet control/chain/funding checks và explicit signing gates theo preparation. Không bắt đầu Gate4 hay publish production. Report/evidence chưa commit/push; ignored local config giữ ngoài Git.

## 14. Git checkpoint closure — 2026-10-06

**PHASE 3 SEPOLIA GATE 3 CHECKPOINT = CLOSED** sau khi commit/push checkpoint và CI contracts/frontend PASS được xác nhận. Các câu “không commit/push” và `committed=false` / `pushed=false` trong evidence là snapshot của original Gate3 execution trước checkpoint này. Checkpoint chỉ thêm report/evidence và support harness; contracts/frontend production source/config không đổi, ignored local runtime config không staged. JSON syntax, report/evidence consistency, offline before/after comparisons và secret scan PASS; staged whitespace check thực hiện trước commit. LOW duplicate-key warning giữ nguyên; real MetaMask NOT RUN. Public transactions/signatures = 0; không bắt đầu Gate4, không publish frontend.
