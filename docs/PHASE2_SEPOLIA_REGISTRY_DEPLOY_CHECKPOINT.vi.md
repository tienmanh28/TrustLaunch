# Phase 2 — checkpoint triển khai Registry trên Sepolia

**Trạng thái:** Registry Sepolia deployment **PASS** cho receipt, runtime bytecode, immutable token, ABI, manifest và count ban đầu 0. Một transaction đã được người dùng ký và broadcast; chưa có create-project transaction. Public metadata exact-byte verification PASS. Hai project, hosted indexer và public end-to-end vẫn PENDING.

**Dry-run và pre-broadcast snapshot:** Người dùng báo đã chạy script bằng private key tự giữ, không có `--broadcast`: `Script ran successfully`, chain `11155111`, `SIMULATION COMPLETE`, estimated gas price `2.17174896 gwei`, total gas used `3,905,579`, amount required `0.00848193713144784 ETH`, Registry dự kiến `0xD41e0f22C003F6df0F6ff6A69b279A6d29dc2c3e`. Theo output được cung cấp, dry-run **PASS**; agent không có raw terminal log hoặc private key. Read-only RPC refresh tại block `11793684`: chain `11155111`, Phase 1 receipts/code/token/6 decimals/deployer khớp, balance `58,706,173,414,319,927 wei`, constructor estimate `3,029,303`, gas price `1,052,773,910 wei`, planned gas limit `3,938,094`, max cost theo 2× gas price `8,291,845,236,655,080 wei`, value `0`. Latest/pending nonce của deployer đều `16`; CREATE address từ nonce 16 đúng địa chỉ dry-run, chưa có code. Đây là snapshot trước broadcast, không phải trạng thái hiện tại.

**Broadcast và xác minh live:** Người dùng chạy bước broadcast riêng; output báo `ONCHAIN EXECUTION COMPLETE & SUCCESSFUL`, hash `0xd5b7caca9149bfb2137a7df774e388e9ed5cc166118ca698d9ce42a54a409579`, address `0xD41e0f22C003F6df0F6ff6A69b279A6d29dc2c3e`, block `11793704`, gas used `3,004,292`, effective gas price `1.008577928 gwei`, phí `0.003030062600466976 ETH`. Agent đọc receipt qua public RPC: `status=0x1`, `from=0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce`, `to=null`, địa chỉ/block/hash khớp output. Exporter đọc Foundry broadcast (không đọc cache nhạy cảm), đối chiếu receipt live, token Phase 1, runtime bytecode 13.669 byte với artifact và immutable references, frontend ABI, `fundingToken()` và `projectCount()=0`; kết quả `PASS`. Manifest/ABI thật được xuất tại `contracts/deployments/sepolia/registry-manifest.json` và `abi/ProjectRegistry.json`, source commit `1c97d90cc0b3699f1cc08776e85128df59215d99`. Không có transaction create hoặc funding.

**Read model và metadata sau deploy:** `reindex-registry.ts` dùng manifest thật, replay block `11793704` tới head `11793711` vào SQLite local `/tmp/trustlaunch-sepolia-registry-11793704.sqlite`: `projects=0`, `activity=0`, đúng Registry rỗng. Cùng frontend metadata gate `fetchVerifiedProjectMetadata` đọc `ipfs://` A/B và so hash thành công (305/293 byte). Đây là kiểm tra CLI/local với RPC/IPFS public, chưa phải hosted indexer hoặc browser E2E.

## Ta đang xây gì, vì sao

Phase 1 có một escrow mẫu trên Sepolia. Registry của Phase 2 sẽ giữ danh bạ project và tạo một escrow độc lập cho mỗi project; nó không giữ tiền của contributor. Script `DeployProjectRegistry.s.sol` dùng **MockUSDC Phase 1 đã deploy** tại `0xb6e887c91aee5bf543545ccdf2df717844ecd609`, kiểm tra chain Sepolia `11155111`, token có code và địa chỉ signer bằng deployer Phase 1 `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce` trước broadcast. Một lần deploy chỉ tạo Registry, không tạo project và không cấp allowance.

## Chuẩn bị agent đã làm

- Script deploy Registry đã thêm và `forge build` PASS; đây chỉ là compile evidence.
- Read-only preflight trên Sepolia public RPC đã xác minh chain `11155111`, hai Phase 1 receipt, token decimals `6`, escrow funding token, code, và **cùng deployer** `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce`. Snapshot block `11789160`: ví có ≈`0.058706` Sepolia ETH, Registry constructor estimate `3,029,303` gas, kế hoạch 130% gas và 2× gas price ≈`0.007977` ETH, transaction `value=0`. Đây là số **cũ theo snapshot**, phải đo lại khi sắp ký. Xem `PHASE2_SEPOLIA_PREFLIGHT_AND_IPFS_2026-09-27.vi.md`.
- Manifest Phase 1 ghi token ở địa chỉ trên. Exporter Phase 2 đã được thử trên Anvil riêng: đọc receipt/code/token live, so runtime bytecode và immutable, kiểm tra ABI, ghi manifest Registry riêng, từ chối manifest cũ khác deployment. Sau broadcast Sepolia, agent phải chạy lại các phép này trên chain thật và đọc `projectCount() = 0` trước project đầu tiên.
- Metadata JSON canonical đã đọc lại chính xác từ Pinata và Filebase với hai file CID riêng: A `ipfs://bafkreihmzvxabqu5mfv2xz32mrpfu644famalzfiebuej6oigrmegcgkt4` (305 B), B `ipfs://bafkreiayzkcpz75hzqjzqs75h6auhnbfjflhg4uhcq6mkroy4en3zy3iri` (293 B). Pinata Public UI không có trường `Pinned` riêng; xem `PHASE2_IPFS_PUBLIC_CHECK_2026-09-27.vi.md` về bằng chứng availability tại thời điểm kiểm tra. URI `127.0.0.1` của browser checkpoint **không dùng** trên Sepolia.
- Read-only preflight mới tại block `11793573`: balance deployer `58,706,173,414,319,927 wei`, gas estimate `3,029,303`, gas price snapshot `951,415,071 wei`. Giới hạn kế hoạch 130% là `3,938,094` gas; 2× giá gas là `1,902,830,142 wei`, nên max cost dự kiến `7,493,523,965,229,348 wei` (≈`0.007494` Sepolia ETH), transaction value `0`. Phải đo lại trước khi ký vì giá gas/balance/nonce thay đổi được.
- Sau manifest PASS, frontend đọc `VITE_ONCHAIN_CHAIN_ID=11155111`, `VITE_SEPOLIA_REGISTRY_ADDRESS` và `VITE_SEPOLIA_REGISTRY_DEPLOYMENT_BLOCK` từ Registry manifest, `VITE_SEPOLIA_MOCK_USDC_ADDRESS` từ Phase 1 manifest; indexer dùng cùng `INDEX_CHAIN_ID`, `INDEX_REGISTRY_ADDRESS`, `INDEX_DEPLOYMENT_BLOCK` và Sepolia RPC. Các giá trị này là cấu hình triển khai, không phải nguồn dữ liệu tài chính; gateway vẫn kiểm tra chain/token/Registry qua RPC.

## Checkpoint signer và deploy — đang chờ người giữ ví

Không đưa private key/seed phrase vào chat hoặc commit. Khi đến checkpoint deploy, chỉ dùng chính ví deployer Phase 1 nêu trên. Trong terminal riêng của người dùng, đặt `SEPOLIA_RPC_URL` và `PRIVATE_KEY` bằng phương pháp quản lý secret của họ; không paste giá trị vào output/chat. Kiểm tra chain `11155111`, account và gas quote mới. Ở `contracts/`, chạy mô phỏng không broadcast trước:

```bash
EXPECTED_CHAIN_ID=11155111 \
FUNDING_TOKEN_ADDRESS=0xb6e887c91aee5bf543545ccdf2df717844ecd609 \
EXPECTED_DEPLOYER_ADDRESS=0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce \
forge script script/DeployProjectRegistry.s.sol:DeployProjectRegistry \
  --rpc-url "$SEPOLIA_RPC_URL"
```

Chỉ khi mô phỏng, chain/token/deployer/gas đúng mới chạy broadcast:

```bash
EXPECTED_CHAIN_ID=11155111 \
FUNDING_TOKEN_ADDRESS=0xb6e887c91aee5bf543545ccdf2df717844ecd609 \
EXPECTED_DEPLOYER_ADDRESS=0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce \
forge script script/DeployProjectRegistry.s.sol:DeployProjectRegistry \
  --rpc-url "$SEPOLIA_RPC_URL" --broadcast
```

Chỉ gửi transaction hash, Registry address và output không chứa secret. Agent sẽ tự xác minh receipt, runtime bytecode, `fundingToken`, Registry count, ABI và manifest trước khi chuyển sang bất kỳ create-project transaction nào. Nếu giao dịch có hash nhưng công cụ báo không rõ kết quả, **không broadcast lại** trước khi kiểm tra receipt.

## PASS / FAIL

PASS của **deploy**: receipt thành công trên Sepolia, contract address có code đúng artifact (tính đến immutable/compiler references), `fundingToken()` trỏ đúng MockUSDC Phase 1 và `projectCount() = 0`. FAIL: chain/token/deployer sai, receipt thất bại, code hoặc getter lệch, hay không đối chiếu được. Dù PASS, Phase 2 vẫn mở cho metadata công khai, hai project, indexer và browser end-to-end.
