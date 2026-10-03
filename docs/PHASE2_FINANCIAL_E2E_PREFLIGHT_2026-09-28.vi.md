# Phase 2 Sepolia financial E2E — read-only preflight

**Trạng thái: STOP trước chữ ký.** Snapshot Sepolia block `11795217`, timestamp `2026-09-27 18:46:36 UTC`, chain `11155111`. User chọn ví reviewer `0xA52992d10d8E9a6bb0689109E953F0BAb98CBF69` làm Contributor. Chọn **Project B** vì cùng goal/trạng thái như A nhưng funding và hai milestone deadlines muộn hơn hai ngày. Chưa gửi transaction.

Registry `0xD41e0f22C003F6df0F6ff6A69b279A6d29dc2c3e` có code, funding token đúng manifest `0xB6e887c91aEE5bF543545ccdF2Df717844ECd609`, token có code/6 decimals, `projectCount=2`, thứ tự ID A/B và reverse lookup escrow đều đúng. Creator `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce`; reviewer/contributor như trên. Cả hai địa chỉ là contract wallets; `eth_call` trực tiếp từ chúng không mô phỏng phần thực thi/gas ngoài của ví.

Reviewer đồng thời là contributor không bị contract cấm và kiểm tra được cơ chế role/accounting, nhưng không chứng minh reviewer độc lập về lợi ích. Ghi đây là giới hạn trust model của testnet E2E.

| Snapshot | Project A — đối chứng isolation | Project B — E2E |
| --- | --- | --- |
| Escrow | `0x07A301D4337da801B9FefC8f5c3249b009EcFdaB` | `0x4358D56F29aEDb5Ddb630669D830594E16d54F51` |
| State / goal / contributed | Funding / 1.000 / 0 mUSDC | Funding / 1.000 / 0 mUSDC |
| Funding deadline UTC | 2026-10-04 00:00 | 2026-10-06 00:00 |
| Milestone 0 | Pending, 400 mUSDC, 2026-10-18 00:00 UTC | Pending, 300 mUSDC, 2026-10-20 00:00 UTC |
| Milestone 1 | Pending, 600 mUSDC, 2026-11-01 00:00 UTC | Pending, 700 mUSDC, 2026-11-03 00:00 UTC |
| Escrow token / contributor contribution / allowance | 0 / 0 / 0 mUSDC | 0 / 0 / 0 mUSDC |
| Credit / withdrawn / refund pool / refunded | đều 0 | đều 0 |

Hai escrow có `currentMilestoneId=0`, review period 2 ngày, retry period 3 ngày; evidence/review/retry fields đều rỗng/0. Creator có `0.044547086602380511 ETH` và `900 mUSDC`; reviewer/contributor có `0.003659573705840619 ETH` và **0 mUSDC**. Đây là balance contract address ở snapshot; khả năng ví MetaMask smart account thanh toán gas và quote cuối phải xem trong ví.

## Read-only simulation và lý do dừng

- `MockUSDC.faucet()` từ reviewer `eth_call` PASS, trả `1,000,000,000` raw; `faucetMinted=0`, `lastFaucetAt=0`. Direct-call gas estimate `97,776` gas. Faucet là **một transaction riêng**, cần trước approve/contribute vì reviewer đang có 0 token.
- `MockUSDC.approve(escrow B, 1,000,000,000)` từ reviewer `eth_call` PASS; direct-call estimate `46,539` gas. Chưa nên ký approve khi reviewer chưa có token và budget gas trọn flow chưa xác nhận. Approve không chuyển token.
- `contribute(1,000,000,000)` hiện revert vì balance/allowance bằng 0; `activateProject()` hiện revert vì goal chưa đủ. Đây là kết quả đúng ở state hiện tại, không phải mô phỏng thành công trạng thái tương lai. Evidence/review/finalize/withdraw phải simulate lại sau mỗi state transition với hash/URI evidence thật.
- Gas price snapshot ~`0.982322464 gwei`, nhưng hai ví là contract wallets; direct-call estimates không bao gồm outer transaction, wallet batching/protection hoặc fee quote. Reviewer hiện chỉ có ~0.00366 ETH cho faucet, approve, contribute, review hai milestone và có thể activation/finalize. **Chưa chứng minh đủ ETH để hoàn thành toàn E2E**, nên dừng trước chữ ký theo yêu cầu. Cần reviewer wallet có gas budget được xác nhận từ MetaMask; không đưa ra ngưỡng ETH bảo đảm từ direct-call estimates.
- Hai report B hiện đã có exact local bytes/hash/CID dự kiến theo [gas/evidence gate](./PHASE2_PROJECT_B_GAS_EVIDENCE_GATE_2026-09-28.vi.md), nhưng chưa được pin/public readback; chưa thể mô phỏng `submitEvidence` với URI cuối. Deadline và vai trò hợp lệ tại snapshot, nhưng phải đọc lại trước từng chữ ký.

## Transaction map dự kiến, từng giao dịch tách riêng

Mọi giao dịch: trước khi ký đọc lại provider chain/account, contract address, state/deadline/balance/allowance, chạy simulation với input thật; sau khi ký so receipt `success`, đúng contract log/event, state, token balances, accounting, indexer và browser Reload của **B lẫn A**. Chỉ chuyển bước khi tất cả khớp. Event của MockUSDC và escrow là hai nguồn log khác nhau. Indexer lag có thể đợi catch-up; không ký lại khi receipt đã thành công.

| Bước | Role / function | Token, state và event dự kiến | PASS sau receipt |
| --- | --- | --- | --- |
| 0. Faucet bắt buộc | Reviewer/contributor → `MockUSDC.faucet()` | Mint 1.000 mUSDC từ zero address → reviewer; `FaucetClaimed`, token `Transfer`. Escrow B vẫn Funding/0, A không đổi. | Reviewer token +1.000, faucet accounting +1.000, escrow/allowance không đổi. |
| 1. Approve | Reviewer → `MockUSDC.approve(B escrow, 1.000 mUSDC)` | Không chuyển token; `Approval`. B vẫn Funding/0. | Allowance reviewer→B =1.000, reviewer/escrow balance không đổi; A allowance không đổi. |
| 2. Contribute/fund | Reviewer → `B.contribute(1.000 mUSDC)` | Token reviewer → escrow B; `Transfer`, `ContributionReceived`. Funding vẫn Funding cho tới activation. | Reviewer balance −1.000; escrow B +1.000; contributions(reviewer)=totalContributed=1.000; allowance thường về 0; credit/refund 0; A giữ nguyên. |
| 3. Activation | Bất kỳ ví đủ gas (dự kiến creator) → `B.activateProject()` | Không chuyển token; Funding→Active, milestone 0 Pending→InProgress; `ProjectActivated`. | Goal đúng 1.000, B escrow vẫn 1.000, accounting tiền không đổi; A Funding/0. |
| 4. Submit evidence 0 | Creator → `B.submitEvidence(0, hash0, URI0)` | Không chuyển token; milestone 0 InProgress→Submitted, review deadline = thời điểm tx +2 ngày; `EvidenceSubmitted`. | Hash/URI đúng report public, attempt 1, milestone 1 Pending, B/A token/accounting không đổi. |
| 5. Reviewer approve 0 | Reviewer → `B.approveMilestone(0)` | Không chuyển token; Submitted→Approved; `MilestoneDecisionRecorded(0,true,0)`. | Đúng reviewer và trước review deadline; chưa credit/rút token. |
| 6. Finalize 0 | Bất kỳ ví đủ gas (dự kiến creator) → `B.finalizeMilestone(0)` | Không chuyển token; milestone 0 Released, milestone 1 InProgress; `MilestoneFinalized(0,300 mUSDC)`. | totalReleaseCredited/creatorWithdrawable +300; escrow vẫn 1.000; A không đổi. |
| 7–9. Milestone 1 | Creator submit → reviewer approve → creator finalize các hàm tương ứng với ID 1 | `EvidenceSubmitted`, `MilestoneDecisionRecorded`, `MilestoneFinalized(1,700 mUSDC)`; Active→Completed tại finalize. | totalReleaseCredited=creatorWithdrawable=1.000, B escrow vẫn 1.000; cả hai Released; A không đổi. |
| 10. Creator withdrawal | Creator → `B.withdrawReleasedFunds()` | Token escrow B → creator; `CreatorWithdrawal`, token `Transfer`. Completed giữ nguyên. | B escrow 0, creator +1.000, creatorWithdrawable 0, totalCreatorWithdrawn 1.000, refund pool/refunded 0; A vẫn Funding/0. |

Có **11 transaction** nếu faucet cần thiết (faucet, approve, contribute, activate, 2×submit, 2×approve, 2×finalize, withdraw). Không batch vì yêu cầu một giao dịch/verification. Rút có thể làm sau milestone 0 nhưng kế hoạch giữ đến sau khi Completed để có đối chiếu đơn giản. `finalizeMilestone` tạo **credit**, chưa chuyển token; withdrawal mới chuyển token. Reviewer approval không tạo credit. Funding goal đạt không tự activate. `approve` là ERC-20 allowance cấp cho **escrow B**, không cho Registry.

**Transaction đầu tiên khi mở lại gate:** reviewer ký đúng một `MockUSDC.faucet()` trên Sepolia. [Gas budget](./PHASE2_PROJECT_B_GAS_EVIDENCE_GATE_2026-09-28.vi.md) khuyến nghị reviewer ≥0.020 ETH (hiện ~0.00366), creator ≥0.025 ETH (hiện ~0.04455); hai report exact local đã chuẩn bị nhưng public pin/readback PENDING. Cần selected provider/quote đúng chain/account và xác nhận hai report public trước chữ ký. Không yêu cầu chữ ký ở checkpoint này.

**Giới hạn evidence:** `eth_call` PASS chứng minh hàm có thể thực thi trong state snapshot với `from` đã chọn; không chứng minh user kiểm soát ví, outer smart-account gas, mined receipt, IPFS evidence availability hay tương lai không đổi. Receipt chứng minh execution/log tại block của nó; không chứng minh browser Reload, indexer catch-up hoặc tính đúng của nội dung report. Browser Reload chứng minh UI dựng state được; không thay chain/accounting. Local indexer là projection có thể replay, không là nguồn tiền.
