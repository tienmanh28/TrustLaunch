# Cloudflare Pages deployment preparation — 2026-10-03

PAGES READINESS: **CONDITIONAL PASS**. Production assets sẵn sàng; các thay đổi foundation và nhiều deployment inputs còn modified/untracked trong working tree. Phải commit/push bản đã review lên GitHub trước khi deploy. Chưa kiểm tra deployment thật trên Cloudflare; chưa login/connect/deploy, chưa gửi transaction, chưa tạo Project C.

## Deployment configuration

| Setting | Giá trị chính xác |
|---|---|
| Hosting | Cloudflare Pages Free, Git integration |
| Repository | `tienmanhITcode280605/TrustLaunch` |
| Production branch | `main`, sau khi chứa bản foundation đã duyệt |
| Framework preset | `None` (Vite build được chỉ định bằng command) |
| Root directory | `frontend` |
| Build command | `bun install --frozen-lockfile && bun run build && bun run check:public-runtime` |
| Build output directory | `dist` (tương đối với root `frontend`) |
| Build system | v3 |
| Build-time Bun | `1.4.2` |
| Build-time Node | `24.19.0` |
| Public runtime | Static files + browser; không có Bun/Node server |

Environment variables, loại plaintext, áp dụng Production và Preview:

```text
BUN_VERSION=1.4.2
NODE_VERSION=24.19.0
SKIP_DEPENDENCY_INSTALL=1
```

Ba biến này chỉ điều khiển build. `SKIP_DEPENDENCY_INSTALL` tránh auto-install dùng package manager/default khác; command tự install bằng frozen Bun lockfile. Không cần application environment variables, `VITE_*`, API key, Cloudflare token, wallet key, deploy hook hay secret. Không thêm `.env.local` vào GitHub/Pages. Không đặt `NODE_ENV=production` trước install vì build cần các devDependencies.

Cloudflare hỗ trợ pin Bun/Node và skip dependency install: [build image](https://developers.cloudflare.com/pages/configuration/build-image/).

## Audit build và checkout

- `frontend/dist/index.html`, assets và `historical/sepolia-v1.json` được tạo thành công.
- Snapshot bytes giữ nguyên; Keccak pin `0x4960e43daebe0d4e938a97f216b4cbb548dcb3d6c16fa4e64af8232fdfffdccd` có trong bundle và khớp artifact.
- Snapshot đã independently verified theo evidence foundation: cutoff finalized block `11833340`, 2 projects / 11 events. Không regenerate hoặc replay snapshot trong preparation/deploy command. Đây là historical coverage, không phải latest state; Registry/escrow vẫn đọc live.
- `contracts/deployments/sepolia/manifest.json` và `registry-manifest.json` có trong working checkout. Config import cả hai từ ngoài `frontend`, do đó checkout phải có toàn repo. Các địa chỉ dùng bởi config có trong build; JSON manifest không cần được phục vụ riêng bằng URL.
- `snapshotPin.json`, Registry manifest, snapshot và nhiều source/scripts foundation hiện chưa Git track. `manifest.json` đã tracked. Local build PASS không đồng nghĩa GitHub HEAD đủ inputs.
- Đã export tracked + nonignored untracked frontend/deployment inputs vào `/tmp`, bỏ `.env.local` và ignored local metadata, build lại với dependencies đã cài được symlink. JS/CSS/index/snapshot giống build workspace. Đây là kiểm tra không phụ thuộc local env, chưa phải clean dependency install trên Cloudflare.
- Workspace build có copy một fixture ignored `public/local-metadata/browser-one-metadata-v1.json`; checkout GitHub không chứa fixture này. Không dùng workspace dist để upload; runbook dùng Git build. Artifact sạch có 39 files, file lớn nhất 384,007 bytes.
- PublicNode primary, Tenderly secondary; không có indexer API/Vite proxy/SQLite/WSL/localhost RPC dependency trong bundle. Indexer Bun/viem/SQLite và PoC vẫn giữ trong repo, không được chạy/deploy.
- Bundle còn literal `http://localhost` trong helper parse URL của React Router; browser dùng `window.location.origin`. Đây không phải network endpoint/dependency. Các default chain URLs của viem cũng là library data; live application reads dùng RPC pool đã duyệt.
- Không có `404.html`, `_worker.js` hoặc Pages Functions trong output. Không cần Wrangler config, Worker, binding, D1, KV, R2 hay paid feature.

## SPA routing

Router dùng BrowserRouter, đã khai báo `/sepolia`, `/sepolia/projects`, `/sepolia/projects/:projectId`. Pages mặc định trả root SPA cho deep link khi không có top-level `404.html`: [Serving Pages](https://developers.cloudflare.com/pages/configuration/serving-pages/).

Không cần thêm `_redirects`. Không thêm `404.html` về sau nếu chưa review lại fallback. Local smoke dùng plain static SPA server, không Vite/proxy, với RPC bị chặn và không inject wallet; evidence ghi kết quả mở trực tiếp ở context mới và reload. Test thật trên `pages.dev` vẫn là bước post-deploy.

## Security và validation

- `bun run lint`: PASS.
- `bun run test`: 20 test files, 112 tests PASS; wallet writes trong unit tests dùng mocks.
- `bun install --frozen-lockfile`: PASS, không sửa lockfile.
- Workspace production build và env-free build: PASS.
- `bun run check:public-runtime` trên cả hai builds: PASS.
- Quét toàn output: không phát hiện private key/seed assignment, PEM private key, credential patterns, keyed RPC URL, secret API/Cloudflare/deployment credential; không ship `.env` hoặc sourcemaps. Không có sensitive local env value để đối chiếu (0). Public contract hashes/addresses và RPC URLs được phép public. Pattern scan có giới hạn, không phải chứng minh toán học không có mọi secret có thể tồn tại.
- Evidence: `docs/evidence/public-foundation/pages-build-audit-2026-10-03.json` và `pages-routing-audit-2026-10-03.json`.

FILES CHANGED trong preparation: chỉ report này và hai evidence files trên. Không sửa source/config/Solidity/Phase 2 acceptance/snapshot/pin/indexer. Các modified/untracked có từ trước không được quy thành thay đổi preparation.

MONTHLY COST: **$0/month** cho cấu hình này trong Free limits; không mua domain. Free Pages có 500 builds/month, 20,000 files/site, 25 MiB/file: [limits](https://developers.cloudflare.com/pages/platform/limits/). Không có server cần laptop online.

CARD/PAYMENT REQUIRED: **Không** cho Free setup; [Cloudflare pricing](https://www.cloudflare.com/plans/) công bố free start không cần credit card. Nếu UI yêu cầu chọn paid plan/nhập thẻ để tiếp tục, dừng và kiểm tra lại đang chọn Pages Free.

## MANUAL DEPLOYMENT RUNBOOK

### Bước 0 — Đưa bản đã duyệt lên GitHub

Trong editor Source Control, review các thay đổi foundation đang modified/untracked. Commit/push chúng lên `main` bằng thao tác của bạn. Không commit `.env*` thực, private key, local metadata fixture, `dist`, `node_modules`, SQLite database hoặc contract broadcast secrets. Không dùng `git add .` khi chưa review toàn working tree vì có nhiều công việc trước preparation.

Commit phải có source foundation và imports mới, `frontend/package.json`, `frontend/bun.lock`, `frontend/scripts/check-public-runtime.ts`, `frontend/src/blockchain/snapshotPin.json`, `frontend/public/historical/sepolia-v1.json`, và cả hai Sepolia manifests. Giữ các indexer files hiện có. Có thể xem danh sách bằng `git status --short`.

Mở `https://github.com/tienmanhITcode280605/TrustLaunch`, chọn `main`, kiểm tra các paths trên có đúng nội dung đã review. Ghi lại commit SHA. Không deploy nếu thiếu pin/manifest/snapshot hoặc còn foundation source chỉ tồn tại local.

### Bước 1 — Đăng nhập

Mở `https://dash.cloudflare.com/`. Bạn tự đăng nhập hoặc tạo tài khoản Free và xác nhận email nếu được yêu cầu. Đây là thao tác của user; agent dừng trước bước này.

### Bước 2 — Tạo Pages application

Vào **Workers & Pages** → **Create application** → **Pages** → **Connect to Git**. Nếu dashboard hiển thị màn hình Worker mặc định, chuyển sang Pages; không chọn Worker deployment. Nhãn UI có thể đổi; [Git integration guide](https://developers.cloudflare.com/pages/get-started/git-integration/) mô tả flow chính thức.

### Bước 3 — Connect GitHub và chọn repository

Chọn **GitHub**, tự đăng nhập/authorize ứng dụng Cloudflare. Khi chọn quyền repository, chọn **Only select repositories** → `TrustLaunch` nếu UI cho phép. Quay về Cloudflare, chọn `tienmanhITcode280605/TrustLaunch` → **Begin setup**.

### Bước 4 — Nhập project/build settings

Project name: `trustlaunch` nếu còn trống; nếu bị trùng, dùng `trustlaunch-sepolia`. Tên này tạo subdomain miễn phí `<project-name>.pages.dev`.

Production branch = `main`. Framework preset = `None`. Mở phần root/advanced build settings và nhập Root directory = `frontend`. Build command = `bun install --frozen-lockfile && bun run build && bun run check:public-runtime`. Output directory = `dist`, không phải `frontend/dist` vì đã đặt root `frontend`.

### Bước 5 — Nhập environment variables

Thêm ba plaintext variables ở bảng trên. Áp dụng cùng giá trị cho Production và Preview khi UI có hai môi trường. Dùng build image v3 (mặc định project mới; kiểm tra build settings nếu UI có lựa chọn). Không thêm RPC override hoặc secrets.

### Bước 6 — Review trước khi Deploy

Kiểm tra repository/branch đúng và chứa commit SHA từ Bước 0; root/output không lặp `frontend`; cả ba variables chính xác. Không thêm domain, Functions, Worker, storage binding hoặc paid subscription.

### Bước 7 — Bạn tự Deploy

Bạn tự click **Save and Deploy** (hoặc **Deploy**). Agent không click thay bạn. Theo dõi build log: frozen install thành công → Vite build → public runtime check PASS. Nếu install/build lỗi, chưa coi deployment PASS; lưu lỗi và commit SHA, không regenerate snapshot để thử chữa build.

### Bước 8 — Lấy URL

Khi trạng thái **Success**, mở URL HTTPS `<project-name>.pages.dev`. Ghi URL và deployed commit SHA. Không cần mua domain. Các push tiếp theo vào branch được kết nối có thể tự trigger build/deploy theo Git integration; review trước khi push.

## POST-DEPLOY TEST PLAN

1. Mở `/sepolia`, `/sepolia/projects`, rồi detail Project B từ link trong list. Với mỗi URL, F5 và paste vào browser/incognito mới. Phải render đúng trang, không HTTP 404/blank screen. Không cần connect wallet.
2. Mở `/historical/sepolia-v1.json`: phải là JSON HTTP 200, không HTML. Kiểm tra cutoff `11833340`; verify fetched bytes bằng `snapshotDigest` với pin đã review nếu thực hiện kiểm tra bằng script.
3. Trên list/detail, kiểm tra **Live from Sepolia**, chain `11155111`, Registry đúng manifest. Refresh phải đọc live. DevTools Network chỉ thấy public RPC, static assets/metadata public; không `/api/indexer`, `/api/sepolia-rpc`, localhost hoặc SQLite service.
4. Trong DevTools Request blocking, chặn PublicNode rồi reload: Tenderly phải phục vụ live reads. Chặn cả hai rồi reload: list/detail phải hiển thị historical snapshot và **Live Sepolia unavailable**; financial actions không khả dụng. `/sepolia` Phase 1 không có Registry historical coverage, không kỳ vọng snapshot fallback ở trang này. Bỏ block sau test.
5. Kiểm tra Console không uncaught errors; JSON/JS/CSS đúng content type. Không thử Faucet/Approve/Contribute/Create/Finalize/Withdraw và không ký transaction.
6. Tắt local dev/indexer/WSL hoặc laptop, mở URL trên điện thoại/browser khác: trang vẫn tải và đọc Sepolia. Đây là kiểm tra public runtime độc lập laptop.

STOP POINT FOR USER: user tự commit/push, login Cloudflare, connect GitHub, chọn repository và click Deploy. Preparation đã dừng trước các bước dashboard này.

EXACT NEXT STEP: review/commit/push foundation cùng deployment inputs lên `main`, xác nhận trên GitHub có pin + snapshot + hai manifests; sau đó bạn mở Cloudflare dashboard và làm Bước 1.
