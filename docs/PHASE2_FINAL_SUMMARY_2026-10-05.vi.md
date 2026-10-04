# TrustLaunch Phase 2 — final summary 2026-10-05

**PHASE 2 = CLOSED / PASS. PROJECT C ACCEPTANCE = PASS. PHASE 3 = NOT STARTED.** Closure commit `b8d9e788174c8bd9572ea8a98d4b795f86064545` đã push `origin/main`; [CI exact SHA 37249047350](https://github.com/tienmanhITcode280605/TrustLaunch/actions/runs/37249047350) completed/success cho frontend và contracts. [Phase 3 handoff](./PHASE3_HANDOFF_2026-10-05.vi.md) ghi immutable baseline, invariants và planning boundary; chưa triển khai Phase 3.

## Mục tiêu và kiến trúc đã giao

Phase 2 mở rộng Phase 1 escrow thành Registry nhiều project, identity/discovery/event-derived history, form tạo dự án và live detail, portfolio theo ví, historical pagination, public metadata pinning; Demo Mode tiếp tục tách khỏi `/sepolia/*`.

`ProjectRegistry.sol` tạo **một MilestoneEscrow riêng mỗi project**; ID deterministic từ Creator + slugHash; duplicate Creator/slug bị từ chối. Registry lưu Creator/escrow/metadata commitment, không giữ hoặc route funding token. Escrow giữ financial accounting/lifecycle/permissions riêng. URI và Keccak commitment là hai field khác nhau; metadata JSON không chứa CID của chính nó.

Live Sepolia Registry/escrow RPC là authority cho identity, discovery, current state, balances và quyền. Static independently replay-verified snapshot chỉ là historical feed tới finalized cutoff; có pagination và explicit partial-history label. Bun/SQLite là local replay/persistence/idempotency/conflict/reorg/projection verification và snapshot-generation tooling. Không có/không yêu cầu hosted continuous indexer. [Architecture decision](./PHASE2_ACCEPTANCE_ARCHITECTURE_RECONCILIATION_2026-10-04.vi.md).

## Project roles và deployment baseline

Chain Ethereum Sepolia `11155111`; public origin `https://trustlaunch.pages.dev`.

| Component | Address / vai trò |
| --- | --- |
| Registry | `0xD41e0f22C003F6df0F6ff6A69b279A6d29dc2c3e` |
| MockUSDC, 6 decimals | `0xB6e887c91aEE5bF543545ccdF2Df717844ECd609` |
| Creator | `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce` |
| Reviewer | `0xA52992d10d8E9a6bb0689109E953F0BAb98CBF69` |
| A escrow | `0x07A301D4337da801B9FefC8f5c3249b009EcFdaB` — Funding/isolation reference |
| B escrow | `0x4358D56F29aEDb5Ddb630669D830594E16d54F51` — lifecycle đến Completed/Creator Withdraw |
| C escrow thực tế | `0xD586d3eE4DeC178798f142A7f902121E3a6A933e` — final public-origin real-wallet acceptance |

Deployment manifests trong `contracts/deployments/sepolia/` là authority cho addresses/ABI/deployment blocks. A/B/C không được recreate hoặc rerun lifecycle khi chưa có concrete regression evidence.

## Wallet và production deployment lessons

EIP-6963 chọn đúng MetaMask provider; `eth_accounts` chỉ đọc origin-authorized accounts, `eth_requestAccounts` mới mở permission flow. `Kết nối MetaMask` gọi `reconnectWallet()` rồi account/chain readback trên **cùng provider**. `accountsChanged`/`chainChanged` cập nhật state; stale responses và wrong chain không được cấp quyền tài chính. Không thay readback bằng `isConnected()`.

Workspace từng có reconnect flow nhưng production dùng bundle cũ. Content comparison của HTML/create/helper đã chứng minh khác implementation; bundle hashes khác riêng lẻ không chứng minh lỗi. Production redeploy `f703c444-66e9-4af5-b455-e751f609fedf` từ dirty worktree đã đồng bộ public HTML/main/create/helper byte-for-byte với dist, trước manual wallet prerequisite PASS. Trước khi rewrite behavior, luôn đối chiếu **workspace → dist → actual deployment**, gồm build-time configuration. [Historical public preflight/reconciliation](./PHASE2_PROJECT_C_PUBLIC_PREFLIGHT_2026-10-05.vi.md) và `public-postdeploy-verification-2026-10-05.json` giữ nguyên chronology.

## Metadata/IPFS/pinning

Worker `trustlaunch-pinning`, endpoint `https://trustlaunch-pinning.tienmanh1728.workers.dev/v1/pins`; exact Origin `https://trustlaunch.pages.dev`. `publicPinning.ts` gửi canonical raw JSON; Worker validate size/schema, upload exact file bytes qua Pinata public network và trả CID/URI/hash/size/fileId; public gateway readback phải hash-match trước dùng URI. Không đưa Pinata JWT vào frontend. Access token riêng dùng server/local env, không `VITE_*`, không bundle/log/evidence/commit; `.env` untracked/gitignored mode `0600` được xác minh bằng metadata file, không đọc giá trị.

Một pin C được giữ cùng CID; ambiguous upload không retry tự động; propagation chỉ retry readback. Cache/rate window chỉ per isolate, không durable/shared/exactly-once. Hash là integrity commitment, không chứng minh truth hoặc permanent retention.

| Project C canonical field | Exact value |
| --- | --- |
| Source | `docs/metadata/phase2-sepolia/project-c-v1.json` |
| Bytes | UTF-8 **403**, không trailing newline |
| CID | `bafkreiesjmodcchopidpmpvnyljszzczmljilj7ioptjgo5d5lux4qt2qu` |
| URI | `ipfs://bafkreiesjmodcchopidpmpvnyljszzczmljilj7ioptjgo5d5lux4qt2qu` |
| Keccak-256 | `0x39fc4279f9a5e09addeef93849f539c19d53ce274c43ea65d6021f2b34e52487` |
| Public readback | HTTP 200; exact 403 bytes, byte equality/hash PASS |

Không regenerate/reformat file này, thay CID/hash hoặc chạy lại preparation generator. Form amounts nhập `1` / `0.4` / `0.6` mUSDC và dùng `parseUnits(value, 6)`; defaults `1000` / `400` / `600` là test amounts khác, không phải raw canonical C.

## Project C final transaction và acceptance

Tx `0x1be17b46b98350244d704f1976744e234ea1d1218b4068201e2d9173205a5dd8`, receipt **success** block `11845451`, sender Creator, ETH value `0`. Event từ Registry, canonical ID `0x5ead486c337716875454c01ea54a38001972f35f3804636ea260ccb4c9e964d4`, actual escrow C như bảng. Slug `phase2-sepolia-c`, title `TrustLaunch Phase 2 Sepolia C`.

Goal raw `1000000`; funding deadline `1791763200`; review/retry `172800`/`259200`. Milestones raw `400000`/`600000`, deadlines `1792368000`/`1792972800`, criteria hashes từ canonical bytes. Receipt/current snapshots `11845451`/`11845483` xác nhận Funding, contribution/accounting/token balance `0`, hai Pending milestones; không thực hiện funding/lifecycle C.

**Outer `tx.to` là MetaMask DelegationManager `0xdb9B1e94B5b69Df7e401DDbedE43491141047dB3`.** Verified inner execution target Registry, function `createProject(input)`, value `0`, toàn bộ canonical terms đúng. Decode wrapper + Creator self-delegation + Registry event/state/escrow evidence corroborate effect. User explicitly chấp nhận **“Chấp nhận inner Registry call đã xác minh”**. Không gọi outer target là Registry, cũng không reopen Phase 2 vì outer target khác Registry.

Actual production browser PASS: manual live list refresh/C xuất hiện; detail từ list; new-tab direct deep-link; F5-equivalent reload với fresh live Registry/escrow; metadata URI/hash/title/criteria đúng. 48 read-only RPC, 0 write requests/page errors. User xác nhận **“Đã reload: đúng Creator và Sepolia 11155111”**; wallet evidence user-reported được tách khỏi independent Chromium không wallet. [Final acceptance](./PHASE2_PROJECT_C_POST_TRANSACTION_ACCEPTANCE_2026-10-05.vi.md), [on-chain evidence](./evidence/phase2-project-c/post-transaction-2026-10-05.json), [production browser evidence](./evidence/phase2-project-c/browser-production-2026-10-05.json).

## Performance và final validation baseline

Critical RPC phases giảm **37 → 13**, khoảng **65%**. Registry sample **1.184 → 528 ms**, escrow initial **1.211 → 918 ms** đến từ các ngày khác nhau: không claim statistically stable latency improvement. Public metadata/gateway có latency riêng; không eager history logs hoặc polling tự động. [Performance report](./PHASE2_FINAL_PERFORMANCE_AND_ACCEPTANCE_2026-10-04.vi.md).

Closure local validation 05/10:

- Frontend **161/161**, 27 files; indexer **6/6**.
- Lint; deployment, Phase 2, pinning/Project C scripts typechecks; frozen-lockfile install PASS.
- Production Vite build; public-runtime guard và static snapshot integrity pin PASS.
- Foundry 1.7.1 build/tests **38 PASS**; local formatter không tương thích HEAD. CI-compatible **Forge 1.8.4 fmt/build/test PASS**, 34 unit/fuzz tests + 4 invariant checks grouped as one invariant suite entry (runner reports **35 PASS**). Không mất invariant; không sửa Solidity để accommodate formatter.
- `git diff --check` PASS; redacted Gitleaks review không có unresolved secret finding. Ignored env/secrets không mở khi scan; exact public MockUSDC address/accounting prose/empty example false positives được review riêng.

CI được mở rộng để giữ các checks Phase 2/pinning/indexer/public-runtime, pin Forge `v1.8.4` để tránh formatter drift. Không chạy lại Sepolia lifecycle hoặc network `snapshot:verify`: historical Tenderly DNS ETIMEOUT không bị sửa thành snapshot failure; local pinned built snapshot integrity PASS không được claim là fresh independent network replay.

## Acceptance criteria satisfied

| Criterion | Evidence |
| --- | --- |
| Multi-project discovery / independent escrows | Registry tests, A/B/C receipts/events/records |
| Duplicate/invalid deterministic rejection | Contract tests + frontend builder validation |
| Financial isolation | Independent escrow tests và B per-action/A readback evidence |
| Database reset/replay equivalence | Local replay/idempotency/conflict/reorg evidence, 6 indexer tests |
| Direct-link/reload correct project | A/B history và actual production C deep-link/reload |
| Demo vs on-chain separation | Routes/config/runtime guards, production C live reads |
| Final real-wallet/public-origin composite gate | C receipt/event/readback/metadata/browser + user wallet/inner-call resolution |

## Known follow-ups và Phase 3 boundary

**PROD-REPUTATION-001 — OPEN:** user báo MetaMask unsafe/malicious warning cho production domain. Nguồn/reason và false-positive hypothesis MetaMask/Blockaid chưa được điều tra; đây là production-readiness/UX/reputation issue riêng, không làm mất protocol acceptance. Phải điều tra trước khi mời external users kết nối ví; không disable/bypass wallet security, không gửi external report trong closure task.

Static history sau cutoff có thể partial; hosted indexer là optional future scaling. Portfolio đọc toàn Registry O(projects), chưa benchmark scale lớn. Pinning quota/dedup per isolate cần hardening khi mở rộng. Gas quotes và smart-account overhead thay đổi theo execution; receipt mới là fee authority. Cache, POC indexer và brand-source artifact được giữ ngoài closure commit, không biến POC thành accepted production feature.

Phase 3 **chỉ planning sau closure**, theo ROADMAP “Reviewer Registry, Reviews, and Bounded Staking”: chuẩn bị design/ADR cho `ReviewerStaking` và `ReviewCoordinator`, principal/reward liabilities/locks, funded reward budget, và narrow coordinator-to-escrow result interface. Escrows A/B/C đang deploy có immutable reviewer và không được retrofit bằng source edits; cần chốt versioned new-deployment/integration approach trước code. Không đổi custody/accounting, metadata bytes/addresses, same-provider reconnect/manual signing gates, fail-closed live authorization hoặc receipt/event acceptance rules.
