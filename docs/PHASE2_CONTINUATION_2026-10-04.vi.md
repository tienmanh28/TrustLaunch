# Phase 2 continuation — 2026-10-04

> **Current closure checkpoint — 2026-10-05:** PHASE 2 = PASS; PROJECT C ACCEPTANCE = PASS; PHASE 3 = NOT STARTED. Xem [final summary](./PHASE2_FINAL_SUMMARY_2026-10-05.vi.md) và [Project C acceptance](./PHASE2_PROJECT_C_POST_TRANSACTION_ACCEPTANCE_2026-10-05.vi.md). Các trạng thái pending/not sent/chưa deploy bên dưới là checkpoint lịch sử theo ngày/section; giữ nguyên chronology, không phải current gate.

> **Reconciled later on 2026-10-04:** Dòng “continuous-indexer/static-foundation vẫn theo audit trước” bên dưới là trạng thái lịch sử trước quyết định. [Acceptance architecture reconciliation](./PHASE2_ACCEPTANCE_ARCHITECTURE_RECONCILIATION_2026-10-04.vi.md) đã duyệt live Registry/escrow RPC + static independently replay-verified snapshot + local rebuildable Bun/SQLite indexer. Hosted continuous indexer không phải Phase 2 gate và không được claim là deployed. Gate duy nhất còn lại là composite **REAL-WALLET / PUBLIC-ORIGIN PROJECT C ACCEPTANCE**.

## 1. Sepolia portfolio/dashboard

Implementation + local regression PASS: `/sepolia/dashboard`, provider-selected authorized account (eth_accounts; không request quyền/chuyển mạng/ký), creator/contributor aggregation từ toàn bộ live Registry, reads cùng block, concurrency 3. ETH/mUSDC authoritative một lần; creator withdrawable và refund dùng remaining pool/principal (kể cả rounding claimant cuối). Missing escrow/account mismatch chặn tổng; account/chain/disconnect invalidates stale responses. Demo giữ riêng; không sửa B/contracts/signing.

Checkpoint phần 1: frontend 116/116, typecheck PASS. Live Creator read-only PASS tại block 11837495: 2 created projects, token 1.900 mUSDC, withdrawable/refund 0; 17 RPC/1.683 ms. [Evidence](./evidence/phase2-portfolio/creator-read-only-2026-10-04.json). Browser production localhost/provider giả PASS: live portfolio, no polling, direct-link F5, wrong-chain clear; không đại diện real-wallet/public-origin acceptance. [Browser](./evidence/phase2-portfolio/browser-read-only-2026-10-04.json). Scan toàn Registry O(projects); chưa benchmark Registry lớn.

## 2. Historical indexed pagination

Implementation + local regression PASS: snapshot pagination 20 events/trang, deterministic block/log ordering, project isolation, previous/next + terminal controls, retry và bỏ stale response khi đổi project. Không sửa RPC history/discovery pagination. Tests frontend 119/119, typecheck PASS.

## 3. Public pinning

Implementation + local regression PASS: Pinata public file backend, exact bytes, schema/hash/size, origin/access control, rate cap, single-process dedup, timeout/no automatic upload retry; UI upload + public gateway readback/hash, giữ CID để retry readback. JWT chỉ server. [Contract/cấu hình/gates](./PHASE2_PINATA_INTEGRATION_2026-10-04.vi.md).

Checkpoint phần 3: frontend 128/128 + typecheck/build/public-runtime PASS. Final regression sau bổ sung lifecycle/config tests: **131/131 (25 files)**, indexer **6/6**, frontend và pinning/audit scripts typechecks, production builds với/không endpoint, public-runtime assets/secret-binding guard, diff whitespace PASS. Browser list/detail live/429/timeout/offline PASS trên build mặc định, 0 transaction requests; [evidence](./evidence/public-foundation/browser-continuation-read-only-2026-10-04.json). Foundry/contracts không thay đổi; giữ kết quả PASS audit trước, không chạy lại financial flow B.

User xác nhận chưa có backend/key, **giữ live pinning gate mở**. Chưa pin/deploy thật; không thao tác ví thật, không gửi transaction. Phase 2 chưa đóng: public-origin/real-wallet/C và quyết định continuous-indexer/static-foundation vẫn theo audit trước. Ngày Asia/Saigon; evidence timestamps UTC.

## 4. Tiếp tục Bước 2 — Worker adapter

User cập nhật Bước 1 Pinata đã xong, gateway `lime-active-goose-564.mypinata.cloud`; không làm lại. Bước 2 local PASS: Worker adapter tái sử dụng nguyên `handler.ts`, POST `/v1/pins`, bindings server-only, giữ cache/rate window theo isolate. Frontend 134/134, typechecks/build PASS; Wrangler dry-run và workerd compatibility không `nodejs_compat` PASS. **Chưa deploy; dừng Bước 2.** [Checkpoint và lệnh kiểm tra](./PHASE2_PINNING_WORKER_2026-10-04.vi.md).
