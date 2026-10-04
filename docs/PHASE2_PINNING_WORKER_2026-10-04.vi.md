# Bước 2 — Cloudflare Worker pinning adapter

> **Current closure checkpoint — 2026-10-05:** PHASE 2 = PASS; PROJECT C ACCEPTANCE = PASS; PHASE 3 = NOT STARTED. Xem [final summary](./PHASE2_FINAL_SUMMARY_2026-10-05.vi.md) và [Project C acceptance](./PHASE2_PROJECT_C_POST_TRANSACTION_ACCEPTANCE_2026-10-05.vi.md). Các trạng thái pending/not sent/chưa deploy bên dưới là checkpoint lịch sử theo ngày/section; giữ nguyên chronology, không phải current gate.

**PASS local; chưa deploy.** Đọc checkpoint continuation/Pinata hiện tại, giữ nguyên `handler.ts` và các phần đã PASS. Bước 1 Pinata đã xong theo xác nhận user, gateway `lime-active-goose-564.mypinata.cloud`; không kiểm tra/pin lại Bước 1.

## Adapter

- `frontend/src/pinning/worker.ts`: ES module `fetch(request, env)` gọi lại `createPinningHandler`; endpoint `POST /v1/pins` và preflight OPTIONS giữ nguyên contract.
- Giữ một handler trong isolate khi binding values không đổi, kể cả env object mới; giữ bounded dedup cache/rate window. Khi bindings thay đổi tạo handler mới; invalid config trả generic 500/no-store, không dùng lại secret cũ cho request đó.
- `frontend/cloudflare/pinning/wrangler.toml`: compatibility date `2026-07-30`, không `nodejs_compat`, không routes/secret/production vars; workers.dev và preview URLs tắt. Date pin theo stable Miniflare/workerd dùng trong kiểm tra.
- Bindings cần có sau này: `PINATA_JWT`, `UPLOAD_ACCESS_TOKEN` qua Worker secrets; `UPLOAD_ALLOWED_ORIGIN` là exact site origin. Không hardcode credentials và không đưa vào frontend build. Gateway là readback config cho bước tích hợp sau; adapter vẫn trả `ipfs://CID`.
- Cache/rate limit chỉ cùng isolate, không shared/durable/exactly-once; edge/shared rate limiting và live acceptance vẫn là việc sau deploy.

Mẫu module/bindings và local runtime theo [Cloudflare Fetch handler](https://developers.cloudflare.com/workers/runtime-apis/handlers/fetch/) và [local development](https://developers.cloudflare.com/workers/local-development/).

## Validation

- Frontend Vitest **134/134, 26 files**, gồm 3 adapter tests mới: exact bytes/concurrent dedup + rate retention, route/CORS/auth/body bounds, invalid config/recovery sau secret rotation.
- Frontend typecheck, pinning/audit scripts typecheck, phase2 scripts typecheck: PASS.
- Production Vite build, public-runtime guard, diff whitespace: PASS. Indexer regression 6/6 PASS; không chạy lại financial flow/contracts/Pinata live đã PASS.
- Wrangler **4.147.0** dry-run bundle: PASS, 59.24 KiB / gzip 13.19 KiB, không Node compatibility.
- Stable Miniflare **4.20260730.0** / workerd **1.20260730.1**: PASS thực thi bundle. Mock upstream Worker kiểm tra URL/auth/public network/multipart exact bytes, chỉ chấp nhận một upload; kết quả CID/size/Keccak hash đúng, CORS/auth/404/405/oversize/schema/concurrency/dedup/rate window PASS. Chặn outbound network của mock; không gọi Pinata thật.

## Chạy lại kiểm tra Worker

Tooling tạm trong `/tmp`, không thêm dependency vào frontend. Chạy trong `frontend` (workerd cần được phép bind loopback):

```bash
npm install --prefix /tmp/trustlaunch-worker-tools --cache /tmp/trustlaunch-npm-cache --no-audit --no-fund wrangler@4.147.0 miniflare@4.20260730.0
WRANGLER_SEND_METRICS=false XDG_CONFIG_HOME=/tmp/trustlaunch-worker-config /tmp/trustlaunch-worker-tools/node_modules/.bin/wrangler deploy --dry-run --config cloudflare/pinning/wrangler.toml --outdir /tmp/trustlaunch-pinning-bundle
node scripts/check-pinning-worker.cjs /tmp/trustlaunch-worker-tools /tmp/trustlaunch-pinning-bundle/worker.js
```

`deploy --dry-run` chỉ bundle local, không publish. Dừng ở Bước 2; chưa provision secret, deploy, đổi frontend endpoint/gateway hoặc làm live acceptance.
