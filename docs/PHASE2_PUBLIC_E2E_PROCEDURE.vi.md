# Phase 2 — thủ tục public E2E sau khi có CID và Registry Sepolia

**Trạng thái 2026-09-28:** IPFS exact bytes và Registry Sepolia receipt/manifest PASS; A/B create receipt/state và direct-link/F5 functional PASS theo browser evidence. B Reload và local Sepolia replay được ghi tại [checkpoint B](./PHASE2_PROJECT_B_BROWSER_RELOAD_2026-09-28.vi.md). Hosted continuous indexer và public financial E2E PENDING. Không dùng URL Anvil `127.0.0.1` làm metadata Sepolia.

## Trước bất kỳ chữ ký nào

1. Hai file `docs/metadata/phase2-sepolia/project-a-v1.json` và `project-b-v1.json` có CID file riêng đã xác minh; chạy lại `bun scripts/verify-phase2-ipfs-metadata.ts --cid-a bafkreihmzvxabqu5mfv2xz32mrpfu644famalzfiebuej6oigrmegcgkt4 --cid-b bafkreiayzkcpz75hzqjzqs75h6auhnbfjflhg4uhcq6mkroy4en3zy3iri` trong `frontend/` để tải hai gateway và so exact bytes/hash. Pinata Public list không hiển thị trường `Pinned` riêng; ghi bằng chứng Public list + gateway readback tại thời điểm kiểm tra. Nếu một gateway không trả đúng byte, dừng và điều tra.
2. Registry deployment và hai Project A/B đã PASS; không deploy hoặc tạo lại. Mọi preflight create A/B dưới đây là tài liệu lịch sử; chạy lại sẽ fail duplicate/count gate.
3. Trước bất kỳ transaction tài chính nào tiếp theo, đọc lại chain/account, đúng escrow riêng, allowance/balance/state và simulation tương ứng. Hash/receipt chưa rõ thì không ký lại.

## Cấu hình lấy từ manifest, không đoán địa chỉ

| Biến frontend | Nguồn |
| --- | --- |
| `VITE_ONCHAIN_CHAIN_ID=11155111` | chain Sepolia xác minh bằng RPC |
| `VITE_SEPOLIA_MOCK_USDC_ADDRESS` | Phase 1 manifest, địa chỉ token ở trên |
| `VITE_SEPOLIA_REGISTRY_ADDRESS` | `registry.address` của Registry manifest sau export |
| `VITE_SEPOLIA_REGISTRY_DEPLOYMENT_BLOCK` | `registry.blockNumber` của Registry manifest |
| `VITE_SEPOLIA_RPC_URL` | Sepolia RPC đọc được từ browser hoặc local same-origin proxy đã kiểm tra chain |

Indexer dùng `INDEX_CHAIN_ID=11155111`, `INDEX_REGISTRY_ADDRESS`, `INDEX_DEPLOYMENT_BLOCK` từ **cùng Registry manifest**, `INDEX_RPC_URL` Sepolia và `INDEX_DB_PATH` riêng. `reindex:registry` kiểm tra manifest, token live và chain trước khi ghi. `index:watch` tiếp tục poll block mới; `serve:indexer` chỉ bind `127.0.0.1`, nên khi cần public site phải có reverse proxy cùng origin hoặc cách vận hành API được kiểm chứng riêng. Chỉ proxy `/api/indexer/*`; không public hóa `/api/metadata` upload local. Server từ chối `METADATA_DIR` trên Sepolia. Không coi `Vite dev proxy` là deployment production. Nếu API chậm/lỗi, frontend fallback Registry RPC và gắn nhãn nguồn; escrow state vẫn đọc RPC.

## Tạo hai project từ đúng fixture

Project A đã được tạo với slug `phase2-sepolia-a`. Trên form Sepolia, nhập Project B với slug `phase2-sepolia-b` và URI B trong [preflight B](./PHASE2_PROJECT_B_SEPOLIA_PREFLIGHT_2026-09-27.vi.md). Title, description và từng criteria phải nhập đúng canonical JSON B; form serialize lại, hash và tải URI kiểm tra trước màn xác nhận. Goal/deadlines/allocations là điều khoản đề xuất trong preflight B, phải xác nhận bằng browser và mô phỏng lại tại thời điểm ký. Không ký nếu account, chain, Registry, token, reviewer, goal, allocation, deadline hoặc metadata hash trên màn xác nhận khác dự kiến.

Mỗi create chỉ cần **một** transaction; sau mỗi receipt agent đọc `ProjectCreated`, `projectCount`, `getProject`, escrow code/getters/milestones. Project A/B phải có ID và escrow khác nhau; danh sách từ Registry/events vẫn có cả hai sau Reload. Indexer replay từ deployment block vào hai database mới phải cho cùng projection; chạy lại không duplicate. Nếu indexer chưa bắt kịp, danh sách vẫn đọc Registry RPC. Khi indexer bắt kịp, nguồn chuyển sang `Indexer + Registry` sau phép đối chiếu identity/hash. Không ký lại create vì UI/API chậm.

## E2E tài chính và giới hạn bằng chứng

**Preflight mới 2026-09-28:** chọn Project B và ví reviewer làm Contributor theo xác nhận người dùng. Ví này có 0 mUSDC/allowance, nên cần một transaction `MockUSDC.faucet()` trước approve; gas budget smart-account cho toàn chuỗi chưa xác nhận. Dừng trước chữ ký theo [kế hoạch và snapshot read-only](./PHASE2_FINANCIAL_E2E_PREFLIGHT_2026-09-28.vi.md). Chỉ chuyển sang hosted continuous indexer/final audit sau khi financial E2E có đủ evidence.

Sau khi có hai project public, chọn **một escrow** để kiểm tra chuỗi create → fund → evidence → review → settle; project kia phải giữ số dư/trạng thái độc lập. Trước mỗi transaction, agent sẽ kiểm tra state/allowance/balance hiện tại để chỉ yêu cầu chữ ký cần thiết; các receipt Phase 1 và Anvil full-flow không bị lặp chỉ để chụp ảnh. Thành công được xác định bằng receipt/event và số dư/state on-chain, sau đó kiểm tra browser direct link/Reload và read-model catch-up. Giao dịch `approve` là quyền token cho **escrow mới**, không cho Registry; token MockUSDC chỉ dùng testnet. Số transaction cụ thể được chốt theo state thực tế tại checkpoint, không giả định trước faucet/allowance/balance.

## PASS / FAIL

- **PASS public metadata:** hai CID file trong Pinata Public list, fetch công khai trên hai gateway trả đúng byte/hash local; form đọc được đúng hash trước chữ ký. UI Public list hiện không có trường `Pinned` riêng. Đây là availability tại thời điểm đo và integrity của byte, không chứng minh truth hay lưu trữ vĩnh viễn.
- **PASS deployment:** receipt Sepolia thành công từ đúng deployer, code/ABI/immutable token khớp artifact và Phase 1 token, manifest thật, Registry count ban đầu 0.
- **PASS multi-project:** hai receipt/event/ID/escrow độc lập, Registry và metadata/milestone commitments khớp, list/direct link/Reload không mất project, indexer replay/catch-up không duplicate, nguồn tiền đọc escrow.
- **FAIL:** bất kỳ chain/account/token/bytecode/hash/URI/receipt/state nào lệch, metadata không truy cập được, hoặc chỉ có ảnh UI mà thiếu on-chain/receipt tương ứng. Dừng ở bước lỗi, không gửi lại transaction khi chưa phân biệt pending, reverted hay confirmed.

Xem `PHASE2_ACCEPTANCE_AUDIT_2026-09-27.vi.md` để cập nhật trạng thái nghiệm thu từng criterion sau mỗi checkpoint.
