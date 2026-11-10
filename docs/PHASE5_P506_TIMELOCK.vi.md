# P5-06 — Restricted Timelock, isolated display sandbox

**05/11/2026 · LOCAL PASS.** P5-05 đã checkpoint local tại **`b1700e5ead62de6e05642ca01ab3ac38161ffffa`**, đúng 22 files theo inventory/hashes, không push/PR. P5-06 nằm riêng trên `feature/phase5-timelock`, base SHA đó; chưa commit/push. [PR #6](https://github.com/tienmanh28/TrustLaunch/pull/6) vẫn Draft/open, checkpoint P5-02–P5-04 `e05e545db15ea7386eb9425e4dd159d7c65f8475`, CI 6/6 PASS khi kiểm tra. Merge order vẫn #6 → P5-05 → P5-06 sau các review riêng; không merge tự động.

## Kiến trúc và authority

```mermaid
flowchart LR
    V[Dedicated test IVotes] -->|delegation and past votes| G[TimelockedProtocolGovernor]
    U[Proposer / voter / keeper] -->|propose / vote / queue / execute| G
    G -->|only proposer and executor| T[TimelockController]
    T -->|after minimum delay, value 0| C[SandboxGovernanceConfig]
    C -->|only setter| P[displayPageSize: 20 to 30]
```

Không có treasury hoặc kết nối escrow/contribution/milestone/refund/staking/vesting/token supply. Parameter chưa được bất kỳ frontend hoặc business logic hiện có sử dụng.

- [`TimelockedProtocolGovernor`](../contracts/src/TimelockedProtocolGovernor.sol) dùng lại module stack P5-05 qua pinned Governor/Settings/CountingSimple/Votes/QuorumFraction, thêm GovernorTimelockControl. Chỉ thêm inheritance glue và policy, không viết lại voting/counting. Không kế thừa rồi mở khóa [`ProtocolGovernor`](../contracts/src/ProtocolGovernor.sol); implementation voting-only cũ giữ nguyên byte-for-byte.
- [`SandboxGovernanceConfig`](../contracts/src/SandboxGovernanceConfig.sol): initial value **20**, range **1–100**, immutable authority là Timelock; duy nhất `setDisplayPageSize(uint256)` thay đổi state. Event `DisplayPageSizeChanged(previousValue,newValue)`. Không admin transfer, external-call helper, delegatecall, upgrade, approve hoặc withdrawal.
- [`SandboxGovernanceBootstrap`](../contracts/src/SandboxGovernanceBootstrap.sol): one-shot constructor, tạo package mới và hoàn tất role handover atomically; runtime chỉ có address getters. Không có production deployment script hoặc callable bootstrap/admin function.
- OpenZeppelin **5.7.0**, commit `cab19933c33c2ad1d4c7a84864a3601dddfd16f3`, archive hash được đối chiếu. Chỉ bổ sung import closure Timelock/AccessControl/holder interfaces, giữ nguyên source library cũ và cập nhật [provenance](../contracts/lib/openzeppelin-contracts/SOURCE.json). [Pinned GovernorTimelockControl](https://github.com/OpenZeppelin/openzeppelin-contracts/blob/cab19933c33c2ad1d4c7a84864a3601dddfd16f3/contracts/governance/extensions/GovernorTimelockControl.sol).

| Role / authority | Sau handover |
| --- | --- |
| Timelock PROPOSER_ROLE | Chỉ Governor của package |
| Timelock EXECUTOR_ROLE | Chỉ Governor; không address(0)/open executor |
| Timelock CANCELLER_ROLE | Chỉ Governor, public cancellation vẫn theo Pending-only policy bên dưới |
| Timelock DEFAULT_ADMIN_ROLE | Timelock tự giữ; bootstrap đã renounce, deployer/Governor không giữ |
| Sandbox setter authority | Chỉ đúng Timelock immutable |
| EOA / bootstrap | Không còn role/allowance/ownership quản trị package |

## Allowlist on-chain và lifecycle

Mỗi proposal executable phải có **đúng một action**, target đúng immutable sandbox address, value **0**, selector **`0x9d86e609` = `setDisplayPageSize(uint256)`**, calldata đúng **36 bytes**, argument trong **1–100**. Reject zero/foreign targets, Governor/Timelock self-targets, wrong selector, thiếu/thừa/trailing calldata, ETH, arrays mismatch và mọi multi-action batch, kể cả batch chỉ chứa các setters hợp lệ.

Policy được kiểm tại `_propose`, public queue/execute và internal queue/execute hooks. Hooks còn bind lại proposalId với exact payload/description; queue cần Succeeded; execute hook cần Executed flag được private core của Governor.execute set ngay trước hook. Public execute cần Queued và không nhận msg.value. Timelock kiểm operation ID/readiness/done theo source gốc. `relay`, settings/quorum mutation và updateTimelock luôn bị từ chối qua overrides/`_checkGovernance`, kể cả caller là Timelock. Không có đường Governor quản trị roles/delay của Timelock.

Config không cần proposal author làm caller trực tiếp. Keeper bất kỳ có thể trigger **Governor** queue/execute khi đủ state; Timelock chỉ thấy caller là Governor đã được cấp roles. Keeper không được schedule/execute/cancel trực tiếp trên Timelock.

Local fixture: voting delay **1 block**, period **20 blocks**, threshold **0**, quorum **4%**, Timelock delay **3600 seconds**. Đây không là approved production defaults. Snapshot/For-Against-Abstain/quorum/majority/delegation dùng semantics P5-05. Threshold 0 cho phép đề xuất từ zero-power account; test riêng threshold >0 xác minh unauthorized proposer bị chặn. Successful vote cần quorum và For > Against; voting clock là blocks, Timelock ETA là Unix seconds.

Flow: propose → Pending đến hết snapshot block → Active → vote → voting deadline kết thúc → Succeeded → queue exact batch-of-one → ETA → execute → config event/state và operation Done → proposal Executed. Không execute trước queue, trước ETA, khi thua/thiếu quorum hoặc lặp lại. Salt theo pinned GovernorTimelockControl (`bytes20(governor) ^ descriptionHash`), predecessor 0; callers không có API tùy ý thay chúng. Proposal IDs phải được dùng kèm chain+Governor identity.

**Cancellation:** giữ nguyên P5-05: chỉ original proposer khi **Pending**. Active/Queued không có quyền cancel mới. Canceled proposal không queue/repropose cùng ID; description mới tạo proposal/voting/ETA mới. Stock Timelock có thể cancel Waiting/Ready rồi schedule lại cùng operation với fresh delay nếu actor thực sự có roles; test riêng với contract actor chứng minh semantics này, **không phải role graph hoặc public cancel API của acceptance package**. Không giả lập Governor identity để tuyên bố package có queued-cancel flow.

## Bootstrap và chống role lockout

Constructor tạo Timelock với arrays rỗng, temporary admin là chính bootstrap contract → config bound Timelock → Governor bound token/Timelock/config → grant proposer/executor/canceller cho Governor → **verify bindings và roles trước renounce** → renounce bootstrap admin → verify post-handover → `SandboxGovernanceReady`.

Config phải được tạo trước Governor để bind immutable target, khác thứ tự minh họa có Governor trước config; toàn bộ atomic nên không có khoảng thời gian deployer được quyền setter. Bất kỳ lỗi nào revert toàn bộ package, không để partial handover. Fresh controller chỉ được tạo/grant theo code trên, không nhận controller cũ có role holders không biết. AccessControl không enumerable: verification dựa vào fresh canonical deployment và chính xác các grants, không chỉ kiểm vài actors trên một controller tùy ý.

Test negative cho thấy renounce admin **trước** khi grant trên standalone controller thực sự làm mất khả năng bootstrap; package đúng grant/verify trước và vẫn thực thi sau handover. Sau cùng không có admin EOA để sửa lỗi. Target policy, source/bindings và delay được freeze; nếu deploy sai/liveness thất bại phải review package mới, không tự thêm emergency authority. Production liveness/parameter/source review vẫn bắt buộc.

## Local verification

Foundry **1.8.4**, Solidity **0.8.30**, EVM Prague, optimizer 200; không đổi Foundry settings. Tests: [lifecycle](../contracts/test/TimelockedProtocolGovernor.t.sol), [security](../contracts/test/TimelockedProtocolGovernor.security.t.sol), [stock cancellation semantics](../contracts/test/TimelockCancellationSemantics.t.sol).

| Check | Kết quả |
| --- | --- |
| Lifecycle/bootstrap/clock/threshold/cancel | **11 unit +1 fuzz PASS** |
| Allowlist/roles/escrow/vesting/allowances/internal hooks | **10 security +5 fuzz PASS** |
| Stock cancel/reschedule semantics | **1 PASS**, isolated fixture |
| Tổng P5-06 | **28 PASS**, 6 fuzz tests ×512 runs, không skipped |
| Fresh P5-05 execution-guard regression | **4 PASS**: queue/execute/relay/internal denial, settings lock và custody isolation |
| Reused unchanged evidence | P5-05 **41 PASS**, Token **30**, Vault **26**, **6 invariant predicates**; source và ABI/runtime/initcode unchanged nên không rerun unrelated suites |
| Build / format / deployable size / diff check | PASS; Governor runtime **17.725 bytes**, initcode **21.324**; bootstrap runtime **258**, initcode **33.707**; config runtime **489**, initcode **690** |

E2E trace thực xác minh page size **20→30**, votes **600 For /300 Against /100 Abstain**, quorum40 (tất cả token amounts nhân 1e18), snapshot block **102**, deadline **122**, ETA **1003600**; ETA−1 revert, đúng ETA execute và đúng một setter event, proposal/operation final states, repeat bị chặn. Local operation ID: `0x0013d673933dad1ca66e100ccb3594d05c1d3ef6056afdc6dfd61addd79c40d3`. Không là transaction hash/receipt trên Sepolia. Raw trace, JSON results, inventory và candidate hashes được giữ ngoài public artifact.

Commands từ `contracts/`: `forge test --match-contract 'TimelockedProtocolGovernor(Test|SecurityTest)|TimelockCancellationSemanticsTest' --json`, focused P5-05 guard tests, `forge fmt --check`, `forge build`, `forge build --skip test --skip script --sizes`. Trace chỉ chạy lại một E2E case để lưu exact local observations. Không chạy frontend/browser: không có source UI thay đổi, Token/Vault profiles dùng bởi bindings giữ nguyên. Bảy existing contracts có ABI/runtime/initcode byte-exact; riêng compiler AST IDs/group ordering của immutable mapping Governor thay đổi với input mới, canonical offset groups không đổi.

Build còn **10 compiler unreachable-code warnings** từ deliberately disabled inherited admin/execution paths và **54 Foundry lint warnings**:47 cũ +7 mới. Warnings mới gồm selector truncation có chủ đích sau strict length check; final ready event sau verified constructor calls; bốn static role reads trong loop cố định3 roles và revert trong loop đó. Fresh pinned Timelock/read-only role calls không gọi attacker hooks; constructor chưa có callable runtime, mọi lỗi rollback. Không suppress warning. Global signature-cache read-only warning không làm tests fail. Full-workspace legacy script size diagnostic không được coi là đã sửa bởi deployable-source size check này.

## Giới hạn và P5-07/P5-08

- Chỉ sandbox không tài chính, không treasury governance, không financial security certification hoặc Phase5 PASS. Không nhận custody permissions từ escrow/registry/staking/vesting/token. Forced ETH hoặc ERC-20 vào Timelock/Governor vẫn có thể bị khóa; không gửi tài sản vào package. Production IVotes identity/economics/distribution, timing/quorum/threshold, roles/cancellation/liveness, treasury và security review đều chưa được duyệt. Không có Sepolia deployment/live signature/broadcast.
- **P5-07 indexer:** actual exported ABI, chain/Governor/Timelock/config/source addresses, deployment blocks/code hashes và verified role graph; replay ProposalCreated/VoteCast/ProposalQueued/ProposalExecuted/ProposalCanceled, CallScheduled/CallSalt/CallExecuted/Cancelled và config events. Bind proposalId với exact action/description/salt/predecessor/operationId; canonical block+tx+logIndex, reorg rollback, integer-safe serialization, current ETA/operation/state readback. Stock Timelock event không tự chứng minh proposal approved hoặc target policy hợp lệ.
- **P5-08 UI:** chỉ explicit Full DApp development, không đổi Portfolio Public; decoded single operation/range/value0, block voting deadlines và second-based ETA riêng, simulation/user confirmation/receipt+event+source-state verification, rejection/pending/reorg/account-chain changes. Không có cancel CTA cho Queued trong policy hiện tại. Không auto-execute/resubmit và không mô tả config này là setting đang áp dụng cho TrustLaunch website.

Main/v1.0.0, PR#6, P5-05 Governor, roadmap, seal94/33finalized/A-B-C-r2 và original untracked files giữ nguyên. **PROD-REPUTATION-001 OPEN**, FULL Phase3/4/G1/G7/recovery chưa hoàn thành. **P5-06 LOCAL PASS**; dừng trước P5-06 commit/push, merge/deployment hoặc LIVE transactions.
