# P5-03 — Fixed-allocation token vesting

**05/11/2026 — local implementation**, tiếp tục nhánh `feature/phase5-project-token` từ P5-02. [ProjectToken](../contracts/src/ProjectToken.sol), escrow/review/staking source, roadmap worktree, production/tag v1.0.0 và sealed recovery records giữ nguyên. Chưa deploy hoặc nghiệm thu Sepolia; Phase5 chưa PASS.

## Lựa chọn thiết kế

Đã đọc actual ProjectToken, pinned OpenZeppelin5.7.0 (`cab19933c33c2ad1d4c7a84864a3601dddfd16f3`) và Phase5 architecture draft trong worktree roadmap, không chỉnh draft đó.

| Phương án | Semantics liên quan | Kết luận |
| --- | --- | --- |
| `VestingWallet` | Beneficiary là Ownable owner, chuyển được; historical allocation dựa trên balance+released; late top-up có thể vested ngay; hỗ trợ nhiều asset/ETH | Không đáp ứng immutable beneficiary/fixed allocation/pre-start funding khi dùng nguyên trạng |
| `VestingWalletCliff` | Thêm cliff và catch-up từ start; giữ nguyên owner và allocation semantics của base | Cliff phù hợp nhưng vẫn cần thay đổi nhiều surface |
| `ProjectVestingVault` tối thiểu | Một asset/allocation/beneficiary immutable, một lần fund, không owner/rescue/upgrade | Được chọn; tái dùng SafeERC20/Math và reentrancy guard hiện có |

Đối chiếu [OpenZeppelin Finance](https://docs.openzeppelin.com/contracts/5.x/api/finance) và source v5.7.0. Không copy/rewrite ERC-20 transfer hoặc 512-bit arithmetic. Vendor chỉ thêm SafeERC20 và5 transitive interface files từ cùng pinned archive; [SOURCE.json](../contracts/lib/openzeppelin-contracts/SOURCE.json) cập nhật hashes, các source OpenZeppelin/P5-02 cũ giữ nguyên.

## Constructor, thời gian và funding

[`ProjectVestingVault`](../contracts/src/ProjectVestingVault.sol) nhận `(asset, beneficiary, allocation, start, cliff, end)`. Tất cả immutable; allocation raw units >0; asset phải có code; beneficiary khác0 và không là vault. Timestamp dùng Unix seconds/uint64; constructor yêu cầu **start trong tương lai**, `start < end`, `start <= cliff <= end` để còn cửa sổ funding.

Owner P5-03 cho phép `cliff == end` (timelock-like release), rộng hơn draft cũ `cliff < end`; implementation theo yêu cầu mới, không sửa tài liệu roadmap. Không tự chọn thời gian hoặc allocation production.

Funding trong test/local workflow:

```solidity
// Fixture only, no broadcast/deployment script.
ProjectVestingVault vault = new ProjectVestingVault(
    IERC20(address(token)), beneficiary, allocation, start, cliff, end
);
token.approve(address(vault), allocation);
vault.fund(); // Pulls exactly allocation from msg.sender, strictly before start.
```

`fund()` chỉ thành công một lần, trước `start` kể cả cliff còn xa. Kiểm tra token balance delta: vault nhận đúng allocation và funder giảm đúng allocation. Chỉ set funded sau khi verify receipt; shared guard bảo vệ cả hai entry points trong khi pull, callback không được reenter fund/claim hoặc quan sát unverified allocation là active. Insufficient allowance/balance, false/malformed return, no-op, fee, inflated credit hoặc excessive debit đều revert atomically. Chỉ pull từ caller, không dùng allowance của người khác; bất kỳ người nào tự trả toàn bộ allocation đều có thể fund, không nhận ownership/refund rights. Event `Funded(funder, amount)` ghi người trả.

Direct transfer không đánh dấu funded hoặc giảm số token cần pull. Donation không gây lỗi vì vault không yêu cầu balance ban đầu bằng0. Hai funder chạy đua: call đầu thành công; call sau revert `AlreadyFunded`, không lấy token/allowance của người thua. Nếu hết `start` mà chưa fund thì vault không thể activate; không có late-funding/reset/schedule override.

Đừng mint trực tiếp allocation vào vault bằng `ProjectToken.initialHolder`: đó cũng là unsolicited balance, không gọi `fund()`. Initial holder/factory phải giữ đủ allocation để approve và fund theo workflow trên.

## Formula và claim

Trước funding: `vestedAmount(t)`, `fundedAllocation()` và `releasable()` bằng0; claim revert `NotFunded`. Sau funding, với allocation `A`:

```text
V(t) = 0                                      nếu t < cliff
V(t) = floor(A * (t - start) / (end - start))   nếu cliff <= t < end
V(t) = A                                      nếu t >= end
releasable = V(block.timestamp) - released
```

`Math.mulDiv` tránh overflow intermediate; rounding xuống, dust được trả hết tại end. Cliff không restart linear curve. `cliff=start`: linear không khóa thêm; `cliff=end`: zero trước end, full allocation từ end. State/claim dựa trên thời gian chain hiện hành; argument tương lai cho getter không cho phép claim sớm. Các claim sequences giả định timestamp chain đơn điệu, không tự rewind thời gian.

`claim()` permissionless, không amount/recipient parameter, luôn chuyển toàn bộ phần releasable tới beneficiary immutable. Zero amount revert `NothingToRelease`. CEI và shared reentrancy guard bảo vệ state; SafeERC20 và exact vault-debit/beneficiary-credit checks bảo vệ payout. Transfer lỗi/short credit/tax/no-op revert cả released counter và token changes. Event `Claimed(caller, beneficiary, amount, totalReleased)` chỉ emit sau checks.

Read API: `asset`, `beneficiary`, `allocation`, `start`, `cliff`, `end`, `funded`, `fundedAllocation`, `released`, `vestedAmount(timestamp)`, `releasable`. Không có admin, revoke, beneficiary setter, external mint, arbitrary call, delegation hoặc escrow/governance quyền mới.

## Security assumptions và accidental transfers

- Supported asset là token đã review, exact-transfer/non-rebasing như ProjectToken. `code.length` và SafeERC20 không chứng minh một asset tùy ý trung thực: malicious token có thể giả `balanceOf`, thay rules, blacklist hoặc ngừng hoạt động sau funding. Reentrancy/receipt checks không là bảo đảm cho arbitrary tokens.
- Fixed `A` không tăng vì top-ups. Mọi configured-token surplus, unsupported ERC-20 hoặc forced ETH bị giữ lại, **không có rescue**; sau full release, surplus vẫn trong vault. Direct ETH call bị từ chối nhưng forced ETH không thể luôn bị ngăn. Đừng gửi token bằng direct transfer để fund hoặc thử recover qua admin.
- Beneficiary sai hoặc contract không có cách dùng token có thể làm allocation không dùng được; phải review address trước construction/funding. Không có cơ chế đổi beneficiary hay refund người fund.
- No privileged override, funding-token coupling hoặc authority với escrow/recovery. Vault không delegate unclaimed ProjectToken votes. Người khác vẫn có thể delegate votes của họ tới địa chỉ vault; đây không phải delegation của locked allocation và vault không có API castVote/propose. Không claim đã giải quyết G1/G7, recovery, `PROD-REPUTATION-001`, tokenomics hoặc external financial certification.

## Tests và P5-04 handoff

Tests mới: [unit/fuzz](../contracts/test/ProjectVestingVault.t.sol), [stateful invariants](../contracts/test/invariant/ProjectVestingVault.invariant.t.sol). Cover valid/invalid constructors, one-time/exact/late funding, incoming/outgoing token faults, callbacks, cliff boundaries, multiple/zero/full claims, rounding, full-width amounts, donations và ETH rejection. Stateful model kiểm payout conservation, immutable identities, no double release/inflation, no hidden handler failures, locked-vote isolation và existing escrow accounting/permissions. Terminal drain checks tránh campaign chỉ PASS vì chưa ai claim.

Kết quả với Foundry1.8.4/Solidity0.8.30/EVM Prague:

| Check | Evidence |
| --- | --- |
| Unit/fuzz P5-03 | **26 PASS**, gồm3 fuzz tests ×512 runs; các fault tests bao gồm nhiều incoming/outgoing modes và read-only funding observation |
| Stateful invariants | **6 predicates PASS**, cùng1 campaign256 runs/16.384 fuzz calls,0 handler reverts; có terminal full-release check mỗi run |
| ProjectToken regression | **30 PASS**, source và tests P5-02 không đổi |
| Existing contracts | **172 PASS /14 suites**, gồm escrow/Registry/review/staking; chạy lại do thêm dependency closure |
| Build / format | **PASS**; vault runtime3.841 bytes, dưới EIP-170 limit |

Targeted command: `forge test --match-contract 'ProjectVestingVault(Test|InvariantTest)' -vv`. Không chạy frontend/browser khi không có thay đổi UI. Raw local verification logs được giữ riêng, không copy Owner/recovery evidence vào docs.

Static review: **47 lint warnings** =44 existing +3 mới (hai timestamp comparisons, một event-after-external-call). Timestamp guards là yêu cầu vesting, dùng chain time và cần funding margin thực tế trước start. Event `Claimed` emit sau receipt checks; claim ghi released trước transfer (CEI), fund chỉ activate sau verified receipt, cả hai dùng chung nonReentrant guard và có callback tests. Không suppress warnings hoặc coi review này là external audit. Diagnostic all-workspace size failure của script DeployPhase3 cũ và intermittent global signature-cache read-only warning vẫn là giới hạn đã ghi ở [P5-02 notes](./PHASE5_P501_REVIEW_AND_P502.vi.md); không chạy lại diagnostic cũ hoặc sửa legacy scripts để che kết quả.

**P5-03: LOCAL PASS** theo scope vault/funding/claim backend này, không là financial security certification, hosted acceptance hoặc Phase5 PASS.

P5-04 có thể đọc getters cùng một block, phân biệt unfunded/expired-unfunded/before-cliff/releasable/completed; gửi `claim()` không cần approval và phải decode beneficiary immutable. Funding approval riêng chỉ cho exact `allocation`, không phải thao tác claim. Simulation/receipt/re-read phải xử lý người khác claim trước, RPC/chain/account mismatch và rejection/revert; không auto-retry hoặc auto-connect ví. Chưa có frontend integration, deployed manifest hoặc Sepolia authority; Portfolio Public v1.0 routes giữ nguyên, wallet UI không được publish từ task này.
