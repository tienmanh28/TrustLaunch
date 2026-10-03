# Sepolia Project page optimization checkpoint — 2026-09-29

## Kết quả

**PASS cho code hiện tại.** Audit chỉ đọc Sepolia; không mở ví ký hay gửi transaction. Scope là Project B (`0xb99c…7435`) và escrow B (`0x4358…4F51`), với cùng RPC publicnode. Các số là HTTP JSON-RPC request thực tế của từng script, không phải số contract call bên trong Multicall3. BEFORE và AFTER được đo ở hai thời điểm nên duration chịu ảnh hưởng độ trễ mạng.

| Giai đoạn | BEFORE RPC | AFTER RPC | BEFORE duration | AFTER duration |
| --- | ---: | ---: | ---: | ---: |
| Registry critical | 9 | 9 | 1.184 ms | 984 ms |
| Escrow critical, tải đầu | 28 | 7 | 1.211 ms | 953 ms |
| Escrow history, trang đầu | 2 | 2 | 310 ms | 320 ms |
| **Tổng request của ba pha** | **39** | **18** | **2.705 ms** | **2.257 ms** |
| **Critical RPC (Registry + escrow)** | **37** | **16** | **2.395 ms** | **1.937 ms** |
| **History RPC** | **2** | **2** | **310 ms** | **320 ms** |

Duration ở hàng tổng là **tổng duration của từng pha đo riêng**, không phải browser wall time hoặc thời điểm UI interactive. Metadata được đo riêng: 4 request cả trước và sau; 4.574 ms trước, 7.213 ms sau, phần lớn là fetch IPFS. Metadata và indexed activity bắt đầu sau critical snapshot và không nằm trong critical RPC; thời gian metadata tăng trong lần đo này nên không thể tuyên bố cải thiện end-to-end wall time. Manual escrow refresh: 27 RPC / 1.225 ms trước; 6 RPC / 405 ms sau. Evidence: [Registry BEFORE](./evidence/phase2-sepolia-b/project-read-performance-baseline-2026-09-29.json), [Registry AFTER](./evidence/phase2-sepolia-b/project-read-performance-after-final-2026-09-29.json), [escrow BEFORE](./evidence/phase2-sepolia-b/escrow-read-performance-before-2026-09-29.json), [escrow AFTER](./evidence/phase2-sepolia-b/project-escrow-performance-after-final-2026-09-29.json).

## Root cause và loading

Escrow trước đây chờ nhiều `eth_call` riêng và account read sau terms read. Gateway hiện dùng viem Multicall3 batching cùng block và đọc code, terms, account song song; event history chạy sau critical snapshot. Registry vẫn cần xác minh Registry/escrow ở cùng block. Session cache theo chain + registry + project ID, hoặc chain + token + escrow + deployment block, chỉ hiển thị project/snapshot cũ trong lúc xác minh. Lần đầu chưa cache dùng skeleton ổn định. Metadata và indexed activity tải sau critical snapshot; lỗi của chúng không xóa dữ liệu on-chain đã đọc.

## Signing/action audit

- Cached Registry project khởi tạo `projectVerified=false`; chỉ fresh `readProject` thành công mới bật cờ này. `SepoliaEscrowPage` nhận `registryVerified` và mọi action button dùng `actionDisabled` khi cờ false.
- Cached escrow snapshot khởi tạo `snapshotVerified=false`. `refresh()` đọc wallet, chain snapshot, rồi đọc lại wallet; nó kiểm tra account, chain và provider không đổi, đồng thời từ chối block thấp hơn snapshot hiển thị. Chỉ sau đó mới bật `snapshotVerified` và ghi cache.
- Các action button cần `registryVerified`, `snapshotVerified`, account đúng với snapshot, chain đúng, không loading/busy/account read/error, và gateway đang mount đúng. Account/chain/provider change xóa signer state; account-only read xác minh lại wallet trước khi cập nhật số dư. Refresh thất bại giữ snapshot để xem nhưng error khóa action.
- Ở transaction gateway, `execute()` kiểm tra RPC chain, selected provider và signer; kiểm tra signer lần nữa sau simulation, ngay trước `wallet.writeContract`. Đây là lớp kiểm tra cuối cho account/chain/provider. UI action không được enable từ dữ liệu cache đơn thuần.
- `readPromise` và `projectRead` chia sẻ promise đang chạy khi StrictMode hoặc refresh chồng nhau. `snapshotRequest`, `walletSyncVersion`, `historyRequest` và cleanup của Registry/metadata/indexed activity loại response cũ. Cache keys tách Project A/B theo project ID và escrow address.

## Acceptance

`bun run lint`, `bun run check:phase2-scripts`, `bun run test` (18 files, 100 tests), `bun run test:indexer` (6 tests), và `bun run build` đều PASS. Lifecycle tests bao phủ StrictMode dedupe, concurrent refresh, stale response, cache remount, failed refresh, wallet change và cache isolation. Không sửa contract, protocol, accounting hoặc signing gate trong bước nghiệm thu này.

Giới hạn: phép đo dùng scripts read-only theo từng pha, không phải browser trace toàn trang; duration RPC phụ thuộc publicnode/IPFS. Account-only refresh sau wallet change đọc ở block snapshot hiện có và không tự cập nhật toàn bộ project terms; manual refresh vẫn có sẵn. Browser wallet UI và ký thật cố ý không được thử trong checkpoint này.
