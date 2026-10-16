# Reviewer backend — tooling local/staging

Scope ENG00416/10/2026: package reviewer indexer/API để chạy tái lập trong local/staging. **Chưa phải production service release hoặc hosting instructions.** Frontend public vẫn RPC/live authority +history static/pinned; không đổi UI hoặc route tới backend. Không cần private key, signer hoặc quyền production.

## Artifact và runtime

Dùng complete source package cùng `frontend/package.json`, `frontend/bun.lock`, `frontend/src`, `frontend/scripts`, public deployment/pin metadata và `contracts/deployments/sepolia` như source manifest quy định. Không phân phối chỉ `frontend/dist`: đây là78static frontend assets, không phải Bun service. Không tự bỏ files khỏi source package đã review hoặc thay bằng clean HEAD thiếu baseline. Node đơn thuần không thay được `bun:sqlite`.

Baseline kiểm chứng: Bun1.4.2, Node24.19.0 cho frontend/tooling, native SQLite của Bun; backend executes TypeScript trực tiếp, runtime dependency chính viem và Bun builtins. Không cần build frontend để start backend. Development validation/build dùng full frozen dependencies, không dựa developer absolute cache paths. Lock giữ nguyên. Đổi runtime/lock/package scope cần qualify/review lại.

```sh
cd frontend
bun install --frozen-lockfile
```

Offline/cached installation có thể dùng `bun install --frozen-lockfile --offline` khi cache đủ. Không là proof tải packages từ registry mới hoặc supply-chain advisory audit. Nếu filesystem temporary mặc định không writable, đặt BUN_TMPDIR tới thư mục tạm riêng có quyền ghi. Không dùng root quyền cao để sửa permissions của database production.

## Configuration contract

Reviewer mode tái dùng **tracked `frontend/src/blockchain/phase3Deployment.json`**, cùng reviewerHistoryPin.identity và existing Phase1 token manifest. Hai startup scripts không còn phụ thuộc r4-indexer.local.json cho reviewer profile. Không copy untracked local file hoặc sửa public metadata để trỏ stack tùy ý; deployment khác cần artifact/namespace mới được review.

| Biến | Profile requirement/default |
|---|---|
| INDEX_REVIEWER_HISTORY | Package commands index:reviewer/watch:reviewer/serve:reviewer đặt1 |
| INDEX_CHAIN_ID | Bắt buộc11155111 cho active reviewer stack |
| INDEX_REGISTRY_ADDRESS | Bắt buộc đúng Registry trong tracked active deployment |
| INDEX_DEPLOYMENT_BLOCK | Bắt buộc cho indexer, đúng Registry deployment block11852376; không phải Coordinator start11852524 |
| INDEX_RPC_URL | Indexer bắt buộc HTTP(S), đúng chain/code/token/bindings; hỗ trợ finalized và read-only log calls. Không có default public endpoint/failover |
| INDEX_DB_PATH | Profile phải cấu hình rõ; indexer legacy default ./trustlaunch-index.sqlite vẫn tồn tại, không nên dựa vào default đó trong vận hành. API bắt buộc file đã có |
| INDEX_API_PORT | Optional8787, chỉ ASCII decimal digits với giá trị1..65535; không hex/exponent/space/fraction; API/health bind/request127.0.0.1 |
| INDEX_POLL_INTERVAL_MS | Watch default10000, hợp lệ1000..60000 |
| METADATA_DIR | Để unset cho reviewer Sepolia; local upload chỉ chain31337 theo existing contract |
| INDEX_LOCAL_R4 | Để unset với profile này. Legacy registry-only opt-in vẫn cần explicit local r4 manifest provisioning riêng, không thuộc ENG004 reviewer profile |

Không gắn RPC credential vào VITE variables/public config. Example `.env.reviewer.example` chỉ public addresses và loopback placeholder; nó không tự chọn endpoint production. Copy thành ignored `.env.reviewer` hoặc dùng file môi trường riêng ngoài source, giữ secret permissions theo OS. Không commit/đóng gói private env, runtimeDB, WAL/SHM hoặc credentials. Default `frontend/var/` được ignore; custom DB path nên đặt ngoài source/package hoặc tự quản exclusion tương đương.

Shell environment đã export có ưu tiên cao hơn giá trị trong explicit `--env-file`; flag này không tự override shell. Chạy trong shell/process environment riêng, kiểm tra và loại bỏ các INDEX_* xung đột trước khi tải file. Giữ METADATA_DIR và INDEX_LOCAL_R4 unset cho reviewer profile; không đưa secrets qua VITE_*. Package aliases ép INDEX_REVIEWER_HISTORY=1, không tự sanitize mọi biến khác. Không in RPC URL hoặc env-file để kiểm config. DB relative resolve từ working directory `frontend`; metadata package resolve từ vị trí script, không từ developer absolute path.

```sh
umask 077
cp .env.reviewer.example .env.reviewer
mkdir -p var
chmod 600 .env.reviewer
chmod 700 var
# Sửa private .env.reviewer: endpoint được phép, local DB path, port.
bun --env-file=.env.reviewer run index:reviewer
bun --env-file=.env.reviewer run serve:reviewer
```

Loopback placeholder8545 không phải public Sepolia. Một Anvil mặc định chain31337 sẽ bị rejected với profile11155111; packaging tests dùng local RPC fixture trả đúng namespace và chỉ read methods. Không dùng fake fixture để tuyên bố live deployment verified.

## Initialization, startup và readiness

Indexer chạy trước, tạo SQLite schema/reviewer namespace và atomically ghi từng page/cursor. API fail-fast nếu DB chưa có, config sai hoặc namespace không khớp. Một database đã index registry-only không được silently nâng thành reviewer; existing replay-into-new-DB guard giữ nguyên. Không tự reset/migrate/rewrite cursor.

```sh
bun --env-file=.env.reviewer run watch:reviewer
# Terminal riêng, sau initialization:
bun --env-file=.env.reviewer run serve:reviewer
bun --env-file=.env.reviewer run health:reviewer
bun --env-file=.env.reviewer run health:reviewer --live
```

Health CLI chỉ đọc local API endpoint hiện hữu, timeout2s, JSON stdout và exit0/1. `--live` xác nhận projects endpoint/chain/Registry/schema phục vụ; DB có thể chưa có cursor. Default readiness đọc reviewer-history limit1, đòi pinned identity và cursor/hash hợp lệ; empty/unindexed DB không ready, corrupted cursor/internal failure không ready. Không thêm health HTTP route hoặc đổi response schema. Đây là persisted-data readiness, **không kiểm RPC reachability, lag, current finality/completeness hoặc production SLA**. RPC outage có thể để API phục vụ committed snapshot cũ; phải theo dõi indexer riêng.

## Storage, lifecycle, failures

Một indexer writer mỗi database. Chọn journal DELETE hoặc WAL theo workload local/staging; package không tự bật WAL/busy_timeout mới. DELETE read snapshot có thể chặn writer, WAL có thể giữ checkpoint; page limit20 không giới hạn COUNT/sort/OFFSET work. DB/parent directory phải writable; port phải trống. API giữ loopback, không tự thêm proxy/public auth/TLS/hosting topology.

SIGTERM API dừng nhận request và đóng DB sau active requests theo existing boundary. Watch indexer ngừng sau công việc hiện tại, đánh thức idle poll wait và đóng DB; không abort giữa atomic page commit. RPC transport timeout15s/retryCount0 hiện có, watch retry iteration theo interval. Đây không là hard production shutdown deadline; in-flight multi-request sync có thể kéo dài hơn một timeout. Stop trong startup chưa vào watch vẫn theo process startup lifecycle; kiểm exit/status, không gọi đó fully ready.

Startup/config/namespace failure exit1; safe markers không log raw RPC error/credential/stack. Transient watch failure giữ retry semantics và generic marker; không advance failed page. Controlled API client400/internal500/native busy/locked503, strict lossless cursor và snapshot contract giữ nguyên. Serializer/socket đã hỏng có thể controlled abort; không hứa JSON trên connection không dùng được.

Nếu health fail: kiểm config identity/port/private RPC ở nơi bảo mật và native DB state; không paste credential vào report. Không resend on-chain operation: backend này chỉ read/index, không có signer. Cursor corruption không có auto reset; giữ DB để điều tra, backup consistent, owner workflow cho replay vào DB riêng nếu cần. Không xóa WAL/SHM hoặc copy liveDB thiếu journal để phục hồi. Config/port/RPC sửa xong có thể restart; watch transient RPC recovery có regression cùng process.

Permissions do operator quản lý: giữ private env0600, storage directory0700 và umask077 trước khi tạo DB/sidecars/backup. Package không tự chmod, đổi owner hoặc phối hợp nhiều writer. Không đặt credential vào tên file/path vì success log có DB path.

Cold backup/restore local/staging: (1) dừng indexer và API, chờ processes thoát và mọi SQLite connections đóng; (2) với WAL, mở maintenance connection riêng và checkpoint TRUNCATE thành công rồi đóng, không copy khi checkpoint busy; (3) copy closed DB sang backup directory private, ghi namespace/cursor/hash, giữ nguyên DB nguồn và mọi journals còn cần thiết; (4) restore bằng copy sang DB path mới, giữ permissions, chạy quick_check và xác minh namespace/cursor trước khi start API/health, rồi mới restart một writer nếu được phép. Không overwrite DB đang chạy hoặc xóa WAL/SHM để ép recovery. Đây là cold procedure cho operator, không hot-backup automation hoặc production backup SLA.

## Validation và release boundary

```sh
bun run test:reviewer-backend
bun run test:indexer
bun run test:indexer-api
bun run lint
bun run check:reviewer-history-scripts
NODE_ENV=production bun run build
bun run check:public-runtime
bun run check:public-assets
```

Packaging acceptance dùng clean child env, local mocked read-only RPC và temporary SQLite DELETE/WAL; không cần credentials/public RPC, không request wallet, ký/gửi transaction hoặc deploy. Negative manifest tests chỉ sửa disposable relocated package copy. New outputs có thể ghi qua ENG004_EVIDENCE_OUTPUT/ENG004_FIXTURE_ROOT; đó là test-only variables, không runtime service config.

Build artifact phải dùng NODE_ENV=production trong môi trường được kiểm soát; không tái dùng NODE_ENV=test/development từ shell chạy tests. Bare build exit0 không thay thế scanners. Giữ cả public-runtime/public-assets gates và đối chiếu78asset hashes với baseline được review. CI phải gắn exact source manifest/lock/runtime và revision được tích hợp; PASS successor riêng không chứng nhận revision mới. Không dùng source archive của tooling làm public service deployment artifact.

Để production sau này: owner phải chọn service inclusion/topology/destination, storage/backup/retry/checkpoint/read budget/lag/shutdown policy, endpoint/source trust qualification và live config/namespace acceptance, independent review +exact-revision CI và G1–G7 tương ứng. Scope hiện tại chưa cấp những quyết định hoặc quyền đó. Legacy contract/source/finality/recovery limitations và Fix01/Fix02D conditions giữ nguyên.
