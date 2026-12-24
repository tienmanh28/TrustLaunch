# Đối chiếu độc lập bước 9 đến 20 trên Sepolia

Đọc lúc 2026-12-24T08:19:07Z tại block đã finalized **12401701** (`0xec4a6b080a9fe172a42c4175d0585acc305e91ab168fad4c0a984ffea6891eb4`), so giữa hai nhà cung cấp RPC: publicnode, tenderly.
Kết quả: **202 mục đạt, 0 mục sai.** Script chỉ đọc, không dùng code của website: [verify_owner_steps.py](verify_owner_steps.py). Dữ liệu đầy đủ: [owner-steps-onchain.json](owner-steps-onchain.json).

Trạng thái: PASS_CANDIDATE. Testnet, token thử; ba ví demo do cùng một người giữ, nên đây là bằng chứng về luồng chạy, không phải về nhiều bên độc lập.

## 12 giao dịch

| Bước | Người ký thật | Hàm | Block | Gas | Loại | Đường gửi | Giao dịch |
|---|---|---|---|---|---|---|---|
| 9 | creator | `activateProject` | 12399170 | 247.557 | 2 | gửi thẳng | [0x27fa5fd5…](https://sepolia.etherscan.io/tx/0x27fa5fd5db7c30260bf6d7aad9d55488f558469a21658fb6977978cbb7203279) |
| 10 | reviewer | `faucet` | 12401473 | 166.311 | 2 | gửi thẳng | [0x734efd78…](https://sepolia.etherscan.io/tx/0x734efd78f75ce2a6bbd515fe21e7dce8e630cabce27f615671438fb2ab15d0d2) |
| 11 | reviewer | `approve` | 12401485 | 128.077 | 2 | gửi thẳng | [0x9f39bea1…](https://sepolia.etherscan.io/tx/0x9f39bea17c6937ee19754d8f942307e161232ef78b0376a000f3124bb4cebeb4) |
| 12 | reviewer | `stake` | 12401491 | 695.418 | 2 | gói qua DelegationManager | [0x00db22a3…](https://sepolia.etherscan.io/tx/0x00db22a391a1065b0bf7b49ebb7b1e74368500527165e4b6ad8e22c092b9a34c) |
| 13 | creator | `submitEvidence` | 12401514 | 604.248 | 2 | gửi thẳng | [0x6c754424…](https://sepolia.etherscan.io/tx/0x6c75442477ae1896a941e57fa05d650edab0441b43559d43d13f98d1ae54e892) |
| 14 | creator | `proposeReview` | 12401530 | 1.895.734 | 2 | gửi thẳng | [0xb5c542b6…](https://sepolia.etherscan.io/tx/0xb5c542b60f2d11389ae35892028e6b812b4c0fa2d44d9355964df9b71b46186d) |
| 15 | reviewer | `acceptReview` | 12401555 | 1.537.806 | 2 | gói qua DelegationManager | [0x9766fd53…](https://sepolia.etherscan.io/tx/0x9766fd53b09d3f4579249dadfa8dbc77f08061527d42bafe7f42f2c0bae09539) |
| 16 | reviewer | `recordDecision` | 12401605 | 566.855 | 2 | gói qua DelegationManager | [0xe1ba058a…](https://sepolia.etherscan.io/tx/0xe1ba058a6b5fa8c03df5c85744544b39bfe9f786dd68b031f055f82c2e2bdfcd) |
| 17 | deployer | `finalizeMilestone` | 12401618 | 269.219 | 2 | gửi thẳng | [0x98dc8fe4…](https://sepolia.etherscan.io/tx/0x98dc8fe44b7f0d38bdecb8f67026a21fc4344a1d443c708f01fc5d09b729a875) |
| 18 | deployer | `issue` | 12401627 | 720.921 | 2 | gửi thẳng | [0x769861b9…](https://sepolia.etherscan.io/tx/0x769861b957cc794e905df97b062907b65667db1b8a7607d348e2a666b94960ac) |
| 19 | creator | `withdrawReleasedFunds` | 12401640 | 149.198 | 2 | gửi thẳng | [0x7cded87d…](https://sepolia.etherscan.io/tx/0x7cded87dd9d18688d1a146e177bf384d0b3909058508ae87c155853c429c04c9) |
| 20 | reviewer | `claimRewards` | 12401647 | 72.240 | 2 | gửi thẳng | [0xf8137a0b…](https://sepolia.etherscan.io/tx/0xf8137a0b58aab38bde143c0873dc2a761a9e89ff7f0b9341f243b0ff555105b7) |

Mọi giao dịch: status 1, block nằm trên chuỗi chính, người ký khôi phục từ chữ ký thô, đúng hợp đồng, đúng hàm, đúng tham số, đúng event. Giao dịch bị gói chỉ chứa đúng một lệnh bên trong, không kèm ETH.

- Bước 13: evidenceHash `0xc20d07e38298676eeaac30c1c9093e81f46818008b7dc25c3828f5ec950d6c28`, URI `ipfs://bafkreidxdacr4oh4ys5nj6m7mb4ab3jhlj47ad65erfdf6opurtdktlqci`: khớp cả calldata lẫn event.
- Bước 16: approved = true, rationaleHash `0x94c76d02b7752ac7da205967605c77d48134060604bdd000634d559acc82bfd8`: khớp cả calldata lẫn event.

## Trạng thái cuối

Số tiền ghi theo đơn vị nhỏ nhất, 1 mUSDC = 1.000.000.

| Mục | Giá trị trên chain |
|---|---|
| Escrow.projectState (3 = Completed) | `3` |
| số dư mUSDC của Escrow | `0` |
| Escrow.totalContributed | `10000000` |
| Escrow.totalReleaseCredited | `10000000` |
| Escrow.creatorWithdrawable | `0` |
| Escrow.totalCreatorWithdrawn | `10000000` |
| Escrow.totalRefunded | `0` |
| Escrow.remainingRefundPool | `0` |
| Escrow.getMilestone(0).state (5 = Released) | `5` |
| Escrow.getMilestone(0).evidenceHash | `0xc20d07e38298676eeaac30c1c9093e81f46818008b7dc25c3828f5ec950d6c28` |
| Staking.principal(reviewer) | `100000000` |
| Staking.lockedStake(reviewer) | `0` |
| Staking.pendingWithdrawal(reviewer) | `0` |
| Staking.activeReviewCount(reviewer) | `0` |
| Staking.availableStake(reviewer) | `100000000` |
| Staking.slashCredit(reviewer) | `0` |
| số dư mUSDC của Staking | `100000000` |
| Staking.totalPrincipal | `100000000` |
| Staking.totalSlashCredit | `0` |
| số dư mUSDC của Coordinator | `10000000` |
| Coordinator.totalAvailable | `10000000` |
| Coordinator.totalReserved | `0` |
| Coordinator.totalRefundable | `0` |
| Coordinator.totalRewardCredit | `0` |
| Coordinator.getProject available | `10000000` |
| Coordinator.getProject closed, reserved, refundable, lời mời mở, lượt mở | `[0, 0, 0, 0, 0]` |
| Coordinator.getReview state (2 = DecidedApprove) | `2` |
| Coordinator.getReview reviewer | `0x87dd4d01056b295deae4396d8a7603175361a270` |
| CredentialNFT.ownerOf | `0x3ca48bd05892e03db071f3acd704ab1d578471ce` |
| CredentialNFT.locked | `1` |
| CredentialNFT.balanceOf(creator) | `1` |
| Registry.projectCount | `1` |

## Đối soát tiền (mUSDC)

Cộng từ event `Transfer` của MockUSDC, từ block 12398558 (lúc deploy v2) tới block 12401701.

| Hợp đồng | Vào | Ra | Còn lại |
|---|---|---|---|
| Escrow | 10 | 10 | 0 |
| Staking | 100 | 0 | 100 |
| Coordinator | 20 | 10 | 10 |
| **Tổng** | **130** | **20** | **110** |

Chạy lại: `python3 docs/evidence/v2-deploy-20261223/verify_owner_steps.py` (thêm `--block N` để đọc đúng một block cũ). Cần `cast` của Foundry để khôi phục người ký.
