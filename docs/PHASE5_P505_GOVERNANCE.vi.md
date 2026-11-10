# P5-05 — Protocol voting local, chưa có quyền thực thi

**05/11/2026 · LOCAL PASS.** Nhánh `feature/phase5-governance`, worktree riêng, dựa chính xác checkpoint P5-02–P5-04 **`e05e545db15ea7386eb9425e4dd159d7c65f8475`**. Checkpoint có 69 files trong [Draft PR #6](https://github.com/tienmanh28/TrustLaunch/pull/6), base `main`; push/PR CI **6/6 PASS** tại lúc kiểm tra. Governance chưa commit/push hoặc tạo PR.

**Merge order:** review/merge checkpoint #6 trước; sau đó rebase/cherry-pick phần Governance riêng theo approved history và chạy impacted checks trên candidate mới. Không merge tự động, không sửa roadmap worktree hoặc v1.0.0. P5-01 vẫn chỉ được review từng phần; tài liệu này không phê duyệt toàn bộ architecture draft.

## Thiết kế và nguồn voting power

[`ProtocolGovernor`](../contracts/src/ProtocolGovernor.sol) dùng source OpenZeppelin **5.7.0**, commit `cab19933c33c2ad1d4c7a84864a3601dddfd16f3`. Archive SHA256 được đối chiếu với checkpoint. Chỉ thêm 16 source files thuộc import closure, không sửa source cũ; [SOURCE.json](../contracts/lib/openzeppelin-contracts/SOURCE.json) chứa provenance/hashes đầy đủ. [Pinned Governor source](https://github.com/OpenZeppelin/openzeppelin-contracts/blob/cab19933c33c2ad1d4c7a84864a3601dddfd16f3/contracts/governance/Governor.sol), [governance API tham khảo](https://docs.openzeppelin.com/contracts/5.x/api/governance).

| Module đã review | Cách dùng ở P5-05 |
| --- | --- |
| Governor | Proposal IDs/state/events, vote entry points và cancellation; khóa mọi execution path |
| GovernorVotes + IVotes/ERC20Votes | Snapshot power từ nguồn protocol được chọn rõ trong constructor; không dùng balance hiện hành |
| GovernorCountingSimple | Against / For / Abstain, một lần tính phiếu/voter/proposal |
| GovernorVotesQuorumFraction | Quorum theo historical total supply; phần chưa delegate vẫn nằm trong supply |
| GovernorSettings | Constructor-configurable delay/period/threshold; các setters kế thừa luôn bị từ chối qua `_checkGovernance` |
| TimelockController | Đã đọc constructor/roles từ cùng pinned archive, **chưa tích hợp hoặc deploy**; dành cho P5-06 |

Tách bốn miền: **ProjectToken utility**, **protocol voting power**, **escrow custody**, **vesting assets**. Test dùng [`GovernanceVotesFixture`](../contracts/test/fixtures/GovernanceVotesFixture.sol) riêng dưới `test/`; không thêm production voting token, economics hoặc tự bind mọi ProjectToken vào Governor. Test chứng minh holder có ProjectToken delegated votes vẫn có protocol voting weight bằng 0 nếu không có votes từ nguồn được Governor bind.

Production cần nguồn voting power độc lập được Owner duyệt. Khuyến nghị giữ explicit `IVotes` boundary và đánh giá một protocol voting asset riêng so với membership/non-transferable voting model; không tự dùng mọi project token làm protocol quyền. Distribution, transferability, eligibility, concentration và delegation liveness quyết định lựa chọn cuối. Constructor không chứng minh IVotes source tùy ý trung thực/non-upgradeable; source identity, code và upgrade authority cần review trước deployment.

## Parameters, clock và lifecycle

Constructor: `(IVotes protocolVotingAsset, uint48 votingDelay, uint32 votingPeriod, uint256 proposalThreshold, uint256 quorumNumerator)`. Yêu cầu source có code, explicit ERC-6372 default block clock, delay/period >0 và quorum numerator 1–100. Source validation chạy trước base initialization; không dựa vào fallback clock của GovernorVotes. Local fixture **1 block /20 blocks /threshold 0 /quorum 4%**, không là production defaults. Settings không thể đổi sau construction trong module này.

- `propose(targets, values, calldatas, description)` dùng IDs/validation/event thật của Governor. Empty/mismatched arrays, duplicate ID và insufficient past delegated threshold bị từ chối. Payload bất kỳ/batch chỉ là nội dung biểu quyết **không thực thi** ở P5-05; chưa là production target allowlist.
- ID bind arrays và description hash; không tự bao gồm chain/Governor address. Indexer phải dùng `(chainId, governor, proposalId)` làm identity, không dùng proposalId đơn độc.
- Proposal tại block `B`, delay `D`, period `P`: snapshot=`B+D`, deadline=`snapshot+P`; **Pending tới hết snapshot block**, Active từ snapshot+1 tới hết deadline. Timestamp warp không làm voting clock tiến; thay đổi delegation ngay trong snapshot block vẫn ảnh hưởng end-of-block snapshot.
- Threshold đọc votes tại `clock()-1`; voting đọc delegated votes tại snapshot đã nằm trong quá khứ. Transfer/delegation sau snapshot không tái sử dụng hoặc thay đổi weight cũ. Self-delegation và delegation dùng actual ERC20Votes source. Balance chưa delegate không tự thành voting power.
- Quorum=`floor(pastTotalSupply(snapshot)*numerator/100)`; **For + Abstain** phải đạt quorum; **For > Against** mới thắng. Against không góp quorum; tie/abstain-only thua. Tiny raw supply có thể làm quorum round xuống 0; đây là lý do phải review production supply/quorum/liveness, không claim fixture an toàn cho production.
- State: Pending → Active → Succeeded/Defeated; proposer chỉ cancel lúc Pending theo pinned implementation → Canceled. Không có Queued/Executed state khả dụng trong P5-05.
- Zero-power vote có thể được ghi nhận với weight 0 nhưng không thêm votes; vẫn bị chặn vote lần hai. Các direct/reason/params/signed vote paths dùng chung counting. ABI vẫn có EIP-712 signed-vote APIs; tests có invalid-signature và ERC-1271 synthetic attestation/nonce/duplicate checks, không tạo wallet signature hoặc private-key workflow.

Events thực dùng: `ProposalCreated`, `VoteCast`/`VoteCastWithParams`, `ProposalCanceled`; constructor có settings/quorum events. ABI kế thừa vẫn liệt kê `ProposalQueued`/`ProposalExecuted` nhưng module này không emit chúng. `proposalNeedsQueuing()` kế thừa trả false **không có nghĩa được execute**.

## On-chain security boundary

`queue`, `execute`, `relay`, internal `_queueOperations`/`_executeOperations` và mọi `onlyGovernance` path luôn revert `GovernanceExecutionDisabled`. Không có enable switch, upgradeability, admin/AccessControl role hoặc generic fallback. Successful vote không cấp quyền gọi target. Tests đi qua succeeded proposal, replay, batch, raw selector/value, internal-path harness và cả Governor caller identity; không dựa vào UI restrictions.

Không sửa supply rules, escrow/review/registry/staking hoặc vesting claim; không cấp role/allowance/ownership từ các module đó. Không có treasury, custody integration hoặc khả năng rescue/confiscate tài sản. Direct native ETH và safe NFT receiver calls bị từ chối. Forced ETH/unsafe NFT/ERC-20 transfers vẫn có thể đưa assets vào Governor và bị khóa; **không gửi tài sản vào voting module**.

## Verification local

Foundry **1.8.4**, Solidity **0.8.30**, EVM Prague, optimizer 200; settings repository giữ nguyên.

| Check | Kết quả |
| --- | --- |
| Governance unit | **26 PASS**: constructor/source/clock, proposal/events/errors, threshold, voting boundaries, snapshots/delegation, three choices, quorum/majority, duplicate và cancel |
| Governance fuzz | **6 PASS ×512 runs**: balances/distributions, quorum boundaries, delegation/snapshot, thresholds, arbitrary relay và batch denial |
| Governance security | **9 PASS**: no execution/relay/internal bypass, immutable settings, separate utility token, actual escrow/vesting isolation, role/custody denial, invalid signature/ERC-1271 và deposits |
| Tổng Governance | **41 PASS**, không skipped; final security report chạy lại sau khi sửa mutability của test harness, unit source giữ nguyên |
| Impacted contract regressions | **30 ProjectToken +26 Vault PASS**; **6 invariant predicates PASS**, 256 runs/16.384 calls/0 handler reverts |
| Build / format / size | **PASS**; Governor runtime **14.242 bytes**, initcode **17.288 bytes** |
| Compatibility | ABI/initcode/runtime template/immutable-reference groups của Token, Vault, escrow, Registry, staking, coordinator giống checkpoint byte-for-byte |

Commands từ `contracts/`: `forge test --match-contract 'ProtocolGovernor(Test|SecurityTest)' --json`, `forge test --match-contract 'ProjectTokenTest|ProjectVestingVault(Test|InvariantTest)' --json`, `forge fmt --check`, `forge build`, `forge build --skip test --skip script --sizes`. Không chạy lại frontend/browser vì mọi source frontend và contract artifacts mà bindings sử dụng đều không đổi. All-workspace script-size diagnostic cũ không được thay bằng lời khẳng định đã PASS; size check trên đây chỉ cho deployable sources, loại test/script.

Build còn **9 compiler unreachable-code warnings** trong inherited base paths do deny-all overrides, và **47 Foundry lint warnings cũ** đã được ghi ở P5-03. Không suppress warnings hoặc sửa upstream. Global signature-cache read-only warning là giới hạn môi trường, không ảnh hưởng test results. Các compiler/test failures trong vòng phát triển được sửa trước các completed PASS reports; không gán initial failed runs thành PASS. Local reports/hashes lưu ngoài public artifacts.

## P5-06 Timelock plan — chưa triển khai

1. Dùng thiết kế Governor/Timelock mới được review; không có cách bật execution trên P5-05 Governor đã khóa. Timelock constructor thực: `(minDelaySeconds, proposers[], executors[], admin)`. Minimum delay phải **>0**, dùng Unix seconds và giá trị production còn chờ Owner; không quy đổi 20 blocks thành delay thời gian.
2. Bootstrap atomic trong factory được review: tạo Timelock với arrays rỗng và temporary admin là factory → isolated Treasury → Governor bound đúng voting asset/Timelock/Treasury → grant **PROPOSER_ROLE, CANCELLER_ROLE, EXECUTOR_ROLE chỉ cho Governor** → factory renounce DEFAULT_ADMIN_ROLE → verify roles/bindings trước READY. Timelock giữ self-admin; không zero-address/open executor, EOA admin hoặc thêm proposer ngoài Governor. Constructor cấp canceller cùng proposer nếu dùng nonempty proposer array; role graph cuối phải được kiểm tra bất kể bootstrap path.
3. Treasury chỉ giữ tài sản prefund riêng; không escrow/staking/vault funds/credits/allowances. Target policy đề xuất immutable, đúng một operation/proposal, value0: chỉ `setGrantCap(rawAmount)` và `releaseGrant(recipient,rawAmount)` trên **đúng Treasury instance**. Asset, maximum cap và recipient allowlist phải được Owner duyệt; recipient không được là legacy/protected custody contract. Cap là per-call, không tự là ngân sách theo thời gian. Không generic call, approve, delegatecall, upgrade hoặc callbacks tới các miền custody.
4. Revalidate target/selector/canonical ABI length/argument bounds/value/batch length tại **mọi entry path**, gồm internal propose/queue/execute, không chỉ frontend hoặc propose. Reject Governor/Timelock/role/delay mutation và arbitrary relay; Timelock không có alternate proposer/executor để schedule trực tiếp. Queue phải bind exact target/value/calldata/predecessor/salt/description/proposal và Governor identity theo pinned GovernorTimelockControl. Read actual ETA → execute chỉ đúng operation sau delay; reject early/changed/replayed/canceled calls. Queued-cancel authorization/lifecycle cần review riêng, không tự thêm guardian wallet.
5. Mandatory P5-06 tests: role handover/no bootstrap remnants; direct `schedule`/`scheduleBatch` và `execute`/`executeBatch` bypass attempts; mixed/foreign targets, nested batch/relay/arbitrary calldata; treasury cap/recipient bounds; salt/predecessor mismatch, early/cancel/replay; role lockout và cancellation liveness. Không coi target/selector allowlist tương lai đã an toàn khi chưa có implementation + tests. Lockout sau immutable policy/handover có thể buộc redeploy, không thêm emergency admin để bỏ guard.

Deferred: production voting source/economics, quorum/threshold/timings, treasury asset/caps/recipients/budget, execution delay, cancel policy, bootstrap deployment design, indexer/UI/manifest và Sepolia acceptance. Chưa có live Governor/Timelock/roles/transactions.

**P5-05 LOCAL PASS**, sẵn sàng review và thiết kế P5-06. Phase 5 chưa PASS; Phase 3/4 vẫn PORTFOLIO SCOPE PASS / FULL PARTIAL, G1/G7/advanced recovery chưa giải quyết, **PROD-REPUTATION-001 OPEN**. Không là financial security certification. Dừng trước Governance commit/push, merge hoặc deployment.
