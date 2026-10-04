# Project C — public-origin preflight 2026-10-05

> **Current closure checkpoint — 2026-10-05:** PHASE 2 = PASS; PROJECT C ACCEPTANCE = PASS; PHASE 3 = NOT STARTED. Xem [final summary](./PHASE2_FINAL_SUMMARY_2026-10-05.vi.md) và [Project C acceptance](./PHASE2_PROJECT_C_POST_TRANSACTION_ACCEPTANCE_2026-10-05.vi.md). Các trạng thái pending/not sent/chưa deploy bên dưới là checkpoint lịch sử theo ngày/section; giữ nguyên chronology, không phải current gate.

**PHASE 2 = IN PROGRESS. Signing gate chưa mở.**

Đã đọc continuation, final performance report và acceptance architecture reconciliation 2026-10-04. Gate duy nhất còn lại là real-wallet/public-origin Project C. Không review lại toàn bộ, không chạy lại A/B financial flows hay các checks đã PASS, không sửa implementation, không gửi transaction. Hosted indexer không là acceptance requirement. Snapshot verify ETIMEOUT lịch sử không bị coi là snapshot failure.

## Evidence mới: HTTP/read-only

- Web tool không truy cập được URL; curl trong sandbox không resolve được DNS. Đây là giới hạn môi trường, không phải bằng chứng lỗi TrustLaunch.
- Curl ngoài sandbox được cho phép: `https://trustlaunch.pages.dev` trả HTTPS HTTP/2 200, HTML, Cloudflare.
- GET `/sepolia/projects` trả 200.
- GET `/sepolia/projects/0x00` trả 200 và cùng HTML shell với list. Đây chỉ là kiểm tra SPA fallback với ID không hợp lệ, không là project detail acceptance.
- Public list HTML references `/assets/index-W3Us5GjB.js`, `/assets/jsx-runtime-D3jfb0Ew.js`, `/assets/index-ACj8l26a.css`. HTML không byte-identical với local dist (local main script `index-94MHoXPh.js`). Chưa xác minh deployed assets/runtime tương đương workspace; khác fingerprint chưa chứng minh regression.
- POST PublicNode `eth_chainId` với `Origin: https://trustlaunch.pages.dev`, JSON Content-Type: HTTP/2 200, result `0xaa36a7` (= 11155111), `Access-Control-Allow-Origin: *`. Frontend dùng credentials omit. Chưa kiểm tra OPTIONS preflight hoặc browser CORS enforcement; chưa kiểm tra secondary RPC.
- HTTP Date evidence: origin 2026-10-04 22:29:32 UTC; RPC 2026-10-04 22:34:10 UTC (2026-10-05 Asia/Saigon).

Không có browser automation/Chromium hoặc phiên real-wallet callable trong lượt này. Không claim list render, live discovery/detail, F5, wallet account/chain, metadata hoặc signing đã PASS.

## Bước browser nhỏ nhất còn lại

1. Mở public `/sepolia/projects`; Refresh live Registry; xác nhận nguồn `Live from Sepolia` và block.
2. Mở một project sẵn có chỉ để kiểm tra public routing/read: ID B `0xb99ca97d29de9f6bcff8096d4022536d88f58c47b9e503f5c1bd862e28977435`, escrow `0x4358D56F29aEDb5Ddb630669D830594E16d54F51`. Paste direct URL vào tab mới rồi F5; xác nhận live Registry verified, fresh escrow state và đúng ID/escrow. Không thao tác financial flow B.
3. Mở public `/sepolia/create`; kết nối MetaMask nếu cần, chọn Sepolia và bấm Đọc lại ví. Lưu selected account đầy đủ, detected chainId 11155111 và lỗi nếu có. Chưa bấm Kiểm tra và tạo dự án.

Chỉ yêu cầu user báo kết quả ba bước, block/ID/escrow, account/chain và lỗi nguyên văn nếu có; không cần full logs hoặc secrets.

## Signing gate tiếp theo

Sau khi prerequisites có evidence, chuẩn bị Project C: slug/title/description, reviewer, goal, funding deadline, review/retry periods, milestones allocation/deadline/criteria, metadata URI/CID/exact-byte hash. Không dùng A/B metadata hoặc deadlines cũ cho C.

Workspace production config: Sepolia 11155111, Registry `0xD41e0f22C003F6df0F6ff6A69b279A6d29dc2c3e`, token `0xB6e887c91aEE5bF543545ccdF2Df717844ECd609`; phải đối chiếu lại màn xác nhận của deployment thật.

Flow source hiện có `window.confirm` hiển thị account/chain/Registry/token/expected ID/terms/metadata/hash/value trước `gateway.createProject`. Dừng tại màn xác nhận này, chưa nhấn OK, để kiểm tra toàn bộ dữ liệu. Giao dịch dự kiến là Registry `createProject`, tạo record C và escrow riêng, value 0 ETH, có gas Sepolia; chỉ user tự ký sau khi gate được đối chiếu.

Sau chữ ký cần tx hash, receipt success, Registry ProjectCreated event, ID/escrow, metadata consistency, live list/detail, direct-link/F5, selected account/chain và receipt handling. Ambiguous receipt chỉ kiểm tra nếu thực sự xảy ra. Chưa có bất kỳ evidence transaction C nào trong lượt này.

## Continuation: browser evidence và wallet blocker

User báo public list PASS: Refresh live Registry, Live from Sepolia, 2 projects, block 11844972. B direct-link/F5 PASS: Registry verified, đúng ID/escrow nêu trên, Completed, 1.000/1.000 mUSDC, block 11844975. Đây là user-reported real-browser evidence, không phải agent browser measurement.

Create page có MetaMask EIP-6963, 1 candidate, expected/detected chain 11155111, isConnected true; account chưa đọc được sau Đọc lại ví. Chưa gửi transaction, chưa bấm create.

Read-only investigation: public main bundle references `SepoliaCreateProjectPage-BMKtG-Qg.js` và `walletProvider-BjzFysPk.js`; tải cả hai từ production và lưu tại `docs/evidence/phase2-project-c/public-{create,wallet}-2026-10-05.js`. Public create diagnostics không có nút Kết nối MetaMask hoặc flow reconnectWallet; Đọc lại ví chỉ rerun inspectSelectedWallet. Public wallet inspectProvider gọi getAddresses/eth_accounts và getChainId; isConnected chỉ là trạng thái kết nối RPC, không chứng minh account permission. Workspace có nút Kết nối MetaMask và reconnectWallet gọi eth_requestAccounts rồi readback trên cùng provider.

Kết luận có bằng chứng: production thiếu account-permission connection flow hiện có trong workspace; không popup khi chỉ bấm Đọc lại ví là đúng code đang deploy. Account trống phù hợp site chưa được cấp quyền/không expose account, chưa thể chứng minh trạng thái permissions nội bộ MetaMask cho đến thao tác cấp quyền. Chưa xác định regression trong workspace reconnect logic. Tham chiếu semantics: https://docs.metamask.io/metamask-connect/evm/reference/provider-api/ (isConnected, eth_accounts và origin permissions).

RPC OPTIONS preflight PublicNode với Origin production, requested POST/content-type: HTTP/2 204, allow-origin *, allow-methods GET/HEAD/OPTIONS/POST, allow-headers content-type; Date 2026-10-04 22:47:42 UTC. Không thay browser evidence.

Bước tối thiểu: trên tab public create, unlock MetaMask; mở quản lý kết nối/quyền site của MetaMask cho đúng origin trustlaunch.pages.dev và cấp quyền account Creator. Quay lại app bấm Đọc lại ví. Nếu đầy đủ account Creator và chain 11155111 thì blocker permission đã giải quyết bằng thao tác ví. Nếu không có cách kết nối từ MetaMask hoặc vẫn account trống, báo kết quả/nguyên văn lỗi trước bước khác; không dùng nút create để ép cấp quyền.

Đề xuất remediation deployment nếu cần: build/deploy frontend từ workspace đã có explicit connect flow; không cần sửa implementation để thêm flow đã tồn tại. Chưa build/deploy/sửa runtime trong investigation này. Signing gate vẫn đóng tới khi app đọc được đầy đủ selected account; Phase 2 IN PROGRESS.

## Deployment reconciliation — continuation 2026-10-05

User xác nhận MetaMask Permissions không có `trustlaunch.pages.dev`, không có thao tác thêm arbitrary origin trong màn đó; không thay đổi quyền. Workaround thủ công được loại khỏi acceptance theo yêu cầu mới. Phần đề xuất quản lý quyền thủ công ở trên là lịch sử, không còn là bước tiếp theo.

Inspection source: `WalletDiagnostics` trong `frontend/src/pages/SepoliaCreateProjectPage/SepoliaCreateProjectPage.tsx`, nút refresh tại line 243, connect tại line 244 và handler `connect` tại line 195. Refresh rerun passive inspection (`eth_accounts` + `eth_chainId`). Connect dùng `reconnectWallet(async () => selected, expectedChainId)` giữ đúng provider đã detect; helper gọi một `eth_requestAccounts`, kiểm tra returned addresses, rồi `inspectProvider` trên cùng instance và đối chiếu first returned account với readback. EIP-6963 MetaMask được ưu tiên. accountsChanged/chainChanged và window focus kích hoạt passive refresh; listeners được cleanup, refresh được chặn khi connect đang pending để tránh race với permission/readback. Readback vẫn phản ánh wrong chain; flow connect không tự switch chain.

HEAD `a155277da935ede6cbdd24d8f4bcfc2749a6f302`, branch `main`; wallet UI changes nằm trong dirty worktree, test create page là untracked. Không commit hoặc sửa runtime source trong lượt này.

Read-only Cloudflare deployment list: production mới nhất `43478a61-07c4-429f-be5b-d920ccdde17a`, branch main, source a155277. Public alias và deployment-specific create URL trả HTML byte-identical. Public main `index-W3Us5GjB.js` reference create `SepoliaCreateProjectPage-BMKtG-Qg.js`; create chunk thiếu cả label Kết nối MetaMask và import walletReconnect. Đây là evidence nội dung implementation, không chỉ khác fingerprint.

Build workspace hiện tại: main `index-94MHoXPh.js`, create `SepoliaCreateProjectPage-BG5fZRFx.js` chứa label và import `walletReconnect-BuZNxbC9.js` (helper chứa eth_requestAccounts). Production stale so với dirty worktree; metadata source commit trong Pages không chứng minh có chứa changes chưa commit. Chưa truy xuất Pages API build settings hoặc chứng minh directory của upload lịch sử. Vite mặc định output frontend/dist; Pages cache xác nhận project trustlaunch. `frontend/cloudflare/pinning/wrangler.toml` dành cho Worker pinning, không phải Pages frontend deployment.

Fresh verification: wallet/create targeted 37/37 PASS; toàn bộ frontend 161/161 PASS; lint/typecheck PASS; production build PASS; check:public-runtime PASS. Test create flow dùng mock gateway/provider, không có chain writes thật.

Evidence mới giữ riêng: [deployment reconciliation JSON](./evidence/phase2-project-c/deployment-reconciliation-2026-10-05.json), public HTML/main/create có suffix `reconciliation-2026-10-05`; không overwrite bundles/evidence trước.

Minimal next action, chạy từ frontend: `bunx wrangler pages deploy dist --project-name trustlaunch --branch main --commit-dirty=true`. Lệnh upload toàn bộ frontend build hiện tại (gồm các changes chưa commit đã có), không deploy Worker hay contracts. Đã chuẩn bị dist; chưa chạy deploy. Cần user approval rõ ràng trước external production mutation theo deployment permission trong continuation request và network sandbox. Sau deploy phải đối chiếu public HTML/chunks, rồi dừng để user thực hiện real-wallet permission test. Không coi presence trong bundle là browser-wallet PASS.

**PHASE 2 = IN PROGRESS; Project C signing gate = CLOSED.**

## Production deployment được phê duyệt — 2026-10-05

User phê duyệt rõ ràng đúng command đã chuẩn bị. Đã chạy từ `frontend`: `bunx wrangler pages deploy dist --project-name trustlaunch --branch main --commit-dirty=true`; exit 0, upload 39 files mới và 7 files đã có. Cloudflare ghi nhận deployment `f703c444-66e9-4af5-b455-e751f609fedf` là **Production**, branch main, source a155277; `--commit-dirty=true` phản ánh build từ dirty worktree. Deployment URL: https://f703c444.trustlaunch.pages.dev.

Post-deploy public `/sepolia/create` và ba assets đều curl thành công. Public HTML, main `index-94MHoXPh.js`, create `SepoliaCreateProjectPage-BG5fZRFx.js`, helper `walletReconnect-BuZNxbC9.js` byte-identical với dist vừa deploy. Create chunk chứa label `Kết nối MetaMask` và import helper; helper chứa `eth_requestAccounts`. Production alias đã đồng bộ implementation. Đây là HTTP/bundle verification, chưa phải browser rendering/MetaMask acceptance.

[Evidence và SHA-256 post-deploy](./evidence/phase2-project-c/public-postdeploy-verification-2026-10-05.json). `observedAtUTC` trong JSON là execution-host clock; ngày continuation dùng client Asia/Saigon. Wrangler relative deployment age bất thường theo host clock không được dùng làm acceptance timing evidence.

Đã dừng tại manual wallet prerequisite: user mở public create và reload, bấm Kết nối MetaMask, cấp permission Creator cho đúng origin, kiểm tra account `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce`, chain 11155111, provider MetaMask; bấm Đọc lại ví để kiểm tra account vẫn đọc được. Chờ user-reported browser evidence. Chưa chuẩn bị metadata/Project C data, chưa trigger create, chưa gửi transaction.

**PHASE 2 = IN PROGRESS; Project C signing gate = CLOSED.**
