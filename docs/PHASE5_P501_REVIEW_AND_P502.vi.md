# Phase5 — P5-01 token review / P5-02 local implementation

**Ngày:** 05/11/2026. **Scope:** local ProjectToken implementation theo nhiệm vụ Owner, chưa commit/push/deploy. P5-01 **token boundary reviewed**; toàn bộ P5-01 vẫn **PARTIAL**, không coi vesting/governance/treasury/launch package đã được duyệt. Phase5 chưa PASS, chưa có Sepolia acceptance.

## P5-01: kết quả review và ranh giới

Đã đọc đủ `docs/PHASE5_ARCHITECTURE.vi.md`, `docs/ROADMAP.md` và `docs/PROJECT_STATUS.json` trong nhánh tài liệu `docs/portfolio-v1-phase5-roadmap`. Architecture draft được review có SHA256 `750efe7b3c67cf0869c681d3590564ac32179efb7657d1c8b340aeba170da6e3`. Những tài liệu chưa commit đó không được copy hoặc sửa trong worktree implementation này.

Không có contradiction bắt buộc đối với token component: constructor nhận initial holder; khi có factory được review sau này, factory có thể truyền địa chỉ của nó làm holder. Registry/project/Completed checks và duplicate launch thuộc orchestration, không được đưa vào token hoặc biến thành quyền trên escrow. Atomic launch, bytecode/gas feasibility và full package bindings vẫn deferred, chưa đáp ứng bởi một token deploy local.

Giữ voting checkpoints/delegation của draft từ P5-02 bằng OpenZeppelin `ERC20Votes`; extension không tự triển khai Governor, quyết định quorum/timing, cấp governance role hoặc quyền đối với escrow/review/reputation. Không dùng live balance làm historical voting proof. [OpenZeppelin ERC-20 API](https://docs.openzeppelin.com/contracts/5.x/api/token/erc20).

Defaults được chốt cho **token component**:

- Optional ERC-20, fixed supply do constructor caller chỉ định; mint đúng một lần toàn bộ supply tới holder khác0.
- Không external mint/burn, owner/admin, confiscation, transfer tax, blacklist, pause, proxy hoặc permit. Các transfers/allowances dùng nguyên OpenZeppelin.
- Không biết địa chỉ Registry/escrow, không gọi custody contracts và không tạo financial claim đối với funding/staking assets.
- Có checkpoints/delegation và inherited `delegateBySig`; đây là signature surface thật, không được gọi token là không có signature API. Không có wallet/UI integration hoặc blockchain transaction trong task này.

Review phần còn lại: separation escrow/token và read-only indexer phù hợp; vesting immutability, cliff catch-up, no-rescue surplus, voting liveness, treasury recipient/cap policy và atomic role handoff vẫn là đề xuất cần chốt/test ở milestone tương ứng. Không approve cả P5-01 hoặc original FULL Phase3/4 từ review token này.

## Contract và constructor

[ProjectToken.sol](../contracts/src/ProjectToken.sol) kế thừa OpenZeppelin `ERC20Votes`, dùng ERC20 constructor và EIP712 domain version `1`; không override transfer/vote accounting.

| Parameter | Ý nghĩa / bounds |
| --- | --- |
| `name_` | Tên token và EIP-712 domain; tối đa31 UTF-8 bytes theo OpenZeppelin5.7.0, không phải31 Unicode characters |
| `symbol_` | Symbol display; inherited ERC20 không thêm validation hoặc limit31 bytes |
| `initialSupply_` | Raw units với decimals18; `0..type(uint208).max`, không tự nhân `1e18` |
| `initialHolder_` | Khác0, nhận toàn bộ supply; EOA hoặc contract, không mặc định deployer |

Zero supply **được phép** theo behavior constructor; supply vẫn0 vĩnh viễn, không có mint để bổ sung sau. Supply vượt checkpoint cap revert `ERC20ExceededSafeSupply`; holder0 revert `ERC20InvalidReceiver`, kể cả supply0. Name quá31 bytes revert `ShortStrings.StringTooLong`. Đây là lựa chọn/bounds kỹ thuật, không phải phê duyệt production supply, tên hoặc token allocation.

`Transfer(0, holder, supply)` được emit khi mint. Transfer/approve/transferFrom giữ errors/events/allowances của OpenZeppelin, gồm infinite allowance và allowance rollback khi call revert. Không kỳ vọng `Approval` event ở mỗi allowance decrement của transferFrom.

## Dependency và reproducibility

Không có OpenZeppelin cài sẵn trong repository/worktrees khi bắt đầu. Đã vendor **26 Solidity source files cần thiết**, MIT license và source manifest, không chỉnh source upstream; không copy test/tooling không dùng. [SOURCE.json](../contracts/lib/openzeppelin-contracts/SOURCE.json) bind release **v5.7.0**, commit `cab19933c33c2ad1d4c7a84864a3601dddfd16f3`, archive/file SHA256. [Remapping](../contracts/remappings.txt) chỉ resolve namespace OpenZeppelin; existing source/permissions không sửa.

Compiler Solidity0.8.30, EVM Prague và Foundry1.8.4 như CI; build không cần tải dependency. Source/library review và tests không là external audit hoặc financial security certification. [Official release notes](https://github.com/OpenZeppelin/openzeppelin-contracts/releases/tag/v5.7.0) ghi rõ EIP712 name/version giới hạn31 bytes; không che thay đổi này.

## Ví dụ chỉ dùng trong local Solidity test

```solidity
// Fixture only: arbitrary example supply/metadata, not production tokenomics.
ProjectToken fixture = new ProjectToken(
    "Fixture Project", "FIX", 1_000_000 * 1e18, beneficiary
);
```

Đây là `new` trong Foundry EVM/test; không có script broadcast, private-key configuration hoặc Sepolia deployment command. Người cấp phát phải xác minh holder trước deployment: không có rescue/admin nếu chọn sai recipient, và ERC20 không kiểm recipient có nhận/release token đúng mục đích hay không. Không gửi ETH vào token; không có native-asset withdrawal flow.

## Security và P5-03 handoff

- Supply conservation được giữ sau transfers, allowances và delegation. Approval vẫn cho spender quyền chi tiêu theo ERC-20; không khuyến nghị unlimited allowance hoặc giả định approval có deadline. Token transfers không tự chứng minh project legitimacy, escrow completion hay ownership của project ID.
- Votes là opt-in, không tự delegate cho holder. Clock dùng block number; lịch vesting dùng Unix seconds ở milestone sau. `delegateBySig` bind domain name/version, chain, token address, nonce và expiry; không dùng lại như chữ ký cho tài chính/governance execution. Tests dùng synthetic Foundry fixture key, không đọc env, real wallet hoặc sign transaction.
- P5-03 nhận token qua ERC20 transfer, dùng raw18-decimal units và verify funded allocation; không mint trong vault, không thay funding asset của escrow. Holder contract được unit-test qua existing IERC20 interface. Chưa có vesting schedule hoặc token claim implementation.
- Locked-token voting policy phải được kiểm soát ở vault; token không có admin để ngăn một vault tự delegate. Token component hiện không tự cấp beneficiary voting power cho tokens chưa được claim.
- Factory launch bindings, token allocation economics, governance quorum/voting timings, treasury policy và actual schedules/addresses vẫn chưa chốt. Những mục này không được ngầm lấy từ fixture hoặc review này.
- Original G1/G7, recovery và `PROD-REPUTATION-001` vẫn giữ giới hạn hiện có. Local token checks không là LIVE PASS, không tự cho phép wallet transactions trên public production.

## Kiểm thử và trạng thái

Các lệnh cần dùng tại `contracts/`:

```bash
forge test --match-contract ProjectTokenTest -vv
forge test --no-match-contract ProjectTokenTest
forge build
forge fmt --check
```

Suite mới kiểm constructor/supply/events/errors, zero/cap/name bounds, transfers/allowances, absence of mint/admin, conservation fuzz, contract custody compatibility, legacy escrow independence và checkpoints/signature replay/domain. Existing Foundry suites được chạy thêm vì có dependency mới; không lặp frontend/browser suites không liên quan.

Kết quả local candidate (Foundry1.8.4, Solidity0.8.30):

| Check | Kết quả |
| --- | --- |
| ProjectToken suite | **30 PASS**, gồm3 fuzz tests ×512 runs |
| Existing contract regression | **172 PASS /14 suites**, không sửa test hoặc legacy source |
| `forge build` / `forge fmt --check` | **PASS** |
| Token ABI / size | Không mint/admin/burn/permit API; runtime **6.658 bytes**, initcode9.538 bytes; token size check PASS |
| New token/test lint | Không có warnings sau sửa snapshot test để đọc `vm.getBlockNumber()` |

**Warnings được giữ công khai:** build có44 lint warnings trong source cũ (timestamp, reentrancy/event ordering, typecast, implicit initialization và loop/revert). Extended `forge build --sizes` cho toàn workspace **FAIL** vì script cũ `DeployPhase3` runtime53.164 bytes; artifact baseline release cũng53.164 bytes và source script không đổi. Token-only size check PASS; không bỏ size guard hoặc sửa script để che kết quả. Một số lệnh có warning không ghi được global Foundry signature cache trong filesystem read-only; tests/build vẫn trả success và host configuration không bị sửa. Đây không phải báo cáo toàn repository warning-free hoặc security-certified.

**P5-02: PASS theo local token scope của task này**, sẵn sàng làm asset đầu vào cho thiết kế/implementation P5-03 sau review. Full launch package, P5-03–P5-10 và Phase5 PASS chưa được nghiệm thu. Portfolio tag/artifact/production, roadmap worktree và sealed recovery records được giữ nguyên; candidate chưa commit/push, chưa có CI trên commit mới hoặc Sepolia deployment.
