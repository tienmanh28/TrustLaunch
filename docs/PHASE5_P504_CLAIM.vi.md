# P5-04 — Token Claim integration

**05/11/2026 · local implementation.** Tiếp tục P5-02/P5-03 trên `feature/phase5-project-token`, base `4f451b64569ed055a878a10e2124e6a27ae70d0c`. Không sửa Solidity, economics, allocation hoặc escrow. Portfolio Public v1.0.0/production và roadmap worktree giữ nguyên. P5-04 local acceptance không phải Phase 5 PASS hoặc Sepolia acceptance.

## Kiến trúc và phạm vi

- Tái dùng viem **2.56.8**, React **19.3.0**, Vite **8.3.0**, wallet selection/inspection/change watchers, `sessionWalletTransport`, `runTransaction`, RPC transport và Button/Sidebar hiện có. Không thêm ethers, wagmi hoặc dependency; lockfile giữ nguyên.
- Route **`/sepolia/vesting` chỉ tồn tại trong Full DApp development**. Tên route theo namespace hiện có; task này chỉ hỗ trợ Anvil **31337**, HTTP loopback `127.0.0.1`/`localhost`. Không hỗ trợ Sepolia, production Full DApp hoặc Portfolio Public. Thiếu/sai presentation/network/RPC/vault thì không tạo gateway hoạt động.
- [Bindings](../frontend/src/features/vesting/bindings.ts) được sinh từ Foundry artifacts bằng [exporter](../frontend/scripts/export-vesting-bindings.ts), dùng actual ABI. Runtime phải khớp compiled template; các vị trí của cùng immutable phải nhất quán và immutable values của vault phải khớp getters. Đây là local identity guard, không phải chứng nhận cho token/RPC tùy ý.
- [Gateway](../frontend/src/features/vesting/gateway.ts) đọc cùng một block: `asset`, `beneficiary`, `allocation`, `start`, `cliff`, `end`, `funded`, `fundedAllocation`, `vestedAmount(block.timestamp)`, `released`, `releasable`; thêm token `name`, `symbol`, `decimals`, `balanceOf(beneficiary)`. Kiểm tra code, bounds/accounting và block hash trước khi hiển thị. Financial values dùng **bigint**, `formatUnits` và progress tính bằng integer; không dùng floating point cho tiền.

Dashboard hiển thị asset/token/decimals, immutable beneficiary, allocation/vested/released/releasable, beneficiary balance, funding, progress, start/cliff/end theo ICT và snapshot block. Có trạng thái disconnected, sai chain, unfunded/expired-unfunded, trước cliff, partial/full/already claimed, RPC lỗi, rejection, revert, pending và verified receipt. Không redesign website hoặc thêm funding UI.

## Claim lifecycle và quyền ví

1. Đọc snapshot độc lập với ví. Mount không tự xin quyền kết nối; nút **Kết nối ví Anvil** mới dùng flow kết nối hiện có. Chỉ dùng ví thử nghiệm local, không nhập private key vào ứng dụng.
2. **Chuẩn bị claim** kiểm tra provider/account/chain/session, funded/releasable, đọc mới và simulate actual `claim()`. Chưa gửi transaction.
3. Preview ghi sender, chain 31337, vault, `claim()` calldata, **0 ETH**, beneficiary và amount ước tính tại block. Amount thực tế được contract tính khi mined.
4. **Xác nhận gửi claim** kiểm tra lại preview canonical, current account/chain/session và released accounting, simulate lại, rồi mới yêu cầu ví. Account/chain/provider thay đổi trước dispatch làm mất hiệu lực preview; không tự switch chain hoặc retry write.
5. Track hash qua runner hiện có. `claim()` permissionless: người khác có thể trả gas, nhưng **token luôn về beneficiary immutable**. Không beneficiary-only restriction; **không approve** trong claim. Approval + `fund()` chỉ dùng riêng trong fixture setup.
6. Chỉ báo confirmed sau receipt mined thành công, canonical block, đúng hash/sender/to/calldata/value/chain, đúng một `Claimed(caller, beneficiary, amount, totalReleased)` và readback state từ block không cũ hơn receipt. Refresh released/releasable và beneficiary balance. Receipt reverted không được báo payout thành công; RPC/receipt chưa đủ chứng cứ là unknown.

Pending/unknown sender/hash được giữ trong `sessionStorage` theo chain+vault, khóa gửi thêm và cho phép **Đối chiếu receipt đã gửi** sau reload/account change mà không gửi lại. Wallet rejection rõ ràng mới mở lại flow. Session storage phải ghi được trước dispatch; nếu không thì fail closed. Unknown chưa có hash cần kiểm tra lịch sử ví/operator, không có nút reset hoặc auto-replacement; giữ trang để tiếp tục quan sát late hash.

## Cách chạy local

Yêu cầu Bun 1.4.2, Foundry 1.8.4, Solidity 0.8.30 và Chromium của Playwright; dùng frozen lockfile. Từ repository/worktree root:

```sh
cd contracts
forge build
forge fmt --check
cd ../frontend
bun install --frozen-lockfile
bun run check:vesting-bindings
bunx --no-install vitest run src/features/vesting/model.test.ts src/features/vesting/VestingPage.test.tsx src/features/vesting/gateway.anvil.test.ts --maxWorkers=1
bunx --no-install playwright install --with-deps chromium
bun run test:vesting-browser
```

Nếu chủ đích thay contract ở milestone khác, chạy `bun scripts/export-vesting-bindings.ts` sau `forge build`, review diff và kiểm tra lại runtime/ABI; không sửa bindings bằng tay để bỏ qua mismatch.

[Browser harness](../frontend/scripts/serve-vesting-fixture.ts) tự tạo Anvil process mới trên loopback, deploy actual ProjectToken/vault, approve/fund trước start và mở Full DApp dev tại `http://127.0.0.1:4334/sepolia/vesting`. Harness truyền rõ `VITE_ONCHAIN_CHAIN_ID=31337`, `VITE_VESTING_RPC_URL` và `VITE_VESTING_VAULT_ADDRESS`; fixture amount/schedule chỉ phục vụ test. Có thể chạy `bun scripts/serve-vesting-fixture.ts` để thử thủ công và dừng bằng Ctrl+C. Không đọc/in key; harness dùng unlocked accounts của Anvil process do chính nó sở hữu. Playwright dùng mock provider gọi actual local EVM; muốn thử extension phải dùng riêng ví/account local thử nghiệm.

## Verification

| Check trên candidate local | Kết quả |
| --- | --- |
| Model + component | **31 PASS**: formatting, ABI/runtime, states, wallet/errors, preview, receipt và pending recovery |
| Existing presentation/Sidebar/wallet/session/transaction unit regressions | **105 PASS**; tổng frontend report **136 PASS** |
| Public asset guard regressions | **25 PASS**, gồm credential canaries và unknown/dynamic env rejection; chỉ khai báo thêm hai env names không bí mật của local module |
| Actual Anvil gateway integration | **5 PASS**: funding/cliff/partial/full/repeat, permissionless payout, stale session, receipt identity/event và actual mined revert |
| Claim browser | **8 PASS**: dashboard/mobile/refresh, explicit connect/wrong chain, partial/full claim, rejection, pending reload/recheck, account switch và RPC failure |
| Portfolio Public browser | **5 PASS**: approved routes/refresh/mobile, excluded direct URLs kể cả vesting, absent/already-authorized provider; không có wallet/write calls |
| Full DApp Header navigation regression | **2 PASS**, light/dark, lazy navigation và mở lại wallet/tools menu bằng thao tác người dùng |
| Contract regressions | **30 Token +26 Vault PASS**; **6 invariant predicates PASS**, 256 runs/16.384 calls/0 handler reverts |
| Build/typecheck/ABI/format | PASS; public `dist` và production Full `dist-full` đều không chứa dev-only VestingPage; public runtime/assets và Full runtime guards PASS |

CI bổ sung binding consistency và dedicated vesting browser job step, giữ các checks cũ. **Chưa commit/push nên chưa có GitHub CI result cho candidate này.** Logs/report JSON lưu ngoài public artifact trong local verification directory. Browser cần các system libraries của Chromium; local run tái dùng bộ thư viện đã có, không thay system hoặc bỏ qua browser assertions. Initial sandbox/listen và missing-library attempts không được tính PASS; các kết quả trên là actual completed runs sau khi khắc phục môi trường.

Local execution dùng Forge **1.8.4** và Anvil **1.7.1**. Browser summaries giữ completed stats/output đã đọc; default Full DApp Playwright run sau đó dọn output directory nên raw JSON của hai browser runs trước không còn. Full Header raw report, Vitest/Foundry reports và candidate file hashes được lưu riêng. Không chạy lại các suites đã PASS chỉ để tạo lại report.

Không che các warnings cũ: public bundle vẫn có chunk-size warning; Foundry cached build không làm mất 47 lint warnings đã phân tích ở [P5-03](./PHASE5_P503_VESTING.vi.md). Không thay dependency/guards để làm checks xanh.

## Giới hạn và handoff

- Chỉ một vault/ProjectToken local đã đối chiếu build; chưa có discovery, registry mapping hoặc deployed manifest cho Phase 5. Không có funding/admin/rescue UI, multi-vault inventory, transaction history indexer hoặc cross-tab lock. Session journal không là authority; nếu đóng/mất tab trước khi có hash phải đối chiếu ví độc lập. Không tự xử lý replacement/reorg/finality trên mạng live.
- Indexer sau này cần chain+vault+token/deployment block/code identity, versioned ABI, `Funded`/`Claimed` canonical event IDs, rollback/replay/reorg policy, exact integer serialization và reconcile accounting với source reads. Không dùng indexer làm quyền gửi giao dịch hoặc mặc định coi indexed data là finalized.
- Sepolia acceptance cần Owner duyệt deployment/asset/beneficiary/allocation/schedule, verified manifest/code, độc lập RPC/finality policy, wallet/domain security review, funding authority/budget và nghiệm thu thực cho simulation/rejection/races/reorg/receipt/balance. Task này **không có live signature/broadcast/deployment**.
- **PROD-REPUTATION-001 OPEN**; Phase 3/4 **PORTFOLIO SCOPE PASS / FULL PARTIAL**, G1/G7 và advanced recovery chưa được giải quyết. Không claim LIVE PASS hoặc financial security certification. Seal 94, 33 finalized records và A/B/C-r2 giữ nguyên.
- P5-05 có thể bắt đầu thiết kế Governance; quorum, voting timings, proposal thresholds, token allocation economics, treasury policy và timelock authorities vẫn chưa chốt. UI claim không cấp voting/treasury/escrow quyền mới; không đánh dấu toàn bộ P5-01 hoặc Phase 5 PASS.

**P5-04: LOCAL PASS** cho integration/dashboard/claim Anvil theo scope này. Chờ Owner review trước commit/push/deploy.
