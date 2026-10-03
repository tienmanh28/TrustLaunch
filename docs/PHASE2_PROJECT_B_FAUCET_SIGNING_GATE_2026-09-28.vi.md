# Project B — faucet signing gate

**PASS để user ký đúng một transaction `MockUSDC.faucet()`; chưa có transaction/receipt.**

Browser sau Reload/“Đọc lại từ chain” tại snapshot `11795384` cho thấy dApp Project B escrow hiển thị **đầy đủ** reviewer `0xA52992d10d8E9a6bb0689109E953F0BAb98CBF69`, network `11155111 · Sepolia`, `Provider: MetaMask (eip6963) · a40ceb12-6a50-4abf-af66-04cfc7e31fa5 · 1 candidate(s)`, B `Funding`, contributed/goal `0/1.000 mUSDC`, creator credit 0, reviewer token 0 và khoảng `0.05366 ETH`, transaction `Sẵn sàng`. Account `0x87dd4d…61a270` của [P2-WALLET-ACCOUNT-003](./PHASE2_WALLET_ACCOUNT_MISMATCH_2026-09-28.vi.md) không còn trong ảnh. Browser evidence là ảnh user cung cấp trong hội thoại, chưa có file ảnh gốc trong repo. Đây là recheck thực của bản fix; không chứng minh extension sẽ không đổi account sau ảnh, nên gateway vẫn pre-write readback.

[Final read-only JSON baseline](./evidence/phase2-sepolia-b/pre-faucet-rpc-baseline-final-2026-09-28.json) tại block `11795393`:

- RPC chain `11155111`, Registry `0xD41e0f22C003F6df0F6ff6A69b279A6d29dc2c3e`/token `0xB6e887c91aEE5bF543545ccdF2Df717844ECd609`/two IDs/escrow lookup/code/6 decimals PASS.
- Reviewer ETH `0.053659573705840619`, MockUSDC 0, `latestNonce=pendingNonce=7`; faucet minted 0, lastFaucetAt 0, `eth_call faucet()` PASS trả `1,000,000,000` raw, direct-call estimate `97,776` gas. Gas price snapshot `1.0262028 gwei`; wallet smart-account quote phải kiểm tra trong popup.
- Creator ETH `0.044547086602380511`, token 900 mUSDC, nonce 19/19. B escrow `Funding`, totalContributed 0, token 0, reviewer contribution/allowance 0, credit/withdraw/refund 0, milestones Pending 300/700. A escrow `Funding`, totalContributed/token/contribution/allowance/credit/refund 0, milestones Pending 400/600. A baseline sẽ so lại sau faucet.
- Hai report evidence B đã PASS public exact bytes/hash/criteria qua Pinata và Filebase tại checkpoint trước. Faucet không đụng evidence/report.

**Chỉ một transaction:** trên Project B escrow page, account reviewer/chain Sepolia, bấm `Faucet 1,000`. Trước khi xác nhận MetaMask, kiểm tra popup account reviewer, Sepolia, intended contract call `MockUSDC.faucet()` tới token `0xB6e887c91aEE5bF543545ccdF2Df717844ECd609`, value `0 ETH`, không phải `approve`/`contribute`, và phí gas nằm trong ngân sách ví. Ví smart account có thể hiển thị outer transaction tới executor khác; phải xem inner call/contract interaction thay vì suy diễn từ outer `to` một mình. Nếu popup không thể xác nhận đúng call hoặc account/chain khác, Cancel và gửi ảnh để điều tra. User tự ký; agent không broadcast. Giữ transaction hash/ảnh confirmation; nếu trạng thái chưa rõ thì tra receipt trước khi thử lại.

**Sau transaction:** STOP. Receipt success và đúng log `FaucetClaimed(reviewer,1,000mUSDC)` cùng ERC-20 `Transfer(0x0,reviewer,1,000mUSDC)`; reviewer balance +1,000, minted/lastFaucetAt cập nhật; B/A escrow, allowance, contribution, state/accounting giữ nguyên; local indexer project/activity không thêm hàng vì faucet phát từ token chứ không phải Registry/escrow; browser B và A Reload đối chiếu với RPC. Chỉ sau toàn bộ checks mới chuẩn bị approve riêng. Phase 2 chưa PASS.
