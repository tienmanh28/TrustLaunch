# Phase 2 final performance và acceptance — 2026-10-04

> **Current closure checkpoint — 2026-10-05:** PHASE 2 = PASS; PROJECT C ACCEPTANCE = PASS; PHASE 3 = NOT STARTED. Xem [final summary](./PHASE2_FINAL_SUMMARY_2026-10-05.vi.md) và [Project C acceptance](./PHASE2_PROJECT_C_POST_TRANSACTION_ACCEPTANCE_2026-10-05.vi.md). Các trạng thái pending/not sent/chưa deploy bên dưới là checkpoint lịch sử theo ngày/section; giữ nguyên chronology, không phải current gate.

> **Reconciled later on 2026-10-04:** Phần “Gate còn thiếu bằng chứng/quyết định” bên dưới là trạng thái trước quyết định architecture. [Reconciliation được duyệt](./PHASE2_ACCEPTANCE_ARCHITECTURE_RECONCILIATION_2026-10-04.vi.md) xác nhận hosted continuous indexer không phải Phase 2 acceptance gate và không được claim là deployed. Sau reconciliation, gate duy nhất còn lại là composite **REAL-WALLET / PUBLIC-ORIGIN PROJECT C ACCEPTANCE**; public-origin/deployment, real-wallet create, receipt/event, live discovery/detail/direct-link/F5, metadata CID/hash, account/chain và receipt handling là các phần của cùng gate đó.

**Optimization PASS; Phase 2 chưa đóng.** Đã đọc checkpoint 29/09, public foundation và Withdraw 03/10; không làm lại implementation, không sửa contracts/signing gates, không gửi transaction/deploy. Ngày theo Asia/Saigon; evidence timestamps UTC.

## Thay đổi

Hai audit scripts import gateway sau instrumentation: RPC pool mới giữ fetch tại import nên script cũ bỏ sót requests, trả `calls: []`. Phép đo lỗi được thay bằng evidence đúng, không sửa evidence lịch sử. Browser smoke thêm detail/history/direct-link F5 measurements, output ngày động hoặc `SMOKE_EVIDENCE_PATH`. Sửa test race: đợi heading list mount trước khi đọc button readiness; URL đã đổi nhưng button detail cũ vẫn có thể tồn tại. Không phát hiện lỗi application ở nhánh return-to-list.

## Final performance

Read-only PublicNode audit, B/Creator:

| Pha | HTTP RPC | Duration |
|---|---:|---:|
| Registry critical | 6 | 528 ms |
| Escrow initial critical có account | 7 | 918 ms |
| History trang đầu | 1 | 98 ms |
| Escrow manual refresh | 6 | 410 ms |
| Metadata riêng | 2 RPC + 1 IPFS fetch | 6.091 ms |

Critical hai script độc lập **13 RPC**, baseline lịch sử **37 RPC** (~65% ít hơn). Tổng duration hai pha 1.446 ms không phải browser wall time; latency giữa hai ngày không chứng minh tăng tốc chắc chắn. Metadata/IPFS vẫn chậm và ngoài critical path. [Registry evidence](./evidence/phase2-sepolia-b/project-read-performance-final-2026-10-04.json), [escrow evidence](./evidence/phase2-sepolia-b/escrow-read-performance-final-2026-10-04.json).

Production dist, plain static SPA server, Chromium không wallet:

| Mode | List ready / requests | Detail ready / requests |
|---|---:|---:|
| Live | 1.506 ms / 5 | 634 ms / 10 |
| Primary 429 → secondary | 2.467 ms / 7 | 1.335 ms / 9 |
| Primary timeout → secondary | 10.511 ms / 7 | 1.298 ms / 10 |
| Offline historical | 765 ms / 4 failed probes | 131 ms / 0 |

Live direct-link F5 **934 ms/10 requests**, đúng B escrow, fresh Registry/escrow, không eager logs. History click **132 ms/1 request**, range dưới 2.000 blocks. Browser counts là RPC khởi phát trong window, có thể gồm metadata RPC; khác account-bearing audit riêng. Offline là historical display, không phải live readiness. Return-to-list fresh reads, no polling/local API/page error, 0 transaction requests; bốn mode PASS. [Browser evidence](./evidence/public-foundation/browser-read-only-2026-10-04.json). Localhost chưa chứng minh public-origin CORS/deployment.

## Validation

PASS: frontend **112/112 (20 files)**, indexer **6/6**, Foundry **38/38** gồm fuzz/invariants; frontend/Phase 2/deployment scripts typechecks; production build; public-runtime assets; browser syntax và diff whitespace. Foundry warning signature cache ngoài workspace không ghi được, tests exit 0. Chromium/dependencies tải riêng trong `/tmp`.

## Sáu acceptance criteria

| ROADMAP criterion | Evidence hiện tại |
|---|---|
| Hai project độc lập/discovery từ events | A/B receipts/Registry events, replay/static snapshot và live discovery PASS; không tạo lại. |
| Duplicate/invalid bị từ chối | Registry tests/frontend validation PASS. |
| Accounting isolation | Independent escrow tests và B receipts đến Withdraw 03/10 kiểm tra A không đổi PASS. |
| Xóa DB/replay cùng projection | Historical Sepolia replay evidence + indexer replay/idempotency tests PASS. |
| Direct-link/Reload đúng project | A/B browser evidence trước; production B F5 hôm nay PASS. Public origin chưa kiểm tra. |
| Demo/on-chain tách biệt | Routes/context/config và production runtime PASS; dashboard hiện có là Demo. |

Sáu tiêu chí có bằng chứng chức năng; chưa tự đóng Phase 2 vì public deployment và acceptance scope còn mở.

## Logic còn thiếu, ngoài sáu dòng acceptance

1. **Portfolio/dashboard Sepolia theo selected wallet:** `/dashboard` và founder dashboard dùng Demo `ProjectContext`/localStorage, chưa aggregate escrow thật theo creator/contributor và đọc balances authoritative.
2. **Pagination historical indexed activity:** `indexedActivity()` chỉ `.slice(0, 20)`, UI không có cursor/trang sau. Registry discovery và RPC escrow history đã có pagination; không làm lại.
3. **Public upload/pinning integration:** form download metadata, nhập URI và verify bytes/hash; local upload chỉ Anvil. A/B public pin/readback đã thực hiện thủ công. Thiếu tự động hóa theo off-chain feature, không thiếu integrity validation.

Không thiếu B settlement logic: create→fund→submit→review→finalize→withdraw có receipt/state/accounting evidence đến 03/10. Retries/fallback, cache fail-closed, signer/provider guards, replay/snapshot integrity đã có.

## Gate còn thiếu bằng chứng/quyết định

**Historical status before reconciliation:** danh sách dưới đây ghi trạng thái tại thời điểm audit. Nó được thay thế về acceptance scope bởi note đầu tài liệu; không triển khai hosted indexer theo bullet cũ.

- Pages public deployment + deep-link/CORS/live/fallback/offline smoke trên origin thật.
- Project C post-snapshot real create→receipt→list/detail readback nếu giữ gate foundation; real wallet/unknown-receipt recovery verification. Cần browser/chữ ký riêng, không lặp B.
- ROADMAP/audit cũ còn hosted continuous indexer gate, foundation 03/10 dùng live Registry + static verified history. Cần chốt/cập nhật acceptance architecture trước Phase 2 PASS; không tự dựng hosted service hoặc bỏ gate. Phase 3 chưa bắt đầu.

## Continuation cùng ngày

Ba feature gaps ở trên đã có implementation và local regression trong [checkpoint tiếp tục](./PHASE2_CONTINUATION_2026-10-04.vi.md): portfolio live read-only/browser provider giả PASS, historical pagination PASS, Pinata backend/UI local PASS. Public pinning thật vẫn mở theo user vì chưa có backend/key. Không thay đổi kết quả performance/evidence lịch sử hoặc đóng Phase 2.
