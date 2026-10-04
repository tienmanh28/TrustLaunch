# Public frontend foundation — 2026-10-03

> **Current closure checkpoint — 2026-10-05:** PHASE 2 = PASS; PROJECT C ACCEPTANCE = PASS; PHASE 3 = NOT STARTED. Xem [final summary](./PHASE2_FINAL_SUMMARY_2026-10-05.vi.md) và [Project C acceptance](./PHASE2_PROJECT_C_POST_TRANSACTION_ACCEPTANCE_2026-10-05.vi.md). Các trạng thái pending/not sent/chưa deploy bên dưới là checkpoint lịch sử theo ngày/section; giữ nguyên chronology, không phải current gate.

> **Acceptance reconciliation 2026-10-04:** Kiến trúc trong tài liệu này đã được duyệt làm Phase 2 public read architecture. Live Sepolia Registry/escrow RPC là authoritative cho current discovery, identity, lifecycle/state, balances, financial state và permissions. Snapshot là indexed historical feed tới documented finalized cutoff; events sau cutoff có thể partial tới lần regenerate + re-verify. Fresh project vẫn discover ngay qua live Registry. Bun/SQLite indexer là local rebuildable replay/persistence, verification và snapshot-generation subsystem, không phải production authority. TrustLaunch không vận hành/claim hosted continuous production indexer trong Phase 2; xem [reconciliation](./PHASE2_ACCEPTANCE_ARCHITECTURE_RECONCILIATION_2026-10-04.vi.md).

## IMPLEMENTATION STATUS

**PASS cho foundation, chờ user review trước deployment.** Public production build chạy trên static hosting, đọc trực tiếp Sepolia và có verified historical fallback. Không deploy Cloudflare Pages, không ký/gửi blockchain transaction, không dùng paid infrastructure. Các wallet writes trong unit tests là mock hoàn toàn.

Kiến trúc: Cloudflare Pages Free (chưa deploy) + PublicNode primary + Tenderly secondary + static historical snapshot. Bun/viem/SQLite indexer, replay, persistence, `index:watch`, `serve:indexer` và historical evidence được giữ nguyên. Không thay Solidity hay role/security rules. Working tree đã có nhiều thay đổi/evidence trước lượt này; không quy chúng thành thay đổi mới của foundation.

## FILES CHANGED

Các file thay đổi/thêm trong lượt này, tính riêng khỏi working tree có sẵn:

| Phần | Files |
|---|---|
| RPC/config | `frontend/src/blockchain/rpcTransport.ts`, `rpcTransport.test.ts`, `config.ts`, `config.test.ts`, `gateway.ts` |
| Registry/discovery | `frontend/src/blockchain/registryGateway.ts`, `registryGateway.test.ts`, `readBatch.ts`, `readModel.ts`, `readModel.test.ts` |
| Snapshot | `frontend/src/blockchain/historicalSnapshot.ts`, `historicalSnapshot.test.ts`, `snapshotPin.json`, `frontend/public/historical/sepolia-v1.json`, `frontend/scripts/historical-snapshot.ts` |
| UI | `SepoliaProjectsPage.tsx`, `SepoliaProjectPage.tsx`, `HistoricalProject.tsx`, `SepoliaEscrowPage.tsx`, `SepoliaEscrowPage.lifecycle.test.tsx`, `SepoliaCreateProjectPage.tsx` trong các thư mục tương ứng ở `frontend/src/pages/` |
| Verification | `frontend/scripts/browser-public-smoke.cjs`, `check-public-runtime.ts`, `verify-finalize1-browser-snapshots-sepolia.ts` |
| Commands/docs | `frontend/package.json`, `frontend/.env.example`, `frontend/README.md`, report này |
| Evidence mới | `docs/evidence/public-foundation/browser-read-only-2026-10-03.json`, `snapshot-read-only-2026-10-03.json` |

`verify-finalize1-browser-snapshots-sepolia.ts` chỉ sửa typing cho dynamic read helper/error để typecheck toàn project pass; không đổi historical evidence hay RPC assertions. Không sửa indexer source, `reindex-registry.ts` hoặc `serve-indexer.ts`.

## RPC TRANSPORT

Registry và escrow dùng chung pool; client public chỉ chấp nhận read methods. Wallet signing vẫn qua selected EIP-1193 provider, với signer/chain validation và simulation hiện có.

- Timeout mỗi HTTP attempt: **4 giây**, gồm response body.
- Total deadline: **20 giây cho mỗi logical JSON-RPC request**, gồm chain verification/retries/fallback. Đây không phải deadline chung cho toàn bộ nhiều-stage page load.
- Tối đa **2 attempts/provider** (một lần đầu + một retry), không có tầng retry transport viem bổ sung.
- HTTP 408/429/5xx, network errors, timeout và một số lỗi RPC tạm thời được retry/fallback. Contract revert/invalid request không được retry như network failure; giữ error code/data.
- Sau hết budget của provider: cooldown **30 giây**, bỏ qua provider đó ở các request tiếp theo. Hết cooldown, primary được thử lại khi có request mới, không background health polling.
- Verify `eth_chainId` khi đổi provider hoặc hết TTL health verification 60 giây. Wrong chain không được cung cấp application data.
- Request giống nhau đang chạy được deduplicate. Không cache latest/blockNumber response qua các lần refresh.
- Public endpoints không chứa API key; production bỏ qua local environment RPC/address/chain overrides, dùng verified deployment manifests trong repo.

## PRIMARY/FALLBACK

PRIMARY: `https://ethereum-sepolia-rpc.publicnode.com`

SECONDARY: `https://sepolia.gateway.tenderly.co`

Pool được chia sẻ giữa Registry/escrow trong cùng module/browser tab; health không tồn tại trên server. Browser smoke chứng minh fallback thật đọc từ Tenderly khi primary bị fault injection 429 hoặc timeout.

## REGISTRY DISCOVERY

Live `projectCount` + `projectIdAt` là authoritative. Không cần indexer API, không cần snapshot count khớp live count. Page tối đa **20 IDs**, bounded concurrency 20, viem Multicall3 gộp các reads cùng tick/block. Code/token identity verification được chia sẻ cho các reads cùng block trong gateway.

Discovery đọc fresh block, rồi dùng cùng block cho count và IDs. Chỉ đọc full record/escrow verification khi mở detail; bỏ record-by-record verification lặp trên list. Snapshot có thể hiện ngay trong lúc chờ RPC, với nhãn historical/checking live; kết quả live luôn thay thế danh sách historical.

## PROJECT C REFRESH BEHAVIOR

Danh sách đọc live khi mount, manual refresh và khi quay lại từ trang Create Project/detail. Latest cache của client bị tắt. Không có page cache cần chờ hết TTL hoặc invalidation server.

Một project thật được tạo sau snapshot sẽ hiện trong live Registry mà không redeploy/replay/indexer. Unit test mô phỏng live count 3 với snapshot 2, và đọc lại danh sách sau count đổi. Browser smoke xác nhận manual refresh và route return phát sinh fresh Registry reads. **Không tạo Project C thật trong lượt này**; on-chain creation → UI acceptance vẫn cần transaction gate riêng.

Detail project absent from verified snapshot được ghi **Project created after snapshot**, với **Recent events may be partial**. Không suy ra không tồn tại project chỉ vì thiếu trong snapshot.

## SNAPSHOT

Snapshot đã generate rồi verify bằng một lượt **real Sepolia replay độc lập lần hai**:

| Thuộc tính | Giá trị |
|---|---|
| Chain | Sepolia 11155111 |
| Registry | `0xD41e0f22C003F6df0F6ff6A69b279A6d29dc2c3e` |
| Coverage start | Registry deployment block 11793704 |
| Finalized cutoff | **11833340** |
| Cutoff hash | `0x530936d7a459b09f2983de0311fbe46b9ba4305638f4d87f443280c6e5edc80d` |
| Projects/events | **2 / 11** |
| Generated | 2026-10-03T04:05:16.249Z |
| Keccak integrity pin | `0x4960e43daebe0d4e938a97f216b4cbb548dcb3d6c16fa4e64af8232fdfffdccd` |
| Static size | 26,664 bytes |

Schema version 1 có chain/Registry/token/deployment identity, finalized cutoff/hash, generatedAt, generator path, ABI/index schema versions, configured keyless RPC provider set, full Registry records, exact-block escrow state, creation blocks, indexed activity, raw replay logs và verified block hashes. Bigint được encode dạng `{__bigint: "decimal"}`.

Generator dùng **IndexStore/syncIndex thật** trên SQLite in-memory, replay theo range 500 blocks, xác minh log block hashes/cursor, rồi so full Registry count/order/record và escrow state ở cùng cutoff. Recheck cutoff hash trước khi ghi. Không dùng database/evidence fixture làm snapshot, không đoán records, không sửa database local của indexer.

Verifier fetch/replay lại toàn coverage và exact-block reads độc lập; so records, states, activity, raw logs và block hashes với artifact. Frontend kiểm integrity pin cùng schema/provenance/identity/bounds trước khi hiển thị. Tests reject edited bytes, mixed blocks, duplicate projects, wrong identity/provenance và snapshot chứa wallet account state.

Pin chứng minh artifact khớp build đã review, không phải chữ ký blockchain hay bảo đảm độc lập khỏi trust vào public RPC/maintainer. `rpcProviders` là tập endpoints được cấu hình cho transport, không khẳng định cả hai đều trả từng read. Manifest và artifact cần review cùng build. Snapshot coverage là Registry projects A/B; standalone legacy Phase 1 escrow `/sepolia` vẫn chỉ có live/session display hints, không được gán giả vào Registry replay.

```bash
cd frontend
bun run snapshot:generate  # read-only; requires network; writes artifact + pin
bun run snapshot:verify    # read-only; independent complete replay
bun run build
bun run check:public-runtime
```

Regenerate historical snapshot là thao tác developer/build-time, không tự chạy trong browser hay deploy job. Snapshot mới cần review/rebuild để cập nhật lịch sử public; project discovery mới không cần việc này.

## HISTORICAL FALLBACK

Static snapshot load độc lập với RPC, có thể xem list/history/project historical state dù cả hai providers chết. UI dùng các nhãn:

- Live from Sepolia
- Historical indexed snapshot through block X
- Live Sepolia unavailable
- Project created after snapshot
- Recent events may be partial

Historical state hiển thị trong component riêng, không truyền vào live `OnchainSnapshot`, action availability, signer permissions hay current wallet balances. Cached session values cũng chỉ là display hints cho đến fresh verification. RPC/Registry failure disable financial actions. Receipt failure giữ hash và explorer link; không tự gửi lại. Nếu Registry receipt thành công nhưng post-receipt readback lỗi, trả `confirmation_unknown` cùng hash. Escrow unknown confirmation chặn gửi tiếp ngay cả sau manual fresh read; không tự suy ra receipt outcome từ current state. Muốn xử lý unknown receipt phải kiểm explorer/receipt trước; chưa thêm recovery workflow tự động cho hash đó.

## REQUEST OPTIMIZATION

Không browser history replay, không hosted worker/indexer polling. Không visitor thì public frontend không phát request. List không đọc full Registry records/escrow của từng project. Multicall, in-flight dedupe, block-scoped Registry verification và one-session static snapshot cache giảm reads lặp.

Escrow logs lazy qua nút **Load recent Sepolia events**; mỗi range tối đa 2,000 blocks. Tìm event cũ là thao tác visitor, chỉ dùng số bounded pages mỗi click của subsystem có sẵn. Historical activity static phân trang giới hạn 20 items; newest events sau cutoff có thể thiếu. Không claim historical feed là live feed.

## TEST RESULTS

| Check | Kết quả |
|---|---|
| `bun run test` | **112/112 PASS**, 20 files |
| `bun run lint` | **PASS**; script là `tsc --noEmit` |
| `bun run test:indexer` | **6/6 PASS**, 21 assertions |
| `bun run build` | **PASS** |
| `bun run check:public-runtime` | **PASS** |
| Bun Anvil config/transport compatibility | **PASS**; construct client without RPC/tx |
| Snapshot generator | **VERIFIED_REAL_SEPOLIA_REPLAY**, 2 projects/11 events |
| Independent snapshot verifier | **VERIFIED_REAL_SEPOLIA_REPLAY**, khớp artifact |
| Read-only Chromium smoke | **4/4 PASS**, zero transaction/local API requests |

New regressions cover 429/timeout/network failover, chain mismatch, cooldown recovery, revert không retry, total deadline, in-flight dedupe, pool refuse writes, production override isolation, post-snapshot discovery, schema/integrity checks, Registry verification dedupe, lazy logs và receipt/readback hash retention/no resend. Tests không gửi tx thật lên Sepolia.

## BUILD

Vite build từ `frontend`, output `frontend/dist`. Build pin và static snapshot được ship cùng nhau. Verified checked-in deployment manifests được dùng cho production, dù `.env.local` có Vite proxy/Anvil override. Không cần API key, server worker, SQLite runtime hay laptop ở production.

## READ-ONLY BROWSER CHECK

Chromium chạy production dist trên **plain static SPA server**, không dùng Vite dev/preview, không indexer API, không wallet. `/api/*` bị chặn/assert; RPC write methods bị chặn/assert. Network evidence: [browser-read-only-2026-10-03.json](./evidence/public-foundation/browser-read-only-2026-10-03.json).

| Tình huống | Kết quả | List ready | RPC calls cho list |
|---|---|---:|---:|
| Live PublicNode | PASS | 1,306 ms | 5 |
| Primary HTTP 429 → Tenderly | PASS | 2,424 ms | 7 |
| Primary timeout → Tenderly | PASS | 10,151 ms | 7 |
| Cả hai unavailable | PASS; static historical state hiển thị, actions disabled | 677 ms | 4 failed probes |

Thời gian là measurement một lần, không SLA. Primary fault injection cho thấy đúng 2 attempts rồi secondary chain verification. Live detail đọc state, request logs chỉ khi click, một range bounded; manual refresh/return to list đọc lại Registry; idle 2 giây không có polling. Browser không có uncaught page error. Offline detail thấy B Completed và historical totalCreatorWithdrawn 1,000 mUSDC. Fault injection không thay blockchain.

Browser origin kiểm lần này là `http://127.0.0.1:4300`, chỉ dùng làm static test host. Đây không thay thế CORS smoke trên origin `pages.dev`/custom domain thật sau deployment. Gate browser RPC trước đó user đã accept CONDITIONAL PASS.

Re-run smoke: chuẩn bị Playwright/Chromium trong môi trường test và serve dist bằng static SPA host, rồi `SMOKE_ORIGIN=... bun run smoke:public-browser`. Có thể đặt `PLAYWRIGHT_MODULE` và `CHROMIUM_EXECUTABLE` cho browser đã cài. Libraries/browser ở `/tmp` là test tooling, không frontend runtime dependencies.

## REMOVED RUNTIME DEPENDENCIES

Production không còn gọi `/api/sepolia-rpc`, `/api/indexer/*` hoặc `/api/metadata`. Automated dist check không tìm thấy các API paths hay Anvil RPC provider. Vite development proxy definitions được giữ cho tooling/dev metadata, không bị public runtime sử dụng. Public UI không phụ thuộc laptop/indexer/VPS.

## WHAT STILL REQUIRES REAL TRANSACTION TEST

Create Project C thật → confirmed receipt → new Registry count/ID → return/manual refresh/direct-link readback trên public origin; selected wallet signing; unknown receipt recovery khi có hash thật; các lifecycle actions và current balance transitions. Chưa tạo tx nào, chưa mở lại signing gate hay dùng test PASS để cấp quyền gửi tx. Các Phase 2 transaction evidence có sẵn được giữ nguyên.

## WHAT REMAINS BEFORE CLOUDFLARE PAGES DEPLOY

User review code, snapshot/provenance và evidence này. Sau approval riêng: chốt Pages Free build settings (build từ `frontend`, output `dist`, checkout đầy đủ repo để import manifests), xác nhận SPA deep-link routing và static snapshot cùng integrity pin. Trước khi publish cần chọn Pages project/domain và xác nhận deployment scope. Sau publish cần repeat read-only live/fallback/offline smoke trên origin thật; chưa có kết quả đó ở lượt này. Không cần continuous indexer/VPS/paid service.

## PHASE 2 IMPACT

Phase 2 public read model đổi từ optional local indexer API sang live authoritative Registry + static verified history. Indexer vẫn là learning/developer replay/persistence subsystem và công cụ snapshot generation. Không đổi contracts, token, roles, funds, receipts hay historical acceptance evidence. Architecture implementation PASS không tự nâng Phase 2 public transaction E2E thành PASS.

Theo quyết định 2026-10-04, hosted continuous indexer là future production-hardening/scaling option, không phải acceptance requirement. Gate duy nhất còn lại để đóng Phase 2 là composite **REAL-WALLET / PUBLIC-ORIGIN PROJECT C ACCEPTANCE**; Project C không cần xuất hiện trong snapshot để được live Registry discovery.

## EXACT NEXT STEP

**User review implementation và evidence. STOP.** Không deploy Pages hoặc gửi transaction cho đến chỉ thị tiếp theo.
