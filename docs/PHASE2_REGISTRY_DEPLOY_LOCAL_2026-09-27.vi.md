# Phase 2 — kiểm chứng deployment path Registry trên Anvil riêng

**Trạng thái:** local deployment path PASS; Sepolia broadcast và metadata public PENDING. Không chạy lại hoặc sửa dữ liệu browser checkpoint Anvil cổng `18545`; thử nghiệm này dùng Anvil riêng chain `31337` cổng `18546`, ví phát triển ngẫu nhiên chỉ tồn tại trong shell của lệnh thử, không in/commit private key.

## Khôi phục trạng thái trước khi làm

`894623d` đã commit fix xác minh indexer ID/Registry và bằng chứng catch-up. `36abdfc` đã commit `DeployProjectRegistry.s.sol` cùng tài liệu; `800fbe6` đã commit checklist Sepolia. Diff chưa commit tại thời điểm audit chỉ có hai file `readModel.ts`/test, bổ sung xác minh `metadata_hash` với Registry. Thay đổi này trước đó đã có 50 frontend tests, lint, build PASS nhưng chưa có checkpoint; lần này chạy lại live API/RPC của browser project xác nhận `source=indexer`, `total=1`, ID và metadata hash on-chain khớp. Con số “11 files / +133 -20” không còn là worktree diff hiện tại vì các commit sau `894623d` đã lưu phần lớn thay đổi; không suy diễn file uncommitted là hoàn tất.

## Script và các giả định

`DeployProjectRegistry.s.sol` deploy một Registry dùng token đã có, không deploy token/project mới. Script kiểm tra `EXPECTED_CHAIN_ID` (Sepolia mặc định `11155111`) và `FUNDING_TOKEN_ADDRESS` khác zero, có code trước `startBroadcast`. `ProjectRegistry` constructor cũng kiểm tra token. `PRIVATE_KEY` chỉ được Foundry đọc từ environment khi chạy; không ghi trong source/docs. Khi deploy Sepolia phải lấy token từ Phase 1 manifest `0xb6e887c91aee5bf543545ccdf2df717844ecd609`, kiểm tra deployer/gas bằng terminal của người ký và không gửi key vào chat. Script local không chứng minh token là đúng MockUSDC theo kinh tế; exporter/config đối chiếu địa chỉ với manifest Phase 1 trên Sepolia.

## Thử nghiệm Anvil riêng

- `forge build` PASS. Tạo một ví phát triển ngẫu nhiên, cấp ETH Anvil, deploy MockUSDC local rồi thử Registry script.
- `EXPECTED_CHAIN_ID=11155111` trên Anvil `31337`: dry-run bị từ chối. Token là địa chỉ EOA có ETH nhưng không có code: dry-run bị từ chối. Cấu hình chain/token đúng: dry-run PASS; local broadcast PASS, đúng một transaction/receipt trong Foundry broadcast.
- Local Registry `0x30466fa33bc061ec4794b9a751dc1cb02afb636f`, receipt `0x562f281c55b0c663d133c66152a314bfcce81aa19fd90213053d6fc96a0092f5`, block 2, status `0x1`; code hiện diện, `fundingToken()` trả local MockUSDC `0x9Ae8f4F9B761cDfC143Bf8c0dBB8b722Fa592416`, `projectCount() = 0`. Các địa chỉ này **chỉ thuộc Anvil riêng**, không được dùng làm Sepolia manifest.
- `export-registry-deployment.ts` đọc broadcast và live RPC, kiểm tra one-transaction receipt, token, runtime bytecode ngoài immutable, token ở mọi immutable slot, frontend ABI selectors/output/event layout, rồi ghi `registry-manifest.json`/ABI riêng. Local export PASS với 13.669 runtime bytes; chạy lại cùng deployment PASS. Sai RPC chain, sai token, hoặc manifest đã có nhưng trỏ địa chỉ khác đều bị từ chối. Manifest Anvil trong thư mục ignored, không commit như địa chỉ bền vững.
- `RegistryGateway.listProjectIds()` tiêu thụ giá trị manifest local trả total 0/block 2; indexer replay với cùng chain/Registry/deployment block tạo projection rỗng đúng 0 project/0 activity. Đây là bằng chứng config frontend/indexer có thể dùng deployment mới, chưa chứng minh public hosting.

## Test/gate sau thay đổi

`forge test --summary`: 37/37 PASS (8 Registry, 22 escrow unit, 3 fuzz, 4 invariant). Frontend 50/50 Vitest, indexer 2/2 Bun tests, TypeScript check và Vite build PASS. `readModel` regression nay còn phát hiện indexer đúng count/ID/URI nhưng `metadata_hash` sai và dùng Registry RPC fallback. Không có Sepolia transaction mới.

## Giới hạn và bước tiếp theo

Chưa có Sepolia Registry receipt, runtime code, manifest hay indexer public. File metadata Phase 2 trên Anvil chỉ ở localhost; thiết kế cho Sepolia ở `PHASE2_PUBLIC_METADATA_DESIGN.vi.md`, chưa có hai URL/byte public để xác minh. Bước cần con người sau khi preflight cuối: ký một deployment Sepolia bằng ví testnet riêng. Sau receipt, agent kiểm chứng live, export manifest, cấu hình frontend/indexer, rồi mới tới metadata/create-project public. Phase 2 chưa PASS và không mở Phase 3.
