# Project B — final read-only gate trước faucet

**Trạng thái lịch sử:** RPC/IPFS PASS; browser provider gate FAIL tại block `11795317`, chưa ký/gửi transaction. Sau fix, browser provider recheck và RPC mới PASS tại [faucet signing gate](./PHASE2_PROJECT_B_FAUCET_SIGNING_GATE_2026-09-28.vi.md). Snapshot cũ [JSON RPC baseline](./evidence/phase2-sepolia-b/pre-faucet-rpc-baseline-2026-09-28.json) tại block `11795310`, timestamp `1790535912` (2026-09-27 19:05:12 UTC), được giữ làm lịch sử. Mỗi getter Registry/escrow/token dùng cùng block; pending nonce đọc theo `pending` riêng vì không phải historical getter.

## Public evidence PASS

User đã upload riêng hai raw file lên Pinata Public và cung cấp CID. `bun scripts/verify-phase2-evidence.ts --cid-0 ... --cid-1 ...` đã so CID raw SHA-256 tính từ file local, tải qua **Pinata và Filebase**, so exact bytes, byte length, Keccak và canonical criterion. Cả hai trả `PUBLIC_BYTES_VERIFIED_ON_TWO_GATEWAYS`:

| Criteria canonical | Public URI | Bytes | Keccak-256 |
| --- | --- | ---: | --- |
| Publish the Phase 2 project B milestone 1 report | `ipfs://bafkreif4tz4csmv7ll6fiw6r2ald3dg4ktgmhycybo37us7jhxmzlez7ue` | 1,416 | `0xc1c08f19dbad87d8524bf301587bc4edea94bbc07a62628be143c4370df8e34f` |
| Publish the Phase 2 project B milestone 2 report | `ipfs://bafkreihsh27sn266yetqaji7guegcfkcl4hroupazp3dcnxpu7wumlkv6a` | 1,628 | `0x9d5ede1b3a43b55d32febd640e32ad8fe993c7c06ac83a72165d3a8d3bd3e61d` |

File nguồn ở `docs/evidence/phase2-sepolia-b/`. Hai report chỉ mô tả dữ kiện trước funding, không nhận kết quả tương lai. Public readback chứng minh availability tại thời điểm thử và integrity exact bytes, không chứng minh truth hoặc retention dài hạn.

## RPC/contract gate PASS

- Chain RPC `11155111`, Registry `0xD41e0f22C003F6df0F6ff6A69b279A6d29dc2c3e` và MockUSDC `0xB6e887c91aEE5bF543545ccdF2Df717844ECd609` có code; Registry fundingToken đúng, count 2, IDs A/B và reverse escrow lookup đúng, token 6 decimals.
- Reviewer/Contributor `0xA52992d10d8E9a6bb0689109E953F0BAb98CBF69`: ETH `53,659,573,705,840,619 wei` (`0.053659573705840619 ETH`) > budget gate `0.020 ETH`; MockUSDC `0`; `latestNonce=pendingNonce=7`. Creator `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce`: ETH `0.044547086602380511`, mUSDC `900`, nonce latest/pending `19/19`.
- Reviewer `faucetMinted=0`, `lastFaucetAt=0`, chưa trong cooldown/cap; `eth_call MockUSDC.faucet()` từ reviewer PASS trả `1,000,000,000` raw. Direct-call gas estimate `97,776`, gas price snapshot `972,272,898 wei`; outer smart-account quote phải xem trong MetaMask.
- **Project A isolation baseline:** ID `0x75610bab15b1cb674db46812973d520769b32995a4bde920a2c5e0de1d65730b`, escrow `0x07A301D4337da801B9FefC8f5c3249b009EcFdaB`, Funding, totalContributed 0, token escrow 0, contributor contribution/allowance 0, creator credit/withdrawn/refund 0, milestones Pending allocations 400/600. Sau faucet mọi trường này phải giữ nguyên.
- **Project B baseline:** ID `0xb99ca97d29de9f6bcff8096d4022536d88f58c47b9e503f5c1bd862e28977435`, escrow `0x4358D56F29aEDb5Ddb630669D830594E16d54F51`, Funding, totalContributed 0, token escrow 0, reviewer contribution/allowance 0, credit/withdrawn/refund 0, milestones Pending 300/700. Funding deadline 2026-10-06 00:00 UTC còn ở tương lai.

**Provider gate còn mở:** Sepolia escrow action dùng `window.ethereum` trong tab browser. RPC và ảnh MetaMask balance không chứng minh `window.ethereum` trả chain/account nào; trước đây provider/browser từng lệch mạng. Cần ảnh từ chính Project B escrow sau “Đọc lại từ chain”: wallet reviewer và network `11155111 · Sepolia`, MockUSDC và escrow B đúng, account đầy đủ trong MetaMask, và popup faucet xác nhận `to=MockUSDC`, function `faucet()`, value `0`, phí phù hợp gas budget. Gateway kiểm tra chain trên wallet client ngay trước write, nhưng browser evidence vẫn cần để gắn đúng provider với ý định user. Không bấm ký nếu khác.

Nếu browser gate PASS, chỉ **một** transaction `MockUSDC.faucet()` do reviewer ký. Sau receipt phải dừng: kiểm tra `FaucetClaimed` và token `Transfer` từ zero address, reviewer token +1.000, faucetMinted +1.000/lastFaucetAt cập nhật, escrow A/B và allowance/accounting giữ nguyên, indexer vẫn 2 `ProjectCreated` (faucet là **token event**, không phải Registry/escrow event nên không tạo project activity), browser A/B Reload đúng. Không chuyển approve trước các checks này.
