# Project B — post-faucet isolation và một signing gate Approve

**Trạng thái tại signing gate trước chữ ký:** faucet post-transaction verification PASS; read-only Approve gate PASS ở snapshot nêu dưới đây. **Tại thời điểm này chưa có approve transaction/receipt.** [Approve receipt về sau](./PHASE2_PROJECT_B_APPROVE_RECEIPT_2026-09-28.vi.md) đã success; browser Reload A/B sau Approve còn chờ. Chỉ một chữ ký `MockUSDC.approve` từ reviewer được chuẩn bị; `contribute` vẫn đóng.

## Browser sau faucet và Project A isolation

- Project B: hai ảnh do user gửi sau Reload/“Đọc lại từ chain”, block `11795520`, hiển thị full reviewer `0xA52992d10d8E9a6bb0689109E953F0BAb98CBF69`, Sepolia `11155111`, MetaMask EIP-6963, escrow B `0x4358D56F29aEDb5Ddb630669D830594E16d54F51`, `Funding`, `0/1.000 mUSDC`, credit/refund `0`, ví reviewer `1.000 mUSDC`, allowance/contribution `0`. Ảnh thuộc hội thoại, không có file ảnh gốc trong workspace.
- Project A: hai ảnh mới do user gửi sau Reload/“Đọc lại từ chain”, block `11795533`, hiển thị cùng reviewer/chain/provider source, escrow **A** `0x07A301D4337da801B9FefC8f5c3249b009EcFdaB`, `Funding`, `0/1.000 mUSDC`, creator credit/refund `0`, contribution/allowance A `0`, milestone 0 Pending/400. Ví chung hiện `1.000 mUSDC` và ~`0.05309 ETH` do faucet; đây là **số dư ví reviewer**, không phải tiền nạp vào A. Ảnh crop không hiện Project ID A; [Registry RPC](./evidence/phase2-sepolia-b/pre-approve-rpc-final-2026-09-28.json) ánh xạ escrow A đến Project ID `0x75610bab15b1cb674db46812973d520769b32995a4bde920a2c5e0de1d65730b`.
- UUID provider EIP-6963 giữa các Reload/tab khác nhau. Ảnh chứng minh account/chain tại lúc đọc; không chứng minh provider sẽ không đổi về sau. Gateway chọn lại và kiểm tra provider/account/chain trước write; người ký vẫn phải nhìn lại Project B và popup.

## Final read-only checkpoint

[Snapshot RPC cố định](./evidence/phase2-sepolia-b/pre-approve-rpc-final-2026-09-28.json) tại block `11795576` (2026-09-27 19:58:24 UTC): chain `11155111`, Registry `0xD41e0f22C003F6df0F6ff6A69b279A6d29dc2c3e` có code, token `0xB6e887c91aEE5bF543545ccdF2Df717844ECd609` có code/6 decimals, `projectCount=2`, ID/escrow/creator/reviewer đúng cho cả A và B. Reviewer smart account ETH `0.053090883279210071`, MockUSDC `1,000,000,000 raw = 1.000 mUSDC`, latest/pending nonce `8/8`; creator ETH `0.044547086602380511`. Hai ví trên ngưỡng vận hành còn lại `0.020/0.025 ETH` đã lập trong [gas budget](./PHASE2_PROJECT_B_GAS_EVIDENCE_GATE_2026-09-28.vi.md); đây là snapshot, không phải đảm bảo fee tương lai.

Registry/escrow A và B đều `Funding`, goal `1,000,000,000 raw`, total contributed/escrow token/creator credit/withdrawn/refund pool/refunded `0`. Reviewer contribution và allowance tới **mỗi escrow** đều `0`. A milestone Pending 400/600, B Pending 300/700. Toàn bộ object Project A và B giống từng trường với [baseline trước faucet](./evidence/phase2-sepolia-b/pre-faucet-rpc-baseline-final-2026-09-28.json), chứng minh faucet không đổi escrow. B funding deadline `1791244800` (2026-10-06 00:00 UTC); tại snapshot vẫn còn hạn. Faucet minted `1,000,000,000 raw`, cooldown active; không faucet lần hai.

`eth_call` từ reviewer cho `MockUSDC.approve(B escrow, 1,000,000,000 raw)` **PASS, trả `true`**. Direct-call `eth_estimateGas=46,539`, gas price RPC `1.075782670 gwei`. Đây là phép thử trên state snapshot, **không** phải gas quote outer MetaMask smart account hay receipt. `contribute` hiện revert đúng vì allowance chưa có; `activateProject` revert vì chưa đủ goal. Chỉ approve được mở.

[Independent local indexer replay/catch-up](./evidence/phase2-sepolia-b/pre-approve-indexer-replay-2026-09-28.json) tới block `11795578` có đúng 2 project/2 activity, đều là `ProjectCreated` của Registry tại A block `11793952` và B block `11794357`. Không có escrow activity mới sau faucet; token faucet event thuộc MockUSDC và không được dựng thành project activity. Replay local không chứng minh hosted continuous indexer.

## Giao dịch duy nhất được chuẩn bị

1. **Quay lại trang Project B**, không dùng nút Approve đang hiện trên Project A: A button sẽ cấp allowance cho **escrow A**. Trên B Reload rồi bấm “Đọc lại từ chain”; kiểm tra full Project ID B `0xb99ca97d29de9f6bcff8096d4022536d88f58c47b9e503f5c1bd862e28977435`, escrow B `0x4358D56F29aEDb5Ddb630669D830594E16d54F51`, wallet reviewer đầy đủ, `11155111 · Sepolia`, MetaMask EIP-6963, token 1.000, allowance 0, `Funding`.
2. Ô “Số mUSDC” mặc định **`100`**: thay bằng **`1000`** (bốn chữ số, không dấu chấm/phẩy). Bấm **“1. Approve” một lần**.
3. Trong MetaMask, kiểm tra account reviewer, Sepolia, token `0xB6e887c91aEE5bF543545ccdF2Df717844ECd609`, **inner call** `approve(spender=0x4358D56F29aEDb5Ddb630669D830594E16d54F51, amount=1,000,000,000 raw)`, `value=0 ETH`; không phải allowance unlimited, escrow A hay `contribute`. Outer `to` có thể là executor của smart account. Nếu ví hiển thị spender/amount/chain/account khác hoặc không đủ rõ để xác minh, hủy popup và gửi ảnh; không ký.

Sau user ký **một** approve, dừng: lấy full tx/receipt, kiểm tra sender/inner call/`Approval` event, reviewer token vẫn 1.000, B allowance đúng 1.000, A allowance vẫn 0, A/B state/contribution/token escrow/credit/refund không đổi, nonce/gas, indexer và cả hai browser Reload. Chỉ khi tất cả PASS mới chuẩn bị contribute. Agent không gửi transaction và không đánh dấu Phase 2 PASS.

**Phạm vi chứng minh:** browser ảnh chứng minh UI ở các snapshot và identity của tab; RPC chứng minh state/accounting tại block cố định; simulation chứng minh call có thể thành công tại snapshot; indexer chứng minh projection local của Registry/escrow. Chưa nguồn nào chứng minh approve đã mined hoặc allowance đã đổi. Receipt và post-write reads là gate tiếp theo.
