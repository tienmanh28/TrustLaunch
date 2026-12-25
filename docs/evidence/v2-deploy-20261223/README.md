# V2-B2: bằng chứng chuẩn bị deploy (2026-12-23)

> **Cập nhật 24/12/2026:** contract v2 đã deploy lên Sepolia (bước 1–2), dự án demo đã đi hết bước 3–20 và ở trạng thái Completed. Đối chiếu độc lập bước 9–20 trên hai RPC: [202 mục đạt, 0 sai](./DOI_CHIEU_BUOC_9_20.vi.md). Source của 5 contract v2 và Escrow demo đã lên Sourcify, `exact_match` cả sáu, và đã verify trên Etherscan (§4). Xem [sự cố bước 8](./SU_CO_BUOC_8.vi.md) và [hướng dẫn bước 9–20](https://github.com/tienmanh28/TrustLaunch/blob/8cf8bea22c5a82590543b77ea0ab3c945575e242/docs/evidence/v2-deploy-20261223/HUONG_DAN_BUOC_9_20.vi.md). Phần dưới là hồ sơ chuẩn bị, viết trước buổi ký.

Khi viết phần này, chưa có giao dịch deploy nào được ký hoặc gửi lên Sepolia. Mọi số liệu ở đây đến từ lệnh chỉ đọc trên Sepolia hoặc từ fork Anvil trên máy.

Buổi ký làm theo [CHECKLIST_V2C.vi.md](https://github.com/tienmanh28/TrustLaunch/blob/8cf8bea22c5a82590543b77ea0ab3c945575e242/docs/evidence/v2-deploy-20261223/CHECKLIST_V2C.vi.md); trước đó phải đưa ba file demo lên IPFS theo [PIN_IPFS.vi.md](https://github.com/tienmanh28/TrustLaunch/blob/8cf8bea22c5a82590543b77ea0ab3c945575e242/docs/evidence/v2-deploy-20261223/PIN_IPFS.vi.md).

## 1. Contract phụ `V2CoreDeployment`

| Contract | Initcode (byte) | keccak256 |
|---|---:|---|
| V2CoreDeployment, kèm 32 byte tham số | 43.666 | `0xddf9068412411349b1b9dd8b2a10fdd6c90ab8ccca9f67bcdbefb4e4010adad8` (phần không kèm tham số, 43.634 byte) |

- So với giới hạn 49.152 byte hiện hành: còn trống 5.486 byte. So với 131.072 byte của Glamsterdam (EIP-7954): còn trống 87.406 byte.
- Pin của mọi contract: [`v2-bytecode.json`](../../../contracts/deployments/v2-bytecode.json).
- Không opcode `CALLER` hay `ORIGIN` nào chạy trong cả cây constructor, và cũng không có trong constructor của CredentialNFT: [`caller-origin.txt`](./caller-origin.txt), sinh bằng [`caller_origin.py`](./caller_origin.py).
- Runtime của Registry, Coordinator và Staking giống từng byte so với khi deploy riêng; không ai chen được dự án vào giữa; lỗi ở bất kỳ đoạn nào thì toàn bộ revert: `contracts/test/V2CoreDeployment.t.sol`, 9 test.

## 2. Ước lượng trên Sepolia thật (`eth_call`, `eth_estimateGas`)

Dữ liệu thô: [`core-estimates.json`](./core-estimates.json), sinh bằng [`estimate_core.py`](./estimate_core.py), block 12392488 đến 12392491. Gas limit thử = 63.293.232 × 1,3 = 82.281.202.

| RPC | Ước lượng | Chạy với 82.281.202 | Ghi chú |
|---|---:|---|---|
| publicnode | 63.293.232 | được | |
| Tenderly | 63.293.232 | được | |
| thirdweb | 63.293.232 | được | |
| ethpandaops | 63.293.232 | được | |
| dRPC | từ chối | từ chối | Kết quả phù hợp với trần gas của nhà cung cấp; chưa chứng minh trực tiếp |
| 1rpc | từ chối | từ chối | Ước lượng đòi tài khoản; có lúc trả 429 |
| blastapi, subquery, 0xrpc, rpc.sepolia.org | không có dữ liệu | không có dữ liệu | Tên miền không phân giải hoặc trả 404 |

Với 50 triệu và 60 triệu gas, lệnh gọi hết gas ở cả bốn nguồn chạy được. Giới hạn gas của block lúc đó là 199.608.617.

## 3. Diễn tập trên fork Sepolia, qua trang ký

- Chain: fork Anvil 1.8.4 của Sepolia. Ví giả ký thay ba ví thật bằng `anvil_impersonateAccount`; không khoá thật nào được dùng.
- Hai RPC là hai proxy cục bộ tới cùng một fork, nên mỗi bên có thể bị làm hỏng riêng.
- "Tắt server" là `kill -9`, không có bước dọn dẹp nào chạy.
- Lần chạy cuối dùng code của commit `088946a3` và ba file demo mới: 33 trên 33 phép kiểm đạt (24 của phần `main`, 2 của `second`, 7 của `strangers`).
- 18 tình huống xấu dưới đây, tất cả bị chặn hoặc hồi phục đúng. Dữ liệu: [`rehearsal-scenarios.json`](./rehearsal-scenarios.json); gas từng bước: [`rehearsal-gas.json`](./rehearsal-gas.json).

| # | Tình huống | Cách tạo | Kỳ vọng | Kết quả |
|---:|---|---|---|---|
| 1 | Sai ví | chọn ví creator ở bước của deployer | khoá, nêu ví cần | Đạt |
| 2 | Sai chain | ví ở chain 1 | khoá, nêu chain cần | Đạt |
| 3 | Hai RPC lệch: một bên trễ 20 block | RPC B trả block cũ | khoá | Đạt |
| 4 | Hai RPC lệch: hash block khác nhau | RPC B trả hash khác | khoá | Đạt |
| 5 | Một RPC chết | RPC B ngắt kết nối | khoá, không dùng một RPC | Đạt |
| 6 | Không đủ ETH | số dư deployer còn 0,001 ETH | khoá | Đạt |
| 7 | MetaMask mở trang diễn tập | ví io.metamask tự giới thiệu | không gọi ví, nút khoá | Đạt |
| 8 | Tắt server 1a: trước khi bấm ký | kill -9 khi PENDING | nút khoá khi mất server; bật lại vẫn ở bước 1 | Đạt |
| 9 | Từ chối ký | ví trả lỗi 4001 | về PENDING, nonce không đổi, ký lại được | Đạt |
| 10 | Tắt server 1b: đã đưa cho ví, ví chưa gửi | kill -9 khi ARMED | khoá tới khi Owner mở bằng dòng lệnh | Đạt |
| 11 | Tắt server 2a: đã gửi, chưa có receipt | kill -9 khi SENT, chưa có block | không cho ký lại, tự nhận receipt | Đạt |
| 12 | Tắt server 2b: đã gửi, server chưa kịp nhận hash | kill -9, mất luôn hash ở trang | không cho ký lại hay mở khoá; tìm giao dịch theo nonce | Đạt |
| 13 | Tắt server 3a: chain có receipt, server chưa đọc | kill -9 sau khi vào block | tự nhận CONFIRMED | Đạt |
| 14 | Tắt server 3b: đã ghi receipt | kill -9 sau CONFIRMED | sang bước kế, không ký lại | Đạt |
| 15 | Ví báo lỗi nhưng đã gửi | lỗi -32000 sau khi gửi | không cho ký lại, tìm theo nonce | Đạt |
| 16 | Giao dịch revert | mất số dư mUSDC sau khi gửi | khoá hàng đợi; chỉ ký lại sau khi Owner mở khoá | Đạt |
| 17 | Ví gửi giao dịch ngoài hàng đợi | deployer tự chuyển 0 ETH | khoá; --reconcile tra trên chain rồi đi tiếp | Đạt |
| 18 | Ví gửi nội dung khác bản đã duyệt | ví đổi calldata | dừng hẳn phiên | Đạt |

Kiểm cuối buổi:

- Trọn hàng đợi: projectState 3, ownerOf 0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce, kiểm sau deploy: 46 phép kiểm khớp tại block finalized 12396267.
- Không gửi trùng: deployer: 9 giao dịch.
- Không gửi trùng: creator: 6 giao dịch.
- Không gửi trùng: reviewer: 6 giao dịch.
- Trang không lỗi JavaScript: 0 lỗi.

Deployer có 9 giao dịch cho 8 bước vì tình huống "giao dịch revert" cố ý làm hỏng một lần gửi.

Chưa kiểm được trên fork: MetaMask thật, cách RPC công khai xử lý giao dịch có gas limit 82 triệu khi gửi, và thời gian chờ `finalized` thật.

Chạy lại:

```bash
cd frontend
LD_LIBRARY_PATH=<thư viện trình duyệt> bun run v2:rehearsal -- --chain 11155111 --part main --out <thư mục>
LD_LIBRARY_PATH=<thư viện trình duyệt> bun run v2:rehearsal -- --chain 11155111 --part second --out <thư mục khác>
LD_LIBRARY_PATH=<thư viện trình duyệt> bun run v2:rehearsal -- --chain 11155111 --part strangers --out <thư mục khác nữa>
```

### Người lạ gọi trước (bổ sung ở V2-B3, 2026-12-23)

`activateProject`, `finalizeMilestone` và `issue` ai cũng gọi được. Trước đây, nếu người lạ gọi trước thì hàng đợi khoá. Giờ hàng đợi nhận kết quả đó khi cả hai RPC cùng thấy trạng thái đã đạt, đủ số xác nhận, và mọi phép kiểm sau bước đều đúng. Bước đó được ghi là "người khác đã gọi", ví của ta không ký gì. Dữ liệu: [`rehearsal-strangers.json`](./rehearsal-strangers.json).

| # | Tình huống | Kỳ vọng | Kết quả |
|---:|---|---|---|
| 19 | Người lạ tạo dự án ngay sau bước 1 | khoá; chạy lại với `--allow-projects` thì địa chỉ Escrow đọc từ chain, không dùng địa chỉ dự đoán (địa chỉ đó đã thuộc về người lạ) | Đạt |
| 20 | Người lạ kích hoạt dự án trước bước 9 | sang bước 10, nonce không đổi | Đạt |
| 21 | Người lạ chốt milestone trước, cùng block với giao dịch bước 17 đã ký | giao dịch của ta revert, nonce tính đúng một lần, sang bước 18 | Đạt |
| 22 | Người lạ mint credential khi server đang tắt (bước 18) | sang bước 19, `tokenId` đọc từ chain, NFT vẫn thuộc creator | Đạt |
| 23 | Trọn hàng đợi với cả bốn việc trên | deployer 7, creator 6, reviewer 6 giao dịch; trong 7 giao dịch của deployer có hai lần bị người lạ chen nên revert (tình huống 21 và 25) | Đạt |

V2-B4 (2026-12-23) xử lý nốt bước 8 (`contribute`), cũng mở cho mọi người:

| # | Tình huống | Kỳ vọng | Kết quả |
|---:|---|---|---|
| 24 | Người lạ góp đủ vốn trước bước 8 | bước 8 xong mà ví không ký, nonce deployer không đổi, bước 9 chạy tiếp | Đạt |
| 25 | Người lạ góp 4 mUSDC trước bước 8, rồi góp thêm 1 mUSDC khi ta đã ký | số tiền đưa cho ví giảm 10 → 6 → 5 mUSDC; giao dịch bị chen revert, tổng đúng 10 mUSDC | Đạt |

### File demo phải công khai trước khi ký (bổ sung ở V2-B4, 2026-12-23)

Bước 3, 13 và 16 ghi hash của một file lên chain. Ở mạng thật, trang ký tải file đó theo CID từ gateway công khai và so từng byte trước khi mở nút ký, và so lại khi bấm ký. Diễn tập dùng một gateway cục bộ. Hướng dẫn pin: [`PIN_IPFS.vi.md`](https://github.com/tienmanh28/TrustLaunch/blob/8cf8bea22c5a82590543b77ea0ab3c945575e242/docs/evidence/v2-deploy-20261223/PIN_IPFS.vi.md).

| # | Tình huống | Kỳ vọng | Kết quả |
|---:|---|---|---|
| 26 | `metadata.json` chưa có trên gateway trước bước 3; sau đó gateway trả file thừa một byte | khoá cả hai lần, mở khi file đúng, không giao dịch nào được đưa cho ví | Đạt |
| 27 | Như trên với `evidence.md` trước bước 13 | như trên | Đạt |
| 28 | Như trên với `rationale.md` trước bước 16 | như trên | Đạt |

Hạn chế nhỏ còn lại: nếu đã đủ vốn từ trước bước 6, ví deployer vẫn ký bước 6 và 7. Hai giao dịch này thừa nhưng vô hại.

## 4. Verify source

- v1: 7 contract, biên dịch lại từ tag `v1-sepolia-final`, khớp runtime (gồm metadata) và mã tạo contract trên Sepolia. Đã gửi lên Sourcify ngày 2026-12-23, Owner cho phép. Cả 7 đều `exact_match` (mã tạo và runtime). Etherscan: xem cuối mục này.

| Contract | Địa chỉ, link Sourcify | Kết quả |
|---|---|---|
| MockUSDC | [`0xB6e887c91aEE5bF543545ccdF2Df717844ECd609`](https://repo.sourcify.dev/11155111/0xB6e887c91aEE5bF543545ccdF2Df717844ECd609) | `exact_match` |
| ProjectRegistry | [`0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547`](https://repo.sourcify.dev/11155111/0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547) | `exact_match` |
| ReviewCoordinator | [`0x7526bDd1F33f98fb30FA60eaeA404A2023713555`](https://repo.sourcify.dev/11155111/0x7526bDd1F33f98fb30FA60eaeA404A2023713555) | `exact_match` |
| ReviewerStaking | [`0xC13eE7952FcbBFf56B2538FF51e3c2fF2Df5B318`](https://repo.sourcify.dev/11155111/0xC13eE7952FcbBFf56B2538FF51e3c2fF2Df5B318) | `exact_match` |
| CredentialNFT | [`0xF4AC81A27e1112130D11d332b80D065742deC9a5`](https://repo.sourcify.dev/11155111/0xF4AC81A27e1112130D11d332b80D065742deC9a5) | `exact_match` |
| ProjectToken | [`0x5C411C0d6Cc4b99f6f5f5EBbd72c245263Ba516E`](https://repo.sourcify.dev/11155111/0x5C411C0d6Cc4b99f6f5f5EBbd72c245263Ba516E) | `exact_match` |
| TimelockedProtocolGovernor | [`0x43610ABE7d42957A1739FCEa7b02209fF6Aced85`](https://repo.sourcify.dev/11155111/0x43610ABE7d42957A1739FCEa7b02209fF6Aced85) | `exact_match` |

- v2: 5 contract, khớp runtime và mã tạo contract trên fork. Ngày 24/12/2026 chạy lại với địa chỉ thật trên Sepolia: 5 contract khớp cả hai.
- Ngày 24/12/2026 đã gửi source lên Sourcify rồi đọc lại; source Sourcify lưu giống từng file trong repo:

| Contract v2 | Địa chỉ, link Sourcify | Mã tạo contract | Runtime |
|---|---|---|---|
| V2CoreDeployment | [`0x5fB25D66298be8F610F0f00Dc638C8357155BFEb`](https://repo.sourcify.dev/11155111/0x5fB25D66298be8F610F0f00Dc638C8357155BFEb) | `exact_match` | `exact_match` |
| ProjectRegistry | [`0xA85edaA3a1D3D6f2Dac3EaAAE58992D2b55C4619`](https://repo.sourcify.dev/11155111/0xA85edaA3a1D3D6f2Dac3EaAAE58992D2b55C4619) | `exact_match` | `exact_match` |
| ReviewCoordinator | [`0xb799944E3110574BB2D6A00dCE78B49ada914008`](https://repo.sourcify.dev/11155111/0xb799944E3110574BB2D6A00dCE78B49ada914008) | `exact_match` | `exact_match` |
| ReviewerStaking | [`0x1c7691F52e918240c6c60cF42848fa2E2D9ad746`](https://repo.sourcify.dev/11155111/0x1c7691F52e918240c6c60cF42848fa2E2D9ad746) | `exact_match` | `exact_match` |
| CredentialNFT | [`0xdaa6a38EC9AAB0b87A4279ED7219d499405eD5AF`](https://repo.sourcify.dev/11155111/0xdaa6a38EC9AAB0b87A4279ED7219d499405eD5AF) | `exact_match` | `exact_match` |
| MilestoneEscrow (dự án demo) | [`0x74bCfA26BCC989bb72f185A16452f2cCBd9968f6`](https://repo.sourcify.dev/11155111/0x74bCfA26BCC989bb72f185A16452f2cCBd9968f6) | `exact_match` | `exact_match` |

- Etherscan: Owner chạy `bash frontend/scripts/verify-etherscan.sh` lúc 21:55 ngày 24/12/2026 (UTC+7). Script báo "Tất cả đã verify", 13/13 contract:

| Bản | Contract | Source trên Etherscan |
|---|---|---|
| v1 | MockUSDC | [`0xB6e887c91aEE5bF543545ccdF2Df717844ECd609`](https://sepolia.etherscan.io/address/0xB6e887c91aEE5bF543545ccdF2Df717844ECd609#code) |
| v1 | ProjectRegistry | [`0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547`](https://sepolia.etherscan.io/address/0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547#code) |
| v1 | ReviewCoordinator | [`0x7526bDd1F33f98fb30FA60eaeA404A2023713555`](https://sepolia.etherscan.io/address/0x7526bDd1F33f98fb30FA60eaeA404A2023713555#code) |
| v1 | ReviewerStaking | [`0xC13eE7952FcbBFf56B2538FF51e3c2fF2Df5B318`](https://sepolia.etherscan.io/address/0xC13eE7952FcbBFf56B2538FF51e3c2fF2Df5B318#code) |
| v1 | CredentialNFT | [`0xF4AC81A27e1112130D11d332b80D065742deC9a5`](https://sepolia.etherscan.io/address/0xF4AC81A27e1112130D11d332b80D065742deC9a5#code) |
| v1 | ProjectToken | [`0x5C411C0d6Cc4b99f6f5f5EBbd72c245263Ba516E`](https://sepolia.etherscan.io/address/0x5C411C0d6Cc4b99f6f5f5EBbd72c245263Ba516E#code) |
| v1 | TimelockedProtocolGovernor | [`0x43610ABE7d42957A1739FCEa7b02209fF6Aced85`](https://sepolia.etherscan.io/address/0x43610ABE7d42957A1739FCEa7b02209fF6Aced85#code) |
| v2 | V2CoreDeployment | [`0x5fB25D66298be8F610F0f00Dc638C8357155BFEb`](https://sepolia.etherscan.io/address/0x5fB25D66298be8F610F0f00Dc638C8357155BFEb#code) |
| v2 | ProjectRegistry | [`0xA85edaA3a1D3D6f2Dac3EaAAE58992D2b55C4619`](https://sepolia.etherscan.io/address/0xA85edaA3a1D3D6f2Dac3EaAAE58992D2b55C4619#code) |
| v2 | ReviewCoordinator | [`0xb799944E3110574BB2D6A00dCE78B49ada914008`](https://sepolia.etherscan.io/address/0xb799944E3110574BB2D6A00dCE78B49ada914008#code) |
| v2 | ReviewerStaking | [`0x1c7691F52e918240c6c60cF42848fa2E2D9ad746`](https://sepolia.etherscan.io/address/0x1c7691F52e918240c6c60cF42848fa2E2D9ad746#code) |
| v2 | CredentialNFT | [`0xdaa6a38EC9AAB0b87A4279ED7219d499405eD5AF`](https://sepolia.etherscan.io/address/0xdaa6a38EC9AAB0b87A4279ED7219d499405eD5AF#code) |
| v2, dự án demo | MilestoneEscrow | [`0x74bCfA26BCC989bb72f185A16452f2cCBd9968f6`](https://sepolia.etherscan.io/address/0x74bCfA26BCC989bb72f185A16452f2cCBd9968f6#code) |

## 5. Kiểm tra

- `forge test`: 393 qua, 0 hỏng.
- Slither (chạy khi chốt contract, source không đổi từ đó): 38 kết quả trên cả cây import, không kết quả nào nằm trong `V2CoreDeployment.sol`.
- `bun run lint` sạch; Vitest: 3609 qua; `bun run test:indexer`: 199 qua.
- Thử trước phần sau khi ký, trong một bản clone riêng có manifest v2 lấy từ buổi diễn tập: `v2:verify-deployment`, `deployments:check`, `build:publication`, toàn bộ Vitest, test indexer và các bộ test trình duyệt của CI đều qua. Website hiện v2, trang v1 có nhãn đã được thay thế và khoá góp tiền.
  Lần thử này tìm ra hai test trong `browser/release.e2e.ts` sẽ đỏ ngay sau khi commit manifest v2, vì dữ liệu giả của chúng là v1 mà URL không ghi `?registry=v1`. Đã sửa ở `browser/rpc-fixture.ts`; hai test qua cả khi có và khi chưa có manifest v2.
