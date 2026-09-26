# Phase 2 — Sepolia Registry preflight và metadata IPFS

**Trạng thái:** preflight chỉ đọc và hai file canonical PASS; **chưa pin IPFS, chưa deploy Registry, chưa có transaction Sepolia Phase 2**. Báo cáo này tách rõ bằng chứng local, public RPC và việc còn chờ con người.

## Registry: bằng chứng công khai, không dùng private key

Phase 1 manifest và hai deployment receipt Sepolia cùng chỉ ra deployer `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce`. Token Phase 1 là `0xB6e887c91aEE5bF543545ccdF2Df717844ECd609`; escrow Phase 1 là `0x7c9DD360Fc255DAf4B1415839A57aAFB4A36c6e7`. Preflight dùng public RPC `https://ethereum-sepolia-rpc.publicnode.com` xác nhận chain ID `11155111`, cả hai receipt thành công và khớp manifest, cùng `from`, contract có code, token `decimals() = 6`, và escrow `fundingToken()` trỏ tới token ấy. Phase 1 deployed runtime bytecode đã được kiểm tra riêng bằng `bun run check:sepolia-bytecode` (MockUSDC 2.050 byte; escrow 8.058 byte, có xử lý immutable reference).

Script `frontend/scripts/preflight-registry-sepolia.ts` mã hóa creation data của Registry với chính token trên, gọi `eth_estimateGas` bằng địa chỉ deployer và kiểm tra balance bằng RPC. Snapshot block `11789160` trả balance `58,706,173,414,319,927 wei` (≈0,058706 ETH), gas estimate `3,029,303`, gas price `1,012,828,140 wei`. Biên kế hoạch 130% gas limit và 2× giá gas cho max cost `7,977,224,842,330,320 wei` (≈0,007977 ETH); `value = 0`. Đây là **ước tính tại snapshot**, không phải giá cuối hoặc bằng chứng signer đang kiểm soát ví. Script từ chối RPC Anvil sai chain và manifest Registry Sepolia đã tồn tại, tránh deploy lặp không kiểm tra.

Lần tái kiểm tra block `11789188` qua public RPC cũng PASS: cùng deployer/token/balance/gas estimate; gas price `992,803,650 wei`, planned max cost `7,819,508,194,486,200 wei`. Một lần gọi trước đó bị DNS timeout trong sandbox và được lặp lại qua kết nối mạng cho phép; không hạ chuẩn PASS/FAIL vì lỗi mạng tạm thời. Trước chữ ký vẫn phải chạy lại, vì balance/gas/nonce có thể đổi.

Lệnh tái kiểm tra trước checkpoint ký (không nhận seed/private key):

```bash
cd frontend
bun scripts/preflight-registry-sepolia.ts --rpc-url https://ethereum-sepolia-rpc.publicnode.com
```

Local deployment path trước đó đã PASS: Foundry dry-run, Anvil broadcast, receipt/runtime bytecode/getters, manifest export, config frontend/indexer, wrong chain/token/stale manifest. Đây không phải Sepolia deployment. `eth_estimateGas` trên Sepolia là mô phỏng constructor bằng public RPC; Foundry dry-run với signer thực và chữ ký/broadcast vẫn là gate riêng.

Sau local checkpoint, deploy script được siết thêm `EXPECTED_DEPLOYER_ADDRESS`: nó suy ra public address từ signer secret trong tiến trình Foundry và từ chối nếu khác deployer Phase 1. Contract test với signer fixture kiểm tra nhánh sai signer bị chặn trước broadcast; full Foundry suite 38/38 PASS. Positive local broadcast trước thay đổi chứng minh đường deploy cũ; đường có signer guard mới sẽ được Foundry dry-run với signer thật **trước** khi broadcast Sepolia. Không gán test fixture hay `eth_estimateGas` là bằng chứng sở hữu ví thật.

## Metadata: byte đã chốt, public pin vẫn chờ

| File | Byte | Keccak-256 |
| --- | ---: | --- |
| `docs/metadata/phase2-sepolia/project-a-v1.json` | 305 | `0x66fd9e5920dfc3dd1b7e74e2926f68b7499cc002ba9fcaf90dcf3be2f20f3080` |
| `docs/metadata/phase2-sepolia/project-b-v1.json` | 293 | `0xf80f1d763481f59bbc1b3006a8d45339b20e14cb3f1ee2d61950d4872dad6cdd` |

`bun scripts/verify-phase2-ipfs-metadata.ts` ở `frontend/` kiểm tra JSON v1, byte canonical không newline và hash local. Khi có hai CID, chạy cùng script với `--cid-a` và `--cid-b` để tải **hai gateway** và so exact bytes/hash. Trước khi có CID và trạng thái pin `Pinned`, kết quả chỉ là `LOCAL_ONLY`; không gọi là public metadata PASS. Frontend đọc `ipfs://CID` qua gateway dự phòng và từ chối byte sai hash, có regression test cho hai nhánh.

Gate sau thay đổi: `forge build` PASS, `forge test` 38/38, frontend Vitest 51/51, indexer 2/2, frontend `lint`/`build`, typecheck riêng hai script Phase 2, metadata local verifier và `git diff --check` PASS. Chưa có test public gateway vì chưa có CID; browser Sepolia và transaction evidence cũng chưa có.

**Ranh giới:** on-chain hash chỉ cam kết integrity của byte; không chứng minh các tuyên bố trong mô tả là thật. IPFS CID không tự giữ file sẵn sàng mãi; pin status và public gateway readback chứng minh availability tại thời điểm kiểm tra, không bảo đảm dài hạn. Không dùng `localhost`/`127.0.0.1` làm URI trên Sepolia. Xem [IPFS addressing](https://docs.ipfs.tech/how-to/address-ipfs-on-web/) và [gateway guidance](https://docs.ipfs.tech/how-to/gateway-best-practices/).

## Gate còn mở

1. Người dùng upload/pin đúng hai file raw tại dịch vụ IPFS, cung cấp hai CID file và bằng chứng status `Pinned` (không cung cấp credential). Agent tự public readback, xác nhận hash và cập nhật evidence.
2. Re-run preflight và Foundry simulation bằng signer Sepolia đã dùng Phase 1; chỉ người dùng giữ secret và quyết định broadcast một Registry deploy transaction. Sau receipt, agent xác minh code/token/count và export manifest.
3. Sepolia create hai project, public indexer/read model và browser end-to-end theo ROADMAP. Chưa đủ điều kiện đóng Phase 2 hoặc mở Phase 3.
