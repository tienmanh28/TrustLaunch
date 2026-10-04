# Project C preparation — 2026-10-05

**PHASE 2 = PASS. PROJECT C ACCEPTANCE = PASS. Transaction CONFIRMED SUCCESS; signing gate completed manually by user.**

Checkpoint hiện tại: [Project C post-transaction acceptance 05/10](./PHASE2_PROJECT_C_POST_TRANSACTION_ACCEPTANCE_2026-10-05.vi.md). Các phần pending/blocker/signing gate bên dưới là lịch sử preparation, đã được receipt/event/readback/production/browser/user-wallet evidence supersede.

Đọc final performance, public preflight và architecture reconciliation. Không lặp A/B lifecycle hoặc thay protocol. User-reported continuation: public wallet prerequisite PASS, Creator `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce`, MetaMask EIP-6963, chain 11155111. Đây là evidence user cung cấp, không phải agent browser inspection.

Repository chưa định nghĩa canonical C. Đề xuất chuẩn C: slug `phase2-sepolia-c`, title `TrustLaunch Phase 2 Sepolia C`; reviewer B được xác nhận trong preflight script và tài liệu `PHASE2_PROJECT_B_SEPOLIA_PREFLIGHT_2026-09-27.vi.md`: `0xA52992d10d8E9a6bb0689109E953F0BAb98CBF69`. Tổng 1 mUSDC, chia 0.4/0.6 theo hai rows form hiện tại; số nhỏ, deterministic, không yêu cầu fund hoặc lặp financial lifecycle. Review/retry giữ defaults 172800/259200 giây. Criteria mô tả artifact acceptance; không yêu cầu submit/review/finalize chúng để đóng Phase 2.

## Canonical artifacts

- Metadata source: `docs/metadata/phase2-sepolia/project-c-v1.json`.
- Exact bytes: UTF-8 `JSON.stringify` theo implementation `prepareProjectMetadata`, 403 bytes, không BOM/newline. Local canonical bytes và `verifyProjectMetadata` PASS.
- Keccak-256: `0x39fc4279f9a5e09addeef93849f539c19d53ce274c43ea65d6021f2b34e52487`.
- Full metadata/terms/hash/criteria hashes và RPC evidence: `docs/evidence/phase2-project-c/preparation-2026-10-05.json`.
- CID/URI chưa có; không tính CID giả hoặc dùng URI placeholder để ký.
- Preparation script: `frontend/scripts/prepare-project-c-sepolia.ts`; chỉ local preparation và public reads, không wallet/write. Placeholder example.invalid chỉ dùng local terms validation, không simulate/send.

## Transaction terms

Sender Creator như trên; Sepolia 11155111 (`0xaa36a7`). Target theo checked-in Registry manifest, cũng là production config source: `0xD41e0f22C003F6df0F6ff6A69b279A6d29dc2c3e`. Token `0xB6e887c91aEE5bF543545ccdF2Df717844ECd609`, 6 decimals. Function `createProject(input)` với một tuple:

- slug `phase2-sepolia-c`
- metadataHash như trên; metadataURI **pending verified ipfs://CID**
- reviewer như trên
- fundingGoal `1000000`
- fundingDeadline `1791763200` = 12/10/2026 07:00 Asia/Saigon
- reviewPeriod `172800` (2 ngày); retryPeriod `259200` (3 ngày), là duration, không phải Unix timestamps
- milestone 0: allocation `400000`, submissionDeadline `1792368000` = 19/10/2026 07:00 Asia/Saigon; criteriaHash `0xb97422036ed4ae643486ab78be9e2762c6b4911beca4182431ccfbec2a56f149`
- milestone 1: allocation `600000`, submissionDeadline `1792972800` = 26/10/2026 07:00 Asia/Saigon; criteriaHash `0x9228eb304f248a62695f4476c3e61832fd27699c56b6389c62e81bb4d0921f2c`

Value 0 ETH; không chuyển/approve token khi create. Dự kiến Registry tạo record C và escrow riêng. Expected ID (chưa tồn tại on-chain): `0x5ead486c337716875454c01ea54a38001972f35f3804636ea260ccb4c9e964d4`. Chưa có escrow address hoặc receipt.

## Read-only preflight

PublicNode chain/Registry/token/absence/terms PASS tại block `11845159`, timestamp `1791155856`. Funding deadline còn khoảng 7 ngày theo chain timestamp. Host clock lệch client day; lấy fixed UTC dates kể từ client date 05/10 và kiểm tra chain timestamp để tránh deadline expired. Sandbox DNS ETIMEOUT ban đầu là giới hạn môi trường; read-only external retry PASS.

Chưa simulate/estimate gas với final arguments vì chưa có URI; phải hoàn tất public pin/readback rồi simulate và estimate trước signing gate. Revalidate deadline/absence/account/chain tại signing time; nếu hết margin thì chuẩn bị terms mới và duyệt lại. Không sửa metadata âm thầm.

## Pending external action

User yêu cầu approval trước external pinning. Nội dung upload được chuẩn bị đầy đủ tại source trên; cần user phê duyệt upload **đúng 403 byte** qua existing PublicMetadataUpload (`uploadPublicMetadata` + `verifyPublicPin`) hoặc manual Pinata flow hiện có. Không provision secrets/deploy Worker để thay thế bước này. Cần endpoint/access token khả dụng trong UI hoặc manual Pinata upload; không gửi secrets vào chat. Giữ CID ngay khi upload thành công, nếu readback lỗi chỉ retry readback, không upload lại.

Sau pin: ghi CID/URI/fileId, kiểm tra gateway exact bytes/hash, hoàn tất simulation/gas rồi công bố `PROJECT C SIGNING GATE READY`. Không bấm create hoặc mở MetaMask confirmation tự động.

MetaMask warning cho production domain được user báo là issue reputation/false-positive/wallet UX riêng; chưa xác định nguồn warning. Không thay đổi wallet security hoặc coi đây là protocol failure. Follow-up sau acceptance: xác định nguồn cảnh báo và remediation domain/reputation.

## Approved pinning checkpoint — 2026-10-05

User đã phê duyệt public pin đúng canonical 403 bytes; local byte length/no trailing newline/Keccak verification PASS. Endpoint existing: `https://trustlaunch-pinning.tienmanh1728.workers.dev/v1/pins`. Current environment và local env configuration chưa có `UPLOAD_ACCESS_TOKEN`; chưa gửi upload request, chưa pin, chưa có CID/URI. Không cần approval lại cho cùng bytes. Cần provision upload access qua secret local (không chat/evidence), hoặc CID/fileId từ existing UI flow. Không chạy preparation generator vì nó ghi lại metadata. Final-URI simulation/gas/deadline revalidation pending sau pin/readback PASS. PHASE 2 = IN PROGRESS; Project C transaction = NOT SENT.

## Upload access rotation — 2026-10-05

Theo yêu cầu mới, không đoán hoặc truy xuất plaintext secret cũ. Đã tạo token mới bằng CSPRNG 32 bytes (256-bit), cập nhật `UPLOAD_ACCESS_TOKEN` bằng Wrangler secret put qua stdin cho Worker `trustlaunch-pinning` theo `frontend/cloudflare/pinning/wrangler.toml`. Version mới `9d80f235-c650-4443-8d47-34fff08fbcf6`. Cùng token được provision vào `frontend/.env` (gitignored, mode 0600), không dùng VITE_ binding hoặc đưa token vào chat/evidence.

Binding origin của version mới xác nhận `https://trustlaunch.pages.dev`. Live curl probe dùng POST body rỗng, Content-Type text/plain: token đọc từ local mới provision trả 415 JSON required; thiếu token và token ngẫu nhiên khác trả 401 Upload access denied. Handler kiểm tra auth trước content-type và trước upstream upload, nên các probes không gọi Pinata. Probe urllib trước đó trả 403 ở cả ba trường hợp, không được dùng làm auth acceptance; live curl probes đã xác minh thành công.

Evidence không chứa token: `docs/evidence/phase2-project-c/upload-token-rotation-2026-10-05.json`. Blocker upload access đã giải quyết; Project C pinning có thể tiếp tục từ canonical 403 bytes đã duyệt. Theo giới hạn hiện tại: chưa pin metadata, chưa có CID/readback, chưa simulate final URI, chưa gửi transaction. PHASE 2 = IN PROGRESS; signing gate chưa mở.

## Final verified pin and signing gate — 2026-10-05

Đã thực hiện đúng một upload bằng `uploadPublicMetadata` hiện có qua Worker, Origin `https://trustlaunch.pages.dev`. Precheck canonical path/403 bytes/no newline/Keccak PASS ngay trước upload. Không ghi lại hoặc chỉnh metadata source. Token chỉ được tiêu thụ nội bộ từ local `.env`, không xuất ra logs/evidence. Worker HTTP 201; fileId `01a10945-b2eb-71c8-8079-972be599aa04`.

- CID: `bafkreiesjmodcchopidpmpvnyljszzczmljilj7ioptjgo5d5lux4qt2qu`.
- Final URI: `ipfs://bafkreiesjmodcchopidpmpvnyljszzczmljilj7ioptjgo5d5lux4qt2qu`.
- Metadata hash giữ nguyên `0x39fc4279f9a5e09addeef93849f539c19d53ce274c43ea65d6021f2b34e52487`; không chèn CID vào JSON.
- Public readback HTTP 200: `https://gateway.pinata.cloud/ipfs/bafkreiesjmodcchopidpmpvnyljszzczmljilj7ioptjgo5d5lux4qt2qu`; 403 bytes, byte-for-byte equal, không newline, hash PASS. Readback lúc 05/10/2026 03:56:28 Asia/Saigon theo execution host clock.
- Fresh Sepolia preflight tại block `11845242`, block timestamp `1791156972`; funding deadline còn `606228` giây (khoảng 7 ngày). Milestone ordering/allocations và contract timestamp constraints PASS. Host và chain timestamps đều được lưu riêng; không dùng block cũ.
- Chain/Registry deployed code/fundingToken/sender/project ID PASS; Project C chưa tồn tại. Input cuối và ABI calldata lưu trong preparation evidence.
- `createProject(input)` simulation không revert; trả expected ID `0x5ead486c337716875454c01ea54a38001972f35f3804636ea260ccb4c9e964d4` và new dedicated escrow dự đoán `0xD586d3eE4DeC178798f142A7f902121E3a6A933e`. Đây chỉ là prediction, chưa có record/escrow được tạo bởi transaction C.
- Gas estimate `2131409`; sampled gas price `1037785680` wei; cost ước tính `0.002211945738423120 ETH`. Creator ETH balance đủ theo snapshot. Gas/fees và predicted escrow có thể thay đổi trước lúc user ký.
- Value `0 ETH`, token transfer `0`. Không tạo wallet client, ký, submit transaction, mở MetaMask, hoặc bấm create.
- Script continuation: `frontend/scripts/finalize-project-c-preflight.ts`, ba mode pin/readback/preflight, pin guard chống lần upload tiếp theo. Targeted TypeScript check PASS.

**PROJECT C SIGNING GATE READY. PHASE 2 = IN PROGRESS. PROJECT C TRANSACTION = NOT SENT.** Chờ user tự kiểm tra/trigger/ký MetaMask; sau receipt mới thu thập event/on-chain/public acceptance evidence. Nếu ký ở thời điểm muộn cần fresh read-only revalidation.
