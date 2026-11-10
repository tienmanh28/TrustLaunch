# Phase 5 — P5-01: Thiết kế hệ thống

**Ngày:** 05/11/2026. **Trạng thái:** DESIGN DRAFT — READY FOR OWNER REVIEW; chưa nghiệm thu P5-01, chưa triển khai P5-02–P5-10. Tài liệu cụ thể hóa chuỗi công việc Owner đưa ra; không cấp quyền deploy, kết nối ví, ký hoặc broadcast. [Trạng thái dự án](./PROJECT_STATUS.json), [roadmap](./ROADMAP.md) và [backlog FULL Phase3/4](./PORTFOLIO_V1_CLOSURE_AND_PHASE5.vi.md) vẫn áp dụng.

## 1. Mục tiêu và baseline

Phase5 bổ sung **optional ERC-20 Project Token → vesting → claim → limited governance → timelock**, có read model và frontend riêng. Token không thay thế funding asset, contribution receipt, reviewer stake hoặc reputation; không tạo quyền claim escrow/refund, quyền duyệt milestone hay cam kết giá trị/lợi nhuận.

Baseline được giữ: Portfolio v1.0 RELEASED, tag `v1.0.0` tại `4f451b64569ed055a878a10e2124e6a27ae70d0c`; Phase1/2 PASS, Phase3/4 **PORTFOLIO SCOPE PASS / FULL PARTIAL**. Không sửa `ProjectRegistry`, `MilestoneEscrow`, `ReviewerStaking`, `ReviewCoordinator`, ABI/deployment cũ hoặc sealed recovery records. Seal94, 33 finalized records, A/B/C-r2 và original G1/G7 BLOCKED không bị chuyển thành PASS bởi Phase5.

Qua source baseline, chưa có Phase5 token/vesting/Governor/Timelock implementation. Stack hiện có: Solidity0.8.30/Foundry, React/TypeScript/viem, Bun/SQLite indexer và Playwright. Các assessment cũ trong [protocol design](./PROTOCOL_DESIGN.md) là lịch sử; mô tả Phase5 ở tài liệu này là đề xuất, không phải mô tả chức năng đang chạy.

## 2. Chuỗi P5-01 → P5-10 và bằng chứng cần có

| Bước | Deliverable | Điều kiện nghiệm thu riêng | Hiện tại |
| --- | --- | --- | --- |
| P5-01 Thiết kế hệ thống | Boundaries, asset/role model, interfaces, invariants, threat model và dependency plan | Owner/Tech Lead review; các quyết định mục11 được chốt trong design record | DESIGN DRAFT |
| P5-02 ERC-20 Project Token | Fixed-supply token, checkpoints/delegation và launch bindings | ERC-20 behavior, fixed supply, duplicate/unauthorized launch, domain/clock tests; không mint thêm | PLANNED |
| P5-03 Vesting Contract | Immutable funded allocations, linear/cliff schedules | Boundary math, funding conservation, immutable beneficiary/schedule và reentrancy tests | PLANNED |
| P5-04 Token Claim | Read/claim adapter và receipt/state reconciliation | Đúng beneficiary; zero/double claim, reject/revert/reload; không dùng approval hoặc claim quyền escrow | PLANNED |
| P5-05 Governance / Voting | Checkpoint votes, proposal policy và limited treasury target | Delegation/snapshot, threshold/quorum/counting, duplicate vote, malicious target/calldata tests | PLANNED |
| P5-06 Timelock | Queue/execute/cancel, exact operation identity và role handoff | Early/duplicate/unauthorized execution bị chặn; không còn bootstrap admin hoặc direct treasury bypass | PLANNED |
| P5-07 Backend / Indexer | Rebuildable projection, read-only API/snapshot và metadata hashes | Replay/reorg/conflict tests; RPC fallback và stale-state handling; không có signer/service custody | PLANNED |
| P5-08 Frontend | Vesting/claim và proposal lifecycle trong Full DApp development | Public boundary regression, wrong chain/account, exact call preview, receipt/deep-link/mobile tests | PLANNED |
| P5-09 Security & Testing | Integrated threat review, unit/fuzz/invariant/Anvil/browser/CI evidence | Exact candidate CI PASS; findings phân loại và xử lý theo scope; không fake on-chain acceptance | PLANNED |
| P5-10 Sepolia Acceptance | Manifest, receipts, actual browser/RPC evidence và closure matrix | Deployment/signing được duyệt riêng; exact build, role checks, successful và negative scenarios có evidence; Owner acceptance | NOT AUTHORIZED / NOT RUN |

P5-02 phải có voting checkpoints/clock từ đầu để không phải thay token ở P5-05. P5-05 chỉ đóng integration sau P5-06; browser integration của P5-04 được hoàn tất ở P5-08. Threat model và tests thực hiện từ từng bước; P5-09 là review tích hợp, không phải lần kiểm tra bảo mật đầu tiên. **PHASE5 PASS chỉ được ghi sau P5-01–P5-10 đủ evidence và Owner chấp nhận; sơ đồ kế hoạch không phải kết quả nghiệm thu.**

## 3. Kiến trúc và trust boundaries

```mermaid
flowchart TD
    REG[Existing ProjectRegistry and completed escrow] -->|identity and completion reads only| FACT[P5LaunchFactory - proposed]
    FACT --> TOK[ProjectToken - fixed supply and vote checkpoints]
    FACT --> VEST[ProjectVestingVaults - immutable allocations]
    FACT --> TRE[P5Treasury - separate opt-in research grant pool]
    VEST -->|claim to fixed beneficiary| BEN[Beneficiary]
    TOK -->|historical delegated votes| GOV[ProjectGovernor - bounded targets]
    GOV -->|queue approved operation| TIME[TimelockController]
    TIME -->|allowed treasury calls only| TRE
    TRE -->|pre-funded grant assets only| REC[Grant recipient]
    VEST --> IDX[Read-only event indexer]
    GOV --> IDX
    TIME --> IDX
    TRE --> IDX
    IDX --> UI[Full DApp development frontend]
    RPC[Direct RPC - authoritative state] --> UI
    PUB[Portfolio Public v1.0 - unchanged]
```

Tên contract/module mới trong sơ đồ là **đề xuất**. Frontend/indexer không có quyền settlement. Factory chỉ đọc bindings Phase1/2; không gọi funding/review/payout/refund. Phase3/4 không phải nguồn voting weight, slashing, reputation hoặc recovery authority cho Phase5.

**Gov surface tối thiểu đề xuất:** một treasury Sepolia opt-in cho research grants, có test assets nạp riêng và cap được mô tả ở mục7. Đây là target mới có trạng thái thật để kiểm chứng governance; không gắn project token của một dự án vào quyền quản trị toàn bộ protocol. Chưa có mutable shared protocol parameters hợp lệ trong escrow cũ; không thêm admin/setter vào core để tạo việc cho governance. Nếu không chọn được treasury/use case thật, P5-05/06 giữ DESIGN ONLY; không tuyên bố đã có DAO/governance acceptance.

### Interface sketch — chưa có ABI triển khai

| Module đề xuất | Read / write surface và evidence |
| --- | --- |
| P5LaunchFactory | `launch(projectId, LaunchConfig)` creator-only; đọc `packageFor(projectId)`; config bind supply/distribution/schedules/governance/recipient set và plan hash; `LaunchReady` chỉ emit sau funding/role guards |
| ProjectToken | ERC-20 reads/transfers/allowance, IVotes delegation/past-vote checkpoints và clock; không external mint; `Transfer`/delegation events theo exact implementation |
| ProjectVestingVault | `asset`, `beneficiary`, `allocation`, `start`, `cliff`, `end`, `released`, `vested(t)`, `claimable`, `claim()`; proposed `Claimed(caller, beneficiary, amount, cumulativeReleased)` |
| ProjectGovernor / Timelock | Dùng propose/vote/state/queue/execute/cancel, proposal/operation identifiers và events từ dependency đã pin; không tự tạo ABI phỏng đoán để dùng như deployed interface |
| P5Treasury | Đọc `asset`, `grantCap`, `maxGrantCap`, approved recipients; writes `setGrantCap`, `releaseGrant`; proposed cap-update/grant events bind recipient/raw amount |

Factory/module address binding và event fields được freeze cùng implementation spec sau review. Các signature sketch này chưa được compile/test và không được dùng để build production calldata.

## 4. P5-02 — Token, identity và launch

- Optional một token package cho một project binding `(chainId, registry, projectId)`. Factory kiểm tra Registry đã được cấu hình đúng, project tồn tại, caller là creator và escrow ở Completed trước khi launch; mapping riêng chống duplicate. ABI/state semantics phải đối chiếu source và manifest trước implementation. Không sửa Registry để lưu token address.
- Đề xuất fixed supply `S`, decimals18, mint đúng một lần tại construction vào launch factory. Không external mint/burn, transfer tax, rebase, blacklist, proxy, bridge, exchange/listing hoặc staking/reputation coupling. Funding mUSDC decimals6 vẫn là asset khác; UI dùng raw integers/BigInt và decimals đúng từng token.
- Launch trong một transaction atomic: validate full distribution plan → deploy token/vaults/governance package → chuyển đúng liquid allocations và vault allocations → kiểm tra balances/bindings/roles → emit ready event. Revert toàn bộ khi một bước lỗi; không có package READY thiếu funding hoặc còn factory token balance. P5-02 có thể được kiểm local với distribution fixtures; final package integration đợi P5-03/06/09.
- Distribution phải thỏa `S = sum(liquid allocations) + sum(vesting allocations)`; mỗi allocation có địa chỉ và mục đích được duyệt. Phần treasury nếu dùng chính ProjectToken là một allocation riêng trong tổng này. Không lấy token hoặc allowance từ escrow/staking/contributor.
- Dùng voting checkpoints/delegation từ đầu, tham khảo `ERC20Votes`/IVotes; không dùng live `balanceOf` làm voting weight. Chọn block-number clock đồng nhất token/Governor; lịch vesting và timelock dùng Unix seconds, không tự quy đổi một block thành số giây cố định. [ERC-5805](https://eips.ethereum.org/EIPS/eip-5805), [ERC-6372](https://eips.ethereum.org/EIPS/eip-6372).
- Không thêm permit, relayer hoặc signed-vote UX vào MVP. Nếu token/Governor kế thừa `delegateBySig` hoặc signature voting, phải ghi nhận toàn bộ ABI và kiểm tra domain/chain/address, nonce, expiry theo API; không tuyên bố bề mặt signature không tồn tại. Lần thiết kế này không tạo hoặc ký permit nào.

[ERC-20](https://eips.ethereum.org/EIPS/eip-20) định nghĩa transfer/allowance/events, không định nghĩa tokenomics, giá trị hoặc quyền tài chính của TrustLaunch. Use case, tên/symbol, supply và allocation vẫn cần Owner chốt.

## 5. P5-03/04 — Vesting và claim

Mỗi vault giữ **một token, một beneficiary cố định, một allocation `A`** đã funded; non-upgradeable, non-revocable, không admin rescue hay quyền thay beneficiary/schedule. Không thêm delegation từ vault: unclaimed tokens không tạo voting power cho beneficiary. Token claim không phải claim escrow hoặc refund.

Điều kiện schedule: `A > 0`, địa chỉ khác0, `start <= cliff < end`, `end > start`, bounds kiểm tra trước timestamp arithmetic. **Cliff catch-up** được chọn làm đề xuất: trước cliff không claim; tại cliff phần vested tính từ start, không bắt đầu linear lại từ cliff.

```text
V(t) = 0                                      nếu t < cliff
V(t) = floor(A * (t - start) / (end - start))   nếu cliff <= t < end
V(t) = A                                      nếu t >= end
claimable(t) = V(t) - released
```

Implementation phải dùng phép mul/div không tràn với documented supply bounds và kiểm thử rounding. Tại end toàn bộ dust còn lại claim được.

`claim()` có thể do bất kỳ caller kích hoạt nhưng chỉ chuyển tới beneficiary immutable. Zero claimable trả lỗi rõ ràng; update accounting trước safe token transfer, reentrancy guard và rollback toàn bộ khi transfer lỗi. Không allowance, không destination parameter, không auto-claim khi mount/refresh. UI đọc lại state sau receipt/reload.

Invariants: `0 <= released <= V(t) <= A`; `released + vaultTokenBalance >= A` sau funding; tổng funded/released/remaining khớp allocation. Direct top-ups không tăng `A`, không thay schedule, không tạo quyền claim bổ sung. ERC-20 có thể bị chuyển thẳng vào vault nên không thể hứa chặn mọi top-up; surplus bị khóa theo MVP không-rescue và phải được cảnh báo trước chuyển. Tests bao gồm unsolicited transfer, malicious/mock token failure và caller front-running nhưng không đổi recipient.

Không dùng nguyên trạng OpenZeppelin `VestingWallet` rồi gọi là immutable fixed allocation: implementation đó cho ownership transfer và có semantics balance/top-up khác thiết kế này. Cần review wrapper/module lựa chọn hoặc implementation vault tối thiểu cùng fuzz/invariants; không suy ra contract mới đã được audit từ việc tham khảo thư viện. [OpenZeppelin Finance](https://docs.openzeppelin.com/contracts/5.x/api/finance).

## 6. P5-05 — Voting model và lifecycle

Đề xuất một Governor cho mỗi isolated token/treasury package, không là protocol-wide admin. Voting weight dùng delegated past votes tại proposal snapshot; transfer/claim/delegate sau snapshot không tạo phiếu mới cho proposal đó. Chưa claim snapshot giải quyết whale control, multi-block borrowing hoặc Sybil.

`Pending → Active → Succeeded/Defeated → Queued → Executed`, kèm Canceled theo cancellation policy được review. Against/For/Abstain, một phiếu/địa chỉ/proposal; đề xuất counting For+Abstain đạt quorum và For > Against mới thắng. Voting delay ít nhất1 block, voting period/threshold/quorum dương; số cụ thể không lấy fixture nhanh làm thông số production. Checkpoint/quorum semantics đối chiếu thư viện đã pin. [OpenZeppelin Governor guide](https://docs.openzeppelin.com/contracts/5.x/governance).

**Liveness bắt buộc:** quorum tính từ historical total supply, bao gồm tokens còn khóa/treasury; các địa chỉ đó không tự có votes. Distribution và delegation phải chứng minh có đủ voting power đạt threshold/quorum mà không nhờ quyền delegate token chưa vested. Nếu không đủ, chưa được deploy package; không âm thầm đổi sang circulating-supply quorum hoặc mở locked-token voting để ép PASS.

Proposal commit toàn bộ target, value, calldata và description hash. UI hiển thị decoded operation, asset/recipient/amount, parameter before/after, snapshot và deadlines; metadata chỉ là nội dung ngoài chain có integrity hash, không là quyền thực thi.

## 7. P5-06 — Timelock và quyền governance giới hạn

| Thành phần / actor | Quyền đề xuất | Quyền bị loại khỏi Phase5 |
| --- | --- | --- |
| Project creator / launch factory | Khởi tạo package theo distribution đã duyệt; bind project | Mint thêm, lấy escrow funds, sửa allocation/beneficiary sau launch |
| Beneficiary / caller | Trigger release tới fixed beneficiary; beneficiary giữ tokens đã claim | Claim thay recipient, rút unvested hoặc sửa deadline |
| Token holder / delegate | Propose/vote theo snapshot, threshold và counting | Quyết định milestone, sửa reputation, waive G1/G7 |
| Governor | Validate đúng một bounded operation/proposal và schedule qua timelock | Arbitrary call/delegatecall, upgrade, tự thêm targets/selectors |
| Timelock | Thực thi exact queued operation sau delay | Early execute, dùng admin EOA để bỏ vote/delay |
| P5Treasury | Nhận riêng test funds; release grant/set cap chỉ từ timelock | Gọi escrow, arbitrary external execution, token approvals hoặc custody funding/staking |
| Backend/indexer | Replay/serve cached reads và hash metadata | Ký vote/claim, giữ keys hoặc quyết định chain state |

Target policy MVP immutable: chỉ `P5Treasury.setGrantCap(rawAmount)` và `P5Treasury.releaseGrant(recipient, rawAmount)`, một operation/proposal, native value0. Treasury có immutable supported asset và immutable maximum cap; cap >0, không vượt maximum; mỗi release không vượt active cap hoặc prefunded available balance. Cap là **per-call**, không được mô tả là tổng ngân sách/time limit; tổng outflow vẫn bị chặn bởi treasury funds. Không generic call, approve, upgrade hoặc payout/refund proxy. Tham số/governance settings ngoài surface này giữ cố định cho MVP.

Owner phải duyệt asset/recipient policy, grants use case, caps và loss/trust assumptions trước chọn thiết kế này. Treasury khởi tạo không có contributor liability, không nhận escrow credit/allowance; donation không tạo refund claim. Không chuyển funds thật trong Phase5 demo.

Recipient policy đề xuất là immutable allowlist từ manifest đã review; reject zero, treasury/governance/vault/factory và mọi legacy contract address được bảo vệ. Không cho một grant gửi token trực tiếp vào escrow/staking rồi claim rằng không thay balances vì không gọi setter. Không có proposal để thêm recipients tùy ý; đổi recipient set cần design version mới. Allowlist/bindings phải được đối chiếu deployed code và reviewed identity, không suy luận EOA an toàn chỉ từ `code.length == 0`.

Timelock dùng Unix seconds, `minDelay > 0`; proposer/canceller chỉ Governor, executor chỉ Governor trong MVP. Timelock giữ self-admin; factory/deployer phải bỏ hết bootstrap roles trước package READY. Không cấp proposer/executor cho zero-address hoặc EOA. Proposal không được target Timelock, Governor, token, vault, legacy contracts hoặc cho phép role/delay changes; mọi entry path propose/queue/execute/relay phải giữ policy. Thay minDelay/target policy là design version mới, không hotfix qua một proposal không được review. Governor cancellation policy phải có tests theo từng state, không thêm emergency wallet chưa được duyệt.

Bootstrap để tránh circular bindings: factory deploy token/vaults → Timelock với temporary admin là factory → Treasury bound Timelock → Governor bound token/Timelock/Treasury → cấp proposer/canceller/executor đúng Governor → bỏ factory admin → fund allocations và verify toàn bộ package. Toàn bộ một atomic launch; không có interval on-chain để EOA nhận rồi quên bỏ roles. Thứ tự triển khai/code size/gas bounds cần integration tests, chưa được coi là đã khả thi chỉ từ sơ đồ.

Queue bind exact target/value/calldata/predecessor/salt/description/proposal hash theo implementation đã pin; ETA đọc từ timelock, không chỉ UI countdown. Execute trước ETA, operation sai, canceled hoặc đã executed phải thất bại. Verify actual roles/events sau handoff; chỉ đếm deployment receipt không đủ. [OpenZeppelin governance API](https://docs.openzeppelin.com/contracts/5.x/api/governance).

## 8. P5-07 — Backend/indexer và data integrity

Mở rộng kiến trúc Bun/SQLite hiện có khi bắt đầu implementation, không dựng dịch vụ ngoài hoặc self-hosted signer mới. Proposed entities: launch binding, token allocations, vesting release, proposal/vote, timelock operation, treasury cap/grant. Dùng canonical events và ABI thật được export sau compile; event names/fields mới được chốt cùng interfaces, không fabricate logs.

Record bind `(chainId, contract, transactionHash, logIndex, blockNumber, blockHash)`. Cursor/record writes atomic; duplicate cùng key khác nội dung phải fail; verify canonical block hashes, rebuild từ deployment block khi reorg theo documented policy. Tests kiểm replay determinism, reorg, range limits, partial RPC failures và stale projection. API chỉ đọc, không key/private RPC credential trong frontend.

Manifest gồm chain, addresses, deployment blocks, runtime/ABI hashes, library version/hash, schedule/allocations, clock mode, governance params và role handoff; không private keys. RPC là nguồn tài chính/permissions/claimable/proposal state/timelock readiness hiện hành; indexer chỉ discovery/history. Cache có cutoff/as-of; RPC thiếu/sai chain/mismatched manifest thì disabled actions, không thay bằng mock PASS. Hai RPC parity hỗ trợ quan sát chain, **không** hoàn thành original G1 independent acquisition provenance.

## 9. P5-08 — Frontend presentation

- Portfolio Public v1.0 tiếp tục dùng `dist` và approved routes; không thêm claim/governance/wallet CTA vào public build. Mọi UI Phase5 transaction chỉ trong explicit Full DApp development/test target `dist-full`, route allowlist riêng, chưa publish. Missing/invalid presentation phải fail closed; already-authorized provider không được làm public mode phát wallet requests.
- Proposed Full DApp modules: token identity/allocation; vesting timeline với start/cliff/end/released/claimable; delegation + proposal list/detail/vote/queue/execute. Tên routes chốt ở P5-08; chưa thêm vào router hiện hành. Hiển thị raw/decimal-safe amount, chain/address, exact operation, UTC/ICT deadlines và index freshness.
- Reads không prompt ví; writes chỉ sau user action, exact account/chain/state, simulation và confirmation preview. Rejected/reverted/pending receipts, account/chain switch, deep-link/F5 và mobile phải có regression. Không auto-resubmit khi receipt chưa rõ hoặc tự execute khi ETA tới.
- `PROD-REPUTATION-001` vẫn OPEN. Không bypass domain protection hoặc dùng public production domain cho wallet acceptance trong lúc warning chưa được xử lý/xác minh. P5-10 cần approved, safety-reviewed origin/environment riêng nếu domain gate vẫn mở; local fixtures không thay actual browser acceptance.

## 10. P5-09/10 — Threat model và acceptance evidence

| Threat / invariant | Verification cần có |
| --- | --- |
| Supply/allocation drift, incomplete launch | Fixed supply và distribution invariants; atomic failure; no residual factory/admin privileges |
| Cliff/rounding/overflow/double claim | Fuzz start/cliff/end ±1, extreme bounded amounts, dust-at-end, repeated/permuted claims |
| Reentrancy/unsafe transfer/surplus | Fault-token fixtures, revert rollback, unsolicited tokens; no change to `A` or beneficiary |
| Vote transfer/reuse, wrong clock/quorum | Historical checkpoints, delegation/transfer around snapshot, duplicate vote, chain/domain/nonce tests where applicable, voting liveness |
| Arbitrary governance/role bypass | Reject bad targets/selectors/value/batches/relay, foreign package treasury, direct Treasury access and legacy calls; exact role graph |
| Timelock mismatch/replay/early execute | Hash/ETA/predecessor/salt binding, cancel paths, twice execute, bootstrap role removal |
| Reorg/cache/metadata/provider mismatch | Deterministic replay, canonical blocks, explicit stale state and RPC fallback; hash/chain/address checks |
| Public financial exposure / regressions | Public artifact/router/provider guard tests + existing escrow/staking/Full DApp tests appropriate to changes; no contracts rewrite to make tests green |

P5-09 runs meaningful targeted tests before required integrated Foundry/frontend/indexer/browser/CI checks on the final candidate. Record exact SHA, tool/dependency versions, scope and actual results; do not pre-fill test counts or PASS.

P5-10 bắt đầu chỉ khi build/CI, manifest, parameters, budgets, roles và safety-reviewed browser origin đã được Owner chấp thuận cho các thao tác cụ thể. Fresh guards và Owner signing/deployment approval tách khỏi design approval; không dùng lại recovery A/B/C-r2/permit hoặc authority đã hết hạn. Chọn fresh isolated Sepolia project/test assets, không đổi sealed legacy scenarios để lấy evidence mới.

Acceptance matrix phải có receipts, runtime/binding/role verification, actual vesting/claim state, actual vote→queue→delay→execute treasury change, rejected unauthorized/early paths bằng read-only simulation khi phù hợp, browser reload và consistent block observations từ independent RPCs. Browser mock, Anvil fixture, CI và HTTP200 không được gắn nhãn LIVE PASS. Không phải mọi negative test đều cần tốn gas broadcast. Phase5 PASS phụ thuộc toàn bộ agreed criteria/evidence và Owner closure; không tự đóng FULL Phase3/4.

## 11. Quyết định cần chốt trước implementation

| Decision | Đề xuất / đầu vào còn thiếu |
| --- | --- |
| TOKEN-01 | Use case optional research-grant voting; tên/symbol, fixed supply, decimals18 và allocation/beneficiaries cụ thể cần Owner duyệt; không tự đặt percentages |
| VEST-01 | Fixed beneficiary/allocation, non-revocable, cliff catch-up; phải duyệt từng start/cliff/end và chấp nhận surplus không có rescue |
| GOV-01 | Isolated, opt-in research treasury; supported mock asset, source of funds, max/initial cap và recipient policy chưa chốt; không tạo global protocol quyền từ project token |
| GOV-02 | Block clock; positive threshold/quorum/voting delay/period và Timelock seconds; cần distribution/delegation liveness proof, không dùng default fixture numbers làm security policy |
| DEP-01 | Ưu tiên đánh giá OpenZeppelin5.x voting/Governor/Timelock thay vì viết lại; implementation step phải pin exact reviewed release/commit, license và source hash, kiểm Solidity0.8.30/Foundry compatibility; hiện chưa thêm dependency |
| DEP-02 | Atomic launch qua một factory là logical requirement, chưa chứng minh bytecode/initcode/gas fit. Spike compile/code-size trước implementation freeze; nếu cần module deployers hoặc deterministic predeploy, giữ atomic final binding/funding/role verification và review lại bootstrap threat model, không bỏ guards để chạy được |
| LIVE-01 | Chưa có approved Phase5 Sepolia manifest, budgets, actor addresses hoặc wallet-origin acceptance plan; cần quyết định riêng trước P5-10, không phải blocker để review design |

Phần đọc nguồn tiêu chuẩn chỉ là input thiết kế, không chứng minh source tương lai an toàn. P5-01 được review trên các quyết định trên và interface/invariant coverage; implementation và execution luôn cần phạm vi chấp thuận phù hợp.

## 12. Tài liệu liên quan

- [Roadmap Phase5](./ROADMAP.md#phase-5--project-token-vesting-and-limited-protocol-governance), [Owner scoped closure / FULL backlog](./PORTFOLIO_V1_CLOSURE_AND_PHASE5.vi.md), [security model](./SECURITY_MODEL.vi.md).
- [ERC-20](https://eips.ethereum.org/EIPS/eip-20); [ERC-5805](https://eips.ethereum.org/EIPS/eip-5805) và [ERC-6372](https://eips.ethereum.org/EIPS/eip-6372) đang được trang nguồn ghi Review khi đọc 05/11/2026, không gọi cả hai là Final.
- [OpenZeppelin Governor guide](https://docs.openzeppelin.com/contracts/5.x/governance), [Governance API](https://docs.openzeppelin.com/contracts/5.x/api/governance), [Finance/VestingWallet semantics](https://docs.openzeppelin.com/contracts/5.x/api/finance). Đây là tài liệu5.x tham khảo, không phải dependency version đã pin hoặc security certification của TrustLaunch.
