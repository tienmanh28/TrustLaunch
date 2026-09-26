# Phase 2 — indexer/read-model hardening khi IPFS còn pending

**Trạng thái:** code và integration Anvil local VERIFIED; Sepolia Registry/indexer hosted PENDING. Không dùng CID giả hoặc broadcast Sepolia.

## Logic gap và sửa

- **Trước:** replay `activity` dùng `INSERT OR IGNORE`; cùng `(tx_hash, log_index)` nhưng khác project/event/args có thể giữ row cũ mà không báo. Project trùng ID chỉ so một phần event fields. **Sau:** so toàn bộ payload bất biến; nếu khác thì rollback page, cursor không tiến.
- **Trước:** một page log chưa được kiểm tra block range/hash, lệnh reindex chạy một lần. **Sau:** `IndexStore.applyPage` từ chối log ngoài cursor hoặc end-block hash lệch; `syncIndex` xác minh hash mỗi block có event, cursor hash mỗi vòng, poll tuần tự bằng `index:watch`, dừng khi reorg. Không tự rewind; operator tạo database mới và replay từ deployment block.
- **Trước:** indexed activity có thể đưa event name lạ hoặc block sau indexedBlock; project row cũng có thể nằm ngoài khoảng. **Sau:** frontend từ chối dữ liệu bất khả thi; list vẫn đối chiếu ID, creator, escrow, URI/hash với Registry trước khi dùng nhãn `Indexer + Registry`.
- **Sepolia config:** indexer từ chối chạy khi chưa có Registry manifest thật, hoặc chain/address/deployment block/token khác manifest Phase 1 và Registry; live RPC phải có Registry code và token đúng. Exporter sau deploy cũng sẽ so receipt `from` với receipt token Phase 1. Những kiểm tra Sepolia sau deploy chưa thể thực thi vì Registry chưa được broadcast.
- **API và local upload:** `serve:indexer` từ chối `METADATA_DIR` trên Sepolia và từ chối serve khi thiếu/sai Registry manifest. Negative CLI tests đã kích hoạt đúng cả hai lỗi trước khi mở database/socket. API vẫn chỉ bind `127.0.0.1`; vận hành public chỉ được proxy `/api/indexer`, không public hóa `/api/metadata` local.
- **Metadata:** Sepolia form từ chối HTTPS localhost/loopback/private IPv4 và credential URL; fixture A/B qua cùng exact-byte hash/fetch gate. Đây là frontend guard; contract không cưỡng chế URI công khai.

## Test tự động và integration thực

Gate sau sửa PASS: Foundry 38/38, frontend Vitest 54/54, Bun indexer 6/6, frontend `lint`/production `build`, typecheck hai script Phase 2, local metadata verifier và `git diff --check`. Frontend regression tests kiểm tra private URI, hai fixture JSON, indexed rows ngoài khoảng và event lạ. Bun tests kiểm tra replay tương đương, payload conflict, cursor range/hash, poll catch-up và reorg.

Anvil chain `31337` riêng tại port `18546`: full-flow local tạo Registry ở block 2, hai project ID khác nhau/escrow khác nhau, góp và hoàn tất project A (creator withdrawn `1,000,000,000` raw = 1.000 mUSDC), project B vẫn góp `0`. Head sau full flow là block 17. `reindex:registry` vào **hai database mới** trả `projects=2`, `activity=12`, `indexedBlock=17`; so `projects`, `activity`, `index_meta` cho kết quả giống nhau. Replay lại A không thêm row. `index:watch` từ block 17 bắt kịp block trống 18, giữ `projects=2`, `activity=12`. Đây là integration với receipt/event Anvil thật, không phải public Sepolia evidence. Tạm dừng local Anvil và watch sau test.

Negative preflight: chạy `reindex:registry` với `INDEX_CHAIN_ID=11155111` khi `registry-manifest.json` chưa tồn tại bị từ chối **trước** khi tạo database hoặc gọi RPC: `Verified Sepolia Registry manifest is missing; do not index a guessed address.`

## Ý nghĩa và giới hạn

Event là lịch sử on-chain để dựng lại danh sách/hoạt động; SQLite/API là read model để đọc nhanh. Một row cùng khóa không tự chứng minh đúng cùng sự kiện. Cursor/hash giúp phát hiện một phần RPC inconsistency/reorg; nếu chain đổi lịch sử, database phải dựng lại. `serve:indexer` hiện chỉ bind `127.0.0.1`, chưa có public/hosted service; frontend production cần reverse proxy hoặc deployment API đã kiểm chứng. Tiền và milestone state vẫn đọc escrow RPC, không lấy từ projection.

Phase 2 vẫn PENDING vì IPFS pin/public readback, Registry Sepolia receipt/manifest, public two-project E2E và hosted/indexer/browser verification chưa có. Xem `PHASE2_ACCEPTANCE_AUDIT_2026-09-27.vi.md`.
