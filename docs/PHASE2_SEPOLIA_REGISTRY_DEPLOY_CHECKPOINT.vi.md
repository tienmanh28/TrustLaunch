# Phase 2 — checkpoint triển khai Registry trên Sepolia

**Trạng thái:** chuẩn bị; chưa broadcast, chưa có Registry Sepolia. Chỉ dùng khi người dùng sẵn sàng ký **một giao dịch deploy Registry** bằng ví thử nghiệm Sepolia. Đây là giao dịch public/testnet có gas; không sử dụng Anvil account hoặc private key Anvil. Bước này chưa thay thế việc host metadata, chạy indexer công khai và nghiệm thu tạo hai project.

## Ta đang xây gì, vì sao

Phase 1 có một escrow mẫu trên Sepolia. Registry của Phase 2 sẽ giữ danh bạ project và tạo một escrow độc lập cho mỗi project; nó không giữ tiền của contributor. Script `DeployProjectRegistry.s.sol` dùng **MockUSDC Phase 1 đã deploy** tại `0xb6e887c91aee5bf543545ccdf2df717844ecd609`, kiểm tra chain Sepolia `11155111` và địa chỉ token có code trước broadcast. Một lần deploy chỉ tạo Registry, không tạo project và không cấp allowance.

## Chuẩn bị agent đã làm

- Script deploy Registry đã thêm và `forge build` PASS; đây chỉ là compile evidence.
- Manifest Phase 1 ghi token ở địa chỉ trên. Exporter Phase 2 đã được thử trên Anvil riêng: đọc receipt/code/token live, so runtime bytecode và immutable, kiểm tra ABI, ghi manifest Registry riêng, từ chối manifest cũ khác deployment. Sau broadcast Sepolia, agent phải chạy lại các phép này trên chain thật và đọc `projectCount() = 0` trước project đầu tiên.
- Metadata của project thật phải có URI HTTPS/IPFS truy cập công khai và hash khớp byte trước khi ký create; local URI `127.0.0.1` của browser checkpoint **không dùng** trên Sepolia. Xem `PHASE2_PUBLIC_METADATA_DESIGN.vi.md` để phân biệt integrity với availability.
- Sau manifest PASS, frontend đọc `VITE_ONCHAIN_CHAIN_ID=11155111`, `VITE_SEPOLIA_REGISTRY_ADDRESS` và `VITE_SEPOLIA_REGISTRY_DEPLOYMENT_BLOCK` từ Registry manifest, `VITE_SEPOLIA_MOCK_USDC_ADDRESS` từ Phase 1 manifest; indexer dùng cùng `INDEX_CHAIN_ID`, `INDEX_REGISTRY_ADDRESS`, `INDEX_DEPLOYMENT_BLOCK` và Sepolia RPC. Các giá trị này là cấu hình triển khai, không phải nguồn dữ liệu tài chính; gateway vẫn kiểm tra chain/token/Registry qua RPC.

## Checkpoint con người — chỉ khi đã chuẩn bị RPC và signer Sepolia

Không đưa private key/seed phrase vào chat hoặc commit. Trong terminal riêng của người dùng, đặt `SEPOLIA_RPC_URL` và `PRIVATE_KEY` của **ví testnet được phép deploy** bằng phương pháp quản lý secret của họ. Kiểm tra ví có Sepolia ETH test cho gas. Ở `contracts/`, chạy mô phỏng không broadcast trước:

```bash
EXPECTED_CHAIN_ID=11155111 \
FUNDING_TOKEN_ADDRESS=0xb6e887c91aee5bf543545ccdf2df717844ecd609 \
forge script script/DeployProjectRegistry.s.sol:DeployProjectRegistry \
  --rpc-url "$SEPOLIA_RPC_URL"
```

Chỉ khi mô phỏng, chain/token/deployer/gas đúng mới chạy broadcast:

```bash
EXPECTED_CHAIN_ID=11155111 \
FUNDING_TOKEN_ADDRESS=0xb6e887c91aee5bf543545ccdf2df717844ecd609 \
forge script script/DeployProjectRegistry.s.sol:DeployProjectRegistry \
  --rpc-url "$SEPOLIA_RPC_URL" --broadcast
```

Chỉ gửi transaction hash, Registry address và output không chứa secret. Agent sẽ tự xác minh receipt, runtime bytecode, `fundingToken`, Registry count, ABI và manifest trước khi chuyển sang bất kỳ create-project transaction nào. Nếu giao dịch có hash nhưng công cụ báo không rõ kết quả, **không broadcast lại** trước khi kiểm tra receipt.

## PASS / FAIL

PASS của **deploy**: receipt thành công trên Sepolia, contract address có code đúng artifact (tính đến immutable/compiler references), `fundingToken()` trỏ đúng MockUSDC Phase 1 và `projectCount() = 0`. FAIL: chain/token/deployer sai, receipt thất bại, code hoặc getter lệch, hay không đối chiếu được. Dù PASS, Phase 2 vẫn mở cho metadata công khai, hai project, indexer và browser end-to-end.
