# Phase 2 — thủ tục public E2E sau khi có CID và Registry Sepolia

**Trạng thái:** READY AS PROCEDURE, **chưa thực hiện**. Pinata đang lỗi xác minh tài khoản; CID, pin status, Registry Sepolia receipt/manifest và public E2E đều PENDING. Không dùng hai URL Anvil `127.0.0.1` làm metadata Sepolia, không tạo manifest giả.

## Trước bất kỳ chữ ký nào

1. Hai file `docs/metadata/phase2-sepolia/project-a-v1.json` và `project-b-v1.json` phải có **CID file riêng**, pin status `Pinned`; chạy `bun scripts/verify-phase2-ipfs-metadata.ts --cid-a <CID-A> --cid-b <CID-B>` trong `frontend/` để tải hai gateway và so exact bytes/hash. Nếu một gateway không trả đúng byte, dừng và điều tra.
2. Re-run `bun scripts/preflight-registry-sepolia.ts --rpc-url <Sepolia public RPC>` ở `frontend/`: chain `11155111`, deployer `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce`, token `0xB6e887c91aEE5bF543545ccdF2Df717844ECd609`, balance/gas mới, `value=0`. Nếu sai hoặc RPC lỗi, không ký.
3. Foundry dry-run script Registry với `EXPECTED_DEPLOYER_ADDRESS` đúng deployer trên; chỉ người giữ ví nhập secret trong môi trường riêng. Script chặn sai chain/token/signer trước broadcast. Checkpoint chữ ký một giao dịch deploy Registry sẽ được đưa riêng, sau khi các gate trên đạt.
4. Sau receipt Registry, agent dùng exporter để đối chiếu live receipt `from`, token, runtime bytecode/immutable, ABI, `projectCount=0` tại thời điểm đầu và ghi `contracts/deployments/sepolia/registry-manifest.json`. Manifest chỉ được tạo từ broadcast thật và live RPC; nếu đã có deployment khác thì exporter từ chối overwrite.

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

Trên form Sepolia, dùng hai slug **khác nhau** cho cùng creator. Dán `ipfs://<CID-A>` cho project A và `ipfs://<CID-B>` cho B. Title, description và từng criteria phải nhập đúng như JSON fixture tương ứng; form sẽ serialize lại, hash và tải URI kiểm tra trước màn xác nhận. Terms tài chính chưa được đóng băng trong JSON: chọn goal/allocations/deadlines hợp lệ từ thời gian block lúc thao tác, ghi chính xác vào evidence trước khi ký. Mẫu local đã dùng goal `1.000 mUSDC`, allocations `400 + 600`; reviewer có thể dùng vai trò Phase 1 nếu người dùng vẫn kiểm soát ví đó. Không ký nếu account, chain, Registry, token, reviewer, goal, allocation, deadline hoặc metadata hash trên màn xác nhận khác dự kiến.

Mỗi create chỉ cần **một** transaction; sau mỗi receipt agent đọc `ProjectCreated`, `projectCount`, `getProject`, escrow code/getters/milestones. Project A/B phải có ID và escrow khác nhau; danh sách từ Registry/events vẫn có cả hai sau Reload. Indexer replay từ deployment block vào hai database mới phải cho cùng projection; chạy lại không duplicate. Nếu indexer chưa bắt kịp, danh sách vẫn đọc Registry RPC. Khi indexer bắt kịp, nguồn chuyển sang `Indexer + Registry` sau phép đối chiếu identity/hash. Không ký lại create vì UI/API chậm.

## E2E tài chính và giới hạn bằng chứng

Sau khi có hai project public, chọn **một escrow** để kiểm tra chuỗi create → fund → evidence → review → settle; project kia phải giữ số dư/trạng thái độc lập. Trước mỗi transaction, agent sẽ kiểm tra state/allowance/balance hiện tại để chỉ yêu cầu chữ ký cần thiết; các receipt Phase 1 và Anvil full-flow không bị lặp chỉ để chụp ảnh. Thành công được xác định bằng receipt/event và số dư/state on-chain, sau đó kiểm tra browser direct link/Reload và read-model catch-up. Giao dịch `approve` là quyền token cho **escrow mới**, không cho Registry; token MockUSDC chỉ dùng testnet. Số transaction cụ thể được chốt theo state thực tế tại checkpoint, không giả định trước faucet/allowance/balance.

## PASS / FAIL

- **PASS public metadata:** hai pin status `Pinned`, hai CID file, fetch công khai trên hai gateway trả đúng byte/hash local; form đọc được đúng hash trước chữ ký. Đây là availability tại thời điểm đo và integrity của byte, không chứng minh truth hay lưu trữ vĩnh viễn.
- **PASS deployment:** receipt Sepolia thành công từ đúng deployer, code/ABI/immutable token khớp artifact và Phase 1 token, manifest thật, Registry count ban đầu 0.
- **PASS multi-project:** hai receipt/event/ID/escrow độc lập, Registry và metadata/milestone commitments khớp, list/direct link/Reload không mất project, indexer replay/catch-up không duplicate, nguồn tiền đọc escrow.
- **FAIL:** bất kỳ chain/account/token/bytecode/hash/URI/receipt/state nào lệch, metadata không truy cập được, hoặc chỉ có ảnh UI mà thiếu on-chain/receipt tương ứng. Dừng ở bước lỗi, không gửi lại transaction khi chưa phân biệt pending, reverted hay confirmed.

Xem `PHASE2_ACCEPTANCE_AUDIT_2026-09-27.vi.md` để cập nhật trạng thái nghiệm thu từng criterion sau mỗi checkpoint.
