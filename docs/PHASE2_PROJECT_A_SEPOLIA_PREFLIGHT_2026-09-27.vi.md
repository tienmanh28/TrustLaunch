# Phase 2 — Project A Sepolia preflight trước chữ ký

> **Lưu ý cập nhật:** Đây là snapshot lịch sử trước giao dịch. Project A đã được tạo on-chain tại block `11793952`; không chạy lại bước ký. Xem [receipt/state checkpoint](./PHASE2_PROJECT_A_SEPOLIA_RECEIPT_2026-09-27.vi.md).

**Trạng thái:** frontend/indexer config từ manifest thật và read-only simulation PASS; **browser chain/account gate PASS sau explicit provider switch**, chưa ký/tạo Project A, Project B chưa chuẩn bị giao dịch. Người dùng xác nhận còn kiểm soát cả creator và reviewer Phase 1. Browser ban đầu thấy selected provider trả `31337` dù popup Sepolia; sau fix, ảnh mới cho thấy selected EIP-6963 provider trả expected=detected `11155111` và creator đúng, còn `isConnected()=false` như tín hiệu chưa giải thích. Xem P2-WALLET-CHAIN-002 trong journal. Refresh read-only tại block `11793908`: Registry count vẫn 0, cùng project ID/escrow dự kiến, IPFS/hash/simulation PASS; balance `55,676,110,813,852,951 wei`, gas estimate `2,148,632`, gas price `1,022,655,405 wei`, planned max cost `5,713,007,151,329,820 wei`, value 0. Mọi giá gas/balance/count/deadline phải đọc lại trong browser ngay trước chữ ký.

## Cấu hình và kiểm tra không cần chữ ký

- `frontend/.env.local` (ignored) giữ Phase 1 escrow/token cũ, thêm chain `11155111`, Registry `0xD41e0f22C003F6df0F6ff6A69b279A6d29dc2c3e`, deployment block `11793704` và biến `INDEX_*` từ `registry-manifest.json`; `INDEXER_API_TARGET` chỉ trỏ API local `127.0.0.1:8787`. Script so manifest → frontend/indexer config báo chain, Registry, block, token, RPC proxy đều khớp. Không có private key trong các giá trị này.
- `bun scripts/reindex-registry.ts` đọc RPC Sepolia và manifest thật, đồng bộ đến block `11793743`, `projects=0`, `activity=0`. HTTP local Vite `/sepolia/projects` trả 200; `/api/indexer/projects` trả chain `11155111`, đúng Registry, total 0, indexedBlock `11793743`; `/api/sepolia-rpc` trả chain hex `0xaa36a7`. Đây là local API/proxy, chưa phải hosted service hoặc browser acceptance.
- Hai gateway Pinata và Filebase trả exact bytes/hash cho `ipfs://` A; `Access-Control-Allow-Origin: *` ở cả hai khi gọi với origin local. Frontend metadata gate cũng đọc file A 305 byte và đúng title/hash. CORS header chỉ là điều kiện cần; browser thực tế vẫn phải kiểm tra trước ký.
- Gate tự động: frontend `lint`, 54/54 tests, indexer 6/6, production build và typecheck script Project A PASS; `git diff --check` PASS. Contract source không đổi so với Registry manifest; Foundry signer không được dùng trong preflight này.

## Điều khoản đề xuất cho một giao dịch `createProject`

| Trường | Giá trị |
| --- | --- |
| Chain / Registry | Sepolia `11155111` / `0xD41e0f22C003F6df0F6ff6A69b279A6d29dc2c3e` |
| Creator | `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce` (deployer Registry) |
| Reviewer | `0xA52992d10d8E9a6bb0689109E953F0BAb98CBF69` (reviewer Phase 1, cần xác nhận người dùng còn giữ ví) |
| Funding token | MockUSDC `0xB6e887c91aEE5bF543545ccdF2Df717844ECd609`, 6 decimals |
| Slug / project ID | `phase2-sepolia-a` / `0x75610bab15b1cb674db46812973d520769b32995a4bde920a2c5e0de1d65730b` |
| Funding goal | `1,000,000,000` raw = 1.000 mUSDC |
| Funding deadline | `1791072000` = 2026-10-04 00:00:00 UTC |
| Review / retry period | `172800` giây (2 ngày) / `259200` giây (3 ngày) |
| Milestone 1 | `400,000,000` raw = 400 mUSDC; submission deadline `1792281600` = 2026-10-18 00:00:00 UTC; criteria `Publish the Phase 2 project A milestone 1 report`; criteria hash `0x065ccf1450e0c14c8d155e1947d3a52852a36444b5f1bf8c9c707129c8a7fd04` |
| Milestone 2 | `600,000,000` raw = 600 mUSDC; submission deadline `1793491200` = 2026-11-01 00:00:00 UTC; criteria `Publish the Phase 2 project A milestone 2 report`; criteria hash `0x91edb8340de135699c72fb698f66577e08b9df9c1f8c2e521a14994c565eef87` |
| Metadata | `docs/metadata/phase2-sepolia/project-a-v1.json`, title `TrustLaunch Phase 2 Sepolia A`, description `Testnet project A verifies the create, fund, evidence, review, finalize and withdrawal flow.` |
| CID / URI | `bafkreihmzvxabqu5mfv2xz32mrpfu644famalzfiebuej6oigrmegcgkt4` / `ipfs://bafkreihmzvxabqu5mfv2xz32mrpfu644famalzfiebuej6oigrmegcgkt4` |
| Metadata bytes / Keccak-256 | `305` / `0x66fd9e5920dfc3dd1b7e74e2926f68b7499cc002ba9fcaf90dcf3be2f20f3080` |
| Transaction value | `0 wei`; create chỉ ghi Registry và deploy một escrow mới, không góp token, không approve |

Read-only `eth_call` simulation với `account=creator` trả đúng project ID và escrow dự kiến `0x07A301D4337da801B9FefC8f5c3249b009EcFdaB`. Đây là địa chỉ dự kiến khi Registry vẫn có count 0; sau giao dịch phải dùng receipt/getter để xác nhận, không coi địa chỉ dự kiến là deployment thật. Snapshot gas estimate `2,148,632`, gas price `1,053,621,899 wei`; gas limit kế hoạch 130% `2,793,222`, max cost với 2× gas price `5,885,999,735,937,156 wei` (≈0,005886 ETH), creator balance `55,676,110,813,852,951 wei` (≈0,055676 ETH). Những số này không phải wallet quote cuối.

## PASS / FAIL trước chữ ký và sau receipt

- **Pre-sign PASS:** đúng chain `11155111` trên provider sẽ ký, đúng creator/reviewer mà người dùng kiểm soát, Registry/token có code và khớp manifest, `projectCount=0` và slug chưa tồn tại, deadline còn ở tương lai, IPFS fetch qua browser trả đúng 305 byte/hash, builder validation và fresh `simulateContract` PASS, balance đủ cho gas quote mới. Nếu bất kỳ phép nào sai hoặc người dùng không giữ reviewer, dừng và chọn điều khoản khác trước khi ký.
- **Một transaction:** creator gọi `ProjectRegistry.createProject(input)` với đúng bảng trên. Không ký Project B hoặc giao dịch funding trong checkpoint A. Nếu hash đã được gửi nhưng receipt chưa rõ, tra hash trước khi thử lại; slug trùng sẽ revert sau khi giao dịch đầu thành công.
- **Màn xác nhận:** app hiển thị chain/account/Registry/token/project ID dự kiến, reviewer, goal, funding deadline, review/retry period, từng allocation/deadline/criteria/criteria hash, metadata URI/hash và value 0. Người dùng phải so đúng bảng ở trên trước khi bấm xác nhận; sau đó gateway vẫn đọc lại account/chain trên đúng provider ngay trước write. `isConnected()=false` trong diagnostic là tín hiệu phụ chưa giải thích, không phải căn cứ bỏ qua `eth_chainId`/account.
- **Post-receipt PASS:** receipt success từ creator tới Registry; đúng một `ProjectCreated` có ID/creator/escrow/hash/URI; `projectCount=1`, `getProject` và reverse lookup khớp; escrow mới có code, `creator/reviewer/fundingToken/fundingGoal/deadlines/allocations/criteria hashes` khớp; state ban đầu `Funding`, total contributed `0`, không có creator credit/refund. Indexer reindex/catch-up và direct link/Reload cần xác minh riêng. Chỉ sau đó chuẩn bị Project B.

Chạy lại read-only script trước chữ ký: `cd frontend && bun run preflight:project-a-sepolia --rpc-url https://ethereum-sepolia-rpc.publicnode.com`. Script không đọc private key, không gửi transaction. Source code: `frontend/scripts/preflight-project-a-sepolia.ts`.
