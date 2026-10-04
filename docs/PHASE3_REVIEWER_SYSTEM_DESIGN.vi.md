# Phase 3 v1 — design freeze: ReviewerStaking / ReviewCoordinator

Ngày 2026-10-05. **DESIGN FREEZE ONLY.** Phase 2 CLOSED/PASS; Project C ACCEPTANCE PASS. Baseline `bbecdf2819d6aec0b6c4b5ee9311a34e0b08ee40`, tag `phase2-complete-2026-10-05` dereference đúng commit này. Implementation chưa bắt đầu. Không sửa contracts/frontend, không deploy, không gửi transactions; không retrofit A/B/C.

Đã đọc đầy đủ ba tài liệu draft trước khi sửa. [ADR](./adr/ADR_PHASE3_REVIEWER_STAKING_COORDINATOR.vi.md) là quyết định; [matrix](./PHASE3_ACCEPTANCE_MATRIX.vi.md) là yêu cầu evidence. Nguồn integration có thẩm quyền là source hiện hữu: [Registry](../contracts/src/ProjectRegistry.sol), [escrow](../contracts/src/MilestoneEscrow.sol), [MockUSDC](../contracts/src/mocks/MockUSDC.sol), [SafeTransferLib](../contracts/src/libraries/SafeTransferLib.sol), [ReentrancyGuard](../contracts/src/libraries/ReentrancyGuard.sol). Không dùng RPC hoặc indexer làm bằng chứng authorization.

## 1. Kết quả adversarial review của draft

| Finding | Impact | Quyết định freeze |
|---|---|---|
| First-come self-claim cho người lạ sniping quyền reviewer | HIGH: quyết định approve/reject ảnh hưởng contributor funds | Creator proposes một địa chỉ, địa chỉ đó explicit accepts; không public self-claim |
| “Reassignable” sau review timeout dễ bị hiểu là thay người trên cùng submission | HIGH: escrow deadline/count không hỗ trợ điều này | Chỉ retry submission attempt 2; không reset deadline, không attempt 3 |
| Timeout ngoài coordinator có thể đi trước rồi creator retry/terminal | HIGH: timeout cũ có thể mutate submission mới | Reconcile theo attempt/count/deadline và bảng reachable states ở §6 |
| Mở registration/budget bằng nhiều transactions, funds trước enrollment | MEDIUM: funds stranded nếu enrollment quá muộn | Atomic creator-only register + exact full budget; chỉ Funding |
| Slash sink và fairness chưa chốt | MEDIUM: ownership/ledger không implementable | Credit creator của affected project ở staking, pull claim; không treasury/admin |
| 24h cooling không tạo arbitration nhưng thêm locks/states/keeper | MEDIUM: stale collateral và misleading challenge UX | Bỏ cooldown, settle/release atomic; giữ withdrawal delay 48h |
| Circular constructor address assumptions | HIGH nếu rebind/initializer bị hijack | Coordinator constructor tạo staking child với coordinator=this; không predicted address/rebind |
| Snapshot URI hash/policy copies/liveness statistics | LOW: duplicate storage, không enforcement benefit | Hash evidence/criteria, lấy URI từ baseline; global constants/getters, events history |
| ReviewPeriod tùy project có thể bằng 1 giây | HIGH: acceptance không có thời gian review hữu ích | Enrolled Phase 3 v1 chỉ reviewPeriod=48h, retryPeriod=48h |
| Invariant pendingWithdrawal <= availableStake không rõ available đã trừ pending | MEDIUM: predicate mâu thuẫn | Q <= T−L; A=T−L−Q; request amount<=A; không yêu cầu Q<=A |

Không phải security audit implementation. Các residual risks collusion, censorship và immutable gateway bugs được chấp nhận cho **mock-token learning v1**; không tuyên bố production-ready.

## 2. Kiến trúc và trust boundary

Giữ **Option C**: coordinator là permission gateway/adapter, không thêm adapter thứ ba. Phase 2 Registry vẫn tạo đúng escrow hiện hữu, creator truyền `reviewer=reviewCoordinator` khi create project mới. Escrow immutable `reviewer` gọi là **escrowReviewer**; human/economic wallet gọi là **assignedReviewer**; **proposedReviewer** chưa có nghĩa vụ. Registry `Project.creator` là nguồn creator identity. Wallet có thể là EOA hoặc smart wallet; không `tx.origin`, không chứng minh một người/một ví.

```mermaid
flowchart LR
  Creator -->|create reviewer=Coordinator| Registry
  Registry -->|unchanged factory| Escrow
  Creator -->|register + pre-fund / propose| Coordinator
  Human -->|explicit accept / decision| Coordinator
  Human -->|stake / delayed withdraw| Staking
  Coordinator -->|lock / atomic settle| Staking
  Coordinator -->|approve / reject / exact timeout| Escrow
  Keeper -->|expiry / timeout / close| Coordinator
  Anyone -->|baseline timeout / finalize| Escrow
```

**ReviewerStaking** giữ principal, pending withdrawal, unique per-review locks, capacity và creator slash credits. Không giữ rewards, không đọc Registry/evidence, không tự adjudicate chất lượng. Nó tin immutable coordinator về kết quả timeout, nhưng tự enforce fixed bond/slash/cap và one-time lock settlement.

**ReviewCoordinator** giữ project registration, proposals, accepted attempts, live snapshot checks, decision forwarding, objective timeout reconciliation và reward liabilities. Đây là **security boundary ưu tiên cao nhất**: escrow tin contract này, không thấy human wallet. Code bug có thể fabricate approve/reject hoặc strand collateral; staking không chứng minh coordinator đúng. Không owner/admin, pause, override, emergency release, arbitrary call, delegatecall, signatures/relayer hoặc proxy. Narrow escrow calls chỉ `approveMilestone`, `rejectMilestone`, `processMilestoneTimeout`; không gọi submitEvidence/finalize/withdraw/refund/contribute/activate.

Không pause: pause có thể chặn reviewer trước immutable deadline rồi slash vô lý; v1 giảm authority thay vì emergency admin. Immutable bug không sửa được cho project cũ, baseline timeout/refund vẫn permissionless nhưng principal trong gateway có thể stranded. Deploy version mới cho project mới; không hứa rescue bằng migration.

Coordinator constructor nhận **trusted Registry duy nhất**, check nonzero/code, đọc token; tạo một ReviewerStaking child với token và coordinator=`address(this)`. Staking coordinator immutable nonzero; không yêu cầu coordinator.code.length>0 khi constructor đang chạy. Coordinator kiểm tra child token/coordinator getters sau creation; staking address immutable, không initializer/rebind. Deployment evidence tương lai phải chứng minh Registry/source/token và child bytecode; địa chỉ Registry không lấy từ caller registration. Không có quyền deploy trong task này.

## 3. Token và economics frozen

| Asset | Test simplicity / realism | Accounting và transfer | UX / Sepolia / coupling | Migration / quyết định |
|---|---|---|---|---|
| A — MockUSDC hiện hữu | Một fixture sáu decimals; không có scarcity thật vì faucet theo ví | Một ERC20 cho stake/reward/funding nhưng custody ledgers tách biệt; vẫn cần safe calls | Faucet hiện hữu, ít token approvals để hiểu; vẫn approve riêng staking/coordinator/escrow, cần ETH gas | **CHỌN v1**; Registry fundingToken cũng là staking/reward token; version mới nếu đổi asset |
| B — Separate mock staking token | Dễ mock, scarcity vẫn giả | Hai decimal/asset paths, thêm faucet/deploy và mismatch risk | Thêm token/balance/approvals; có thể tự deploy Sepolia, chưa tồn tại trong baseline | Không cải thiện learning đủ để thêm complexity |
| C — Native ETH | Có giá trị testnet nhưng không mô phỏng USD bond ổn định | payable, wei conversion, refund/send callbacks, giá khác reward token | Có Sepolia ETH cho gas, bond cạnh tranh gas budget; tách funding asset | Không chọn; cần API/accounting version khác |
| D — Future protocol-token abstraction | Dễ mở rộng lý thuyết; chưa có economics/token thật | Multi-asset adapters/pricing/normalization/issuer assumptions tăng attack surface | Token availability chưa được chứng minh; UX/tokenomics thừa | Hoãn; không thêm protocol token hoặc arbitrary token setters |

**MockUSDC đủ cho Phase 3 v1 learning/testing.** 100 mUSDC stake không là economic security, Sybil faucet tạo vốn rẻ; không gọi đây là real USDC. Không suy ra balance/availability live từ source. Token binding phải đúng deployment MockUSDC được xác minh và `Registry.fundingToken`; decimals getter=6 là sanity check, không chứng minh token behavior. Local malicious-token fixtures kiểm tra negative paths, không biến v1 thành hỗ trợ arbitrary ERC20.

| Parameter | Frozen value (raw amounts) | Configuration model |
|---|---|---|
| Minimum principal M | 100 × 10^6 | Source constant |
| Bond B | 100 × 10^6 mỗi accepted attempt | Source constant trong staking, coordinator đọc getter |
| Reward R | 10 × 10^6 cho approve hoặc reject thành công | Source constant coordinator |
| Inactivity slash P | 10 × 10^6; P<=B | Source constant staking |
| Withdrawal delay W | 48 giờ | Source constant staking |
| Acceptance timeout X | 24 giờ tối đa sau propose | Source constant coordinator; capped bởi admission window |
| Minimum remaining review time V | 24 giờ tại propose/accept | Source constant coordinator |
| Review timeout | 48 giờ kể từ creator submitEvidence | Existing escrow constructor parameter; enrollment chỉ chấp nhận **exact 48h** |
| Retry period | 48 giờ | Existing escrow constructor parameter; enrollment chỉ chấp nhận **exact 48h** |
| Max concurrent accepted reviews C | 4 mỗi wallet | Source constant staking |
| Cooldown | Không có | Đã bỏ; withdrawal delay vẫn áp dụng |
| Reward budget | 2 × milestoneCount × R | Derive O(1), full exact creator pre-fund khi register |
| Token / Registry / coordinator-staking bindings | Địa chỉ deployment | Immutable constructor bindings, không setters |

Không mutable parameters nên không admin/governance bounds/timelock hoặc retroactive effects. Project funding goal, allocations, evidence/submission deadlines vẫn do Phase 2 constructor quy định; reviewer economics không project-specific. Giá trị trên là policy v1 cụ thể, không calibration production. Slash do on-chain non-action có thể phạt outage/censorship; người accept tự chịu risk được hiển thị, không exemption chủ quan.

## 4. Stake/capacity và withdrawal

Với từng wallet: **T=A+L+Q**, principal T; available A=T−L−Q; locked L; pending withdrawal Q. Reviewer eligibility cho accept: T>=M, A>=B, activeCount<C và caller khác creator, coordinator, staking và escrow của project. Proposed reviewer chỉ check địa chỉ hợp lệ, không reserve capacity trước consent. Capacity=`T<M ? 0 : min(C−activeCount, floor(A/B))`, activeCount luôn <=C. Đây là per-address capacity, không chống Sybil.

| Operation | Exact effect |
|---|---|
| Stake(amount>0) | Exact received amount tăng T,A; không sửa Q/readyAt |
| Propose | Không lock principal, không tăng activeCount |
| Accept | A−=B, L+=B, activeCount++; unique reviewId lock |
| Decision settlement | L−=B, A+=B, activeCount--; lock terminal |
| Timeout settlement | T−=P, L−=B, A+=B−P, activeCount--; creatorSlashCredit+=P; lock terminal |
| Request withdrawal | Một request/wallet, 0<amount<=A; A−=amount, Q+=amount; readyAt=now+W |
| Cancel request | Q->A, clear readyAt; request lại phải chờ W mới |
| Withdraw at now>=readyAt | T−=Q, Q=0 trước exact transfer tới msg.sender |

100 available không collateralize hai bonds100. 400 có thể accept4 nếu capacity chưa dùng; 500 vẫn tối đa4. Có thể request available portion khi có locks; pending Q không lock lại được. Top-up không reset withdrawal clock. Slash trừ đúng lock; không đụng Q hoặc lock khác. Sau slash T<M: cấm accept mới, không mất quyền quyết định trên accepted locks còn lại. Ví T200 có hai locks; timeout một -> T190/A90/L100, existing review vẫn hợp lệ, accept mới thiếu A; sau top-up10 có thể accept nếu cap còn chỗ. Không thêm enum reviewer tuyến tính vì wallet có nhiều trạng thái đồng thời.

## 5. Assignment lựa chọn và proposals

| Model | Adversarial review | V1 |
|---|---|---|
| A Creator direct assignment | Simple nhưng forced locks/obligations khi chưa consent | Không chọn một bước |
| B First-come self-claim | Slot sniping/frontrun, malicious approve/reject hoặc disappearance | Thay draft, không chọn |
| C Deterministic coordinator selection | Predictable selection bị Sybil grind, pool/enumeration complexity | Hoãn |
| D Reviewer pool + accept | Consent tốt; pool membership/admin/enumeration chưa cần | Hoãn pool |
| E Simple propose/accept | Creator chọn, reviewer tự consent; không giả decentralization/independence | **CHỌN** |

Creator gọi `proposeReview(projectId,milestoneId,proposedReviewer)` chỉ enrolled Active/current/Submitted, rejectionCount 0 hoặc1. `D=escrow.reviewDeadline`; checked snapshot yêu cầu D>=now và D−now>=V. Snapshot project/escrow/creator, milestoneId, attempt=rejectionCount+1, evidenceHash, criteriaHash, D. Không copy URI; escrow URI bounded256, immutable trong submission. `acceptBy=min(now+X,D−V)`; accept được phép now<=acceptBy (bao gồm equality); expiry chỉ now>acceptBy. `acceptBy==now` hợp lệ nhưng chỉ accept cùng timestamp: UI cảnh báo thời gian thực tế bằng0; không hứa một block cho reviewer. UI nên propose sớm, không thay rule âm thầm. Reserve R lúc propose, không bond.

`proposalNonce` tăng checked cho mỗi proposal trên cùng attempt; `proposalId=keccak256(abi.encode(chainId,coordinator,reviewId,proposalNonce))`. Chỉ một open proposal/accepted obligation **per project**; mọi proposal/accept phải chỉ rõ ID để reject stale nonce. Creator có thể cancel bất kỳ proposal chưa accept; anyone expire sau acceptBy hoặc invalidate khi escrow snapshot đã advance. Cancel/expire/invalidate trả reserved R về projectAvailable, không slash. Re-propose same attempt được phép nếu thời gian đủ; không tăng escrow rejectionCount/attempt. Không lưu array lịch sử proposal: giữ current nonce/record + events, old ID không match; review terminal record riêng.

Named wallet gọi `acceptReview(proposalId)` với live snapshot, stake/capacity và reward reservation còn nguyên; lock B và Accepted atomic. Assignment final tại accept, không accept thay người, không creator cancel/reassign sau accept. No acceptance response => expire không slash, creator có thể propose người khác **trước review deadline/admission window**. Creator cancel/accept mempool race: canonical transaction order quyết định; cancel-first accept revert, accept-first cancel revert. Không dùng off-chain consent/signature. Creator có thể cố tình không propose/không register; đó là creator liveness risk dẫn escrow timeout, không reviewer fault.

Proposal consent không bảo đảm review chất lượng hoặc independence. Creator secondary wallet vẫn có thể accept; actual creator wallet bị cấm nhưng beneficial owner không kiểm chứng on-chain. Reviewer không có việc để làm trước accepted receipt; funds/stake/assignment hiển thị pending cho tới confirmation.

## 6. State machines và timeout reconciliation

```mermaid
stateDiagram-v2
  [*] --> Unassigned
  Unassigned --> Proposed: creator reserves R
  Proposed --> Unassigned: cancel / expire / stale invalidate; unreserve R
  Proposed --> Accepted: named wallet accepts; lock B
  Accepted --> Decided: authoritative decision; pay credit R; release B
  Accepted --> TimedOut: now>D; unreserve R; slash P; release B-P
```

Decided và TimedOut là terminal **settled cùng transaction**, không intermediate DecisionForwarded/Slashable/Settled enum, không delayed settle API. Review outcome lưu DecidedApprove/DecidedReject/TimedOut. `DecisionForwarded` event và `ReviewSettled` event mô tả cùng atomic tx. Stake lock `Absent -> Locked -> Settled`; settlement outcome quyết định slash. Không partial locks/cooling/release lần hai.

**reviewId**=`keccak256(abi.encode(chainId,coordinator,Registry,projectId,escrow,milestoneId,attempt))`; attempt chỉ1/2, derived ở Submitted. Một accepted review cho mỗi reviewId suốt đời; không overwrite terminal record. Retry với same evidence vẫn ID khác. Active project pointer chỉ clear khi proposal release hoặc accepted settlement; không overwrite unresolved prior attempt.

### Decision

`recordDecision(reviewId,approved,rationaleHash)` chỉ assignedReviewer, state Accepted, now<=D, rationaleHash!=0. Resolve Registry identities và verify escrow Active/current/Submitted, count=attempt−1, evidence/criteria/D đúng snapshot. Mark outcome/clear open pointer/update reward liabilities under guard trước calls; call exact approve/reject(milestoneId), verify post-state; staking settle decision release B trong cùng tx. Failure bất kỳ rollback cả gateway, staking, escrow, token và logs. Approved expected Approved/count unchanged; reject1 Rejected/count1 + retryDeadline; reject2 Failed/count2 + project Refundable. Không reward cho transaction revert, không reward theo “đã làm việc off-chain”.

### Accepted timeout: permissionless settleTimeout(reviewId)

Predicate duy nhất: review Accepted, assigned wallet đã voluntary accept, now>D, chưa committed decision/settlement. Không chủ quan, caller không chọn slash amount/recipient. Registry/escrow identity phải đúng. Đọc chính milestone snapshot (có thể không còn current), không lấy event receipt làm proof. Với a=attempt, `c=milestone.rejectionCount`:

| Live baseline state | Required reachability | Action |
|---|---|---|
| Active/current/Submitted, c=a−1, same D/evidence/criteria | Old attempt vẫn pending | Call processMilestoneTimeout đúng milestone; verify reject1 hoặc terminal2 |
| c>=a, c<=2, state Rejected/Submitted/Failed/Approved/Released | Old timeout đã xảy ra; **a=2 chỉ c=2/Failed/Refundable**; a=1 Rejected c1, Submitted c1 là retry, Approved/Released c1 chỉ sau authorized decision attempt2, Failed c1/2 + Refundable | Không gọi escrow; settle economics old attempt |
| State/count regression, old Submitted snapshot thay đổi khi c=a−1, state khác không reachable, c>2 | Inconsistency | Revert fail closed; không admin override |

CriteriaHash phải luôn match; evidence/D chỉ phải match khi old attempt vẫn Submitted c=a−1. Retry có thể đổi evidence/D. Với a1 nếu thấy Approved/Released c1, phải có coordinator record DecidedApprove cho attempt2; v1 one-open-project rule bình thường khiến nhánh này không reachable trước old settlement, vẫn check fail closed. Rejected c1 phải Active/current; Submitted c1 phải Active/current; Failed phải Refundable; Released có thể current đã tiến hoặc Completed; verify combination đúng baseline, không chỉ `c>=a`. Không allow Approved c0 để slash attempt1: impossible bypass.

Sau proof: mark TimedOut, clear pointer, projectReserved−=R/projectAvailable+=R, staking fixed timeout settle trả B−P available và creator slash credit P. Không external payout lúc settle; failed claims không chặn timeout. Double trigger revert AlreadySettled, không slash/release twice. Trigger muộn không tăng P. No decision after D dù chưa keeper settle.

### Unaccepted và retry

Anyone `expireProposal(proposalId)` sau acceptBy hoặc stale snapshot: release reward only, không mutate escrow. Unassigned/proposed milestone nếu now>D: baseline processMilestoneTimeout vẫn anyone callable; coordinator không cần wrapper expireUnassigned. Proposal invalidation sau direct timeout là O(1). Không automatic reassignment khi D elapsed.

Accepted timeout attempt1 -> baseline Rejected/count1 -> creator submitEvidence **now<=retryDeadline** -> Submitted attempt2 -> creator propose/accept mới. Old lock/slash/reward phải settle trước proposal mới (atomic release không cooldown). Nếu direct timeout rồi creator retry trước gateway settle: old economics permissionless reconcile, không mutate retry; sau đó proposal2. Attempt2 timeout/reject -> Failed/Refundable, không attempt3. Creator missed submission/retry deadline -> baseline Refundable, không reviewer slash nếu chưa accept. No proposer cancellation có quyền gia hạn D.

Ở đúng D: decision hợp lệ, timeout revert. D+1: decision revert, timeout hợp lệ, kể cả miner order. Reorg có thể thay kết quả canonical; chỉ receipt/live canonical readback là settled evidence, không đồng thời hai outcomes trên một chain.

## 7. Registration và reward funding

`registerProject(bytes32 projectId)` chỉ Registry creator, atomic exact transfer **2*n*R** từ creator tới coordinator, không separate fund-before-registration API. Check trusted Registry.getProject, reverse Registry.projectIdByEscrow==projectId, nonzero escrow.code, escrow.creator==Registry.creator, escrow.fundingToken==Registry.fundingToken==staking.token, escrow.reviewer==this; registration immutable one-time. Không caller-supplied escrow/creator/token. Only projectState Funding, currentMilestoneId0, milestone0 Pending/count0; reviewPeriod=retryPeriod=48h. Existing A/B/C wrong escrowReviewer reject. Registry address/source là deployment trust anchor, arbitrary address with matching ABI không đủ.

Không scan all milestones. Budget multiplication checked; `milestoneCount>0`, phase2 factory guarantees immutable validated schedule. `getMilestone` returns bounded URI. Baseline `submitEvidence` và rejection casts timestamp sums sang uint64 không checked; coordinator dùng uint256 deadlines, validate live `D>=48h`, `D−48h<=now`, epoch `now<=uint64.max−reviewPeriod−retryPeriod` ở register/propose/accept/decision/timeout; không sửa Phase2. Đây là extreme timestamp safety gate (không practical Sepolia issue), fuzz phải chứng minh overflow fail closed. Không claim hạn chế legacy escrow direct calls ở extreme timestamps.

Registration trước contributor activation/evidence theo future UX. Creator có thể contribute/activate trực tiếp trước register: registration Funding-only reject và gateway không review; baseline timeout/refund giữ nguyên. Không escrow hook bắt buộc registration, nên frontend phải gọi readback registered/budget trước gắn nhãn “Phase3 ready”. Fund-only unavailable tránh partial/pre-enrollment custody. No top-up cần vì đủ cả2 attempts mọi milestone. Token donation không tăng budget. Reward non-response cancel/expire/timeout reuse **project budget**, not reviewer credit; named proposal reservation chuyển thành accepted reservation không reserve hai lần.

R fixed approve/reject ngang nhau; creator-funded, không treasury subsidy; reviewer dùng same creator money collusion reward farming không drain third-party reward pool, nhưng approval có thể drain contributor allocation theo escrow. Mỗi milestone có tối đa2 rewarded decisions. Rationale hash chỉ commitment, không quality proof.

`closeProjectBudget(projectId)` anyone khi verified escrow Completed/Refundable, registered chưa closed, open pointer empty và reserved=0. Nếu stale proposal hoặc accepted timeout tồn tại: caller clear/settle O(1) trước close; không iterate history. Close projectAvailable -> creatorRefundable, không transfer. Creator claim refund separate; reward claimable của reviewer vẫn liability, không clawback. Terminal funding failure (chưa assignment) refund full; reject/timeout terminal refund unused; completed refund phần retry chưa dùng. No live budget withdrawal, no cancellation after accepted, no refund reward đang reserved/claimable. Creator không reclaim ngay vì bỏ review: project cần baseline terminal state.

## 8. Accounting và final invariant set

Staking giữ slash credits cho từng creator (`slashCredit[creator]`) tách principal, không treasury sink. Per-lock beneficiary bound creator tại accept, không arbitrary destination từ keeper; staking chỉ coordinator tạo lock và fixed settlement. Slashed funds không burned, không keeper fee, không reward pool. Creator secondary-wallet slash chỉ chuyển tiền giữa chính ví và không làm stake scarcity thật. Sums trong invariants là mathematical/ghost model, **không on-chain loops**; global liability counters cập nhật O(1).

Ký hiệu staking: deposits SD, withdrawals SW, slashes SS, unpaid slash credits SC, paid slash credits SP. Reward: deposits RD, available U, reserved Z, creator refundable F, reviewer claimable K, paid reward RP, paid refunds RF (sum tất cả accounts/projects).

| Invariant ID | Frozen assertion |
|---|---|
| INV-S1 | T=A+L+Q; all nonnegative; L+Q<=T; Q<=T−L. Không dùng Q<=A |
| INV-S2 | L mỗi wallet=sum(B của tất cả unsettled accepted locks); activeCount bằng số lock đó và <=4 |
| INV-S3 | SD=sum(T)+SW+SS; actual staking balance>=sum(T)+SC; SS=SC+SP; donations chỉ surplus |
| INV-S4 | Each lock unique, owner/reviewId/beneficiary immutable; terminal settlement đúng một lần, release B hoặc B−P |
| INV-S5 | Per-lock slash 0 hoặc P=10e6<=B; total slash không vượt contributed principal; không slash Q/lock khác |
| INV-S6 | Request<=A; withdraw chỉ Q matured now>=readyAt; top-up không đổi readyAt; locked principal không withdraw |
| INV-C1 | Accept eligibility tại canonical tx: T>=M, A>=B, count<4; proposal không lock, không forced assignment; existing review không mất authority khi T<M |
| INV-C2 | One current proposal/accepted obligation per project; one acceptedReviewer per reviewId; proposal nonce monotone; terminal record không overwrite |
| INV-C3 | Every accepted attempt fully collateralized B và reserved R; mọi proposal backed R; no future-deposit funding |
| INV-R1 | RD=U+Z+F+K+RP+RF; coordinator balance>=U+Z+F+K; reward/principal/slash/contributor ledgers không cross-subsidize |
| INV-R2 | Proposal reserve U->Z; acceptance no new reserve; cancel/expire/timeout Z->U; decision Z->K; close U->F; claims reduce K/F once |
| INV-R3 | Mỗi reviewId <=1 reward credit R, approve/reject same amount; no timeout reward; each project rewards<=2*n*R; claim total<=credit |
| INV-R4 | Refund only terminal, zero outstanding proposal/accepted reservation; creator cannot clawback K/Z; creator identity immutable |
| INV-V1 | Decision chỉ assignedReviewer Accepted now<=D và exact live snapshot; timeout chỉ Accepted now>D/no decision |
| INV-V2 | Decision và timeout mutually exclusive, exactly one terminal settlement/lock release; repeated actions revert atomic |
| INV-V3 | Stale proposal nonce/review attempt không forward; reconciliation không mutate newer submission; attempt chỉ1/2 |
| INV-V4 | Accept now<=acceptBy and D−now>=24h; acceptBy<=D−24h; expiry now>acceptBy hoặc proven stale; D không extend |
| INV-I1 | Every forward target resolved từ immutable trusted Registry, forward/reverse mapping và creator/token/escrowReviewer đúng; associations immutable |
| INV-I2 | Only exact approve/reject/timeout selectors; no admin/arbitrary exec/rebind/upgrade; transaction failure rollback all contracts/events |
| INV-I3 | Phase2 source/bytecode/roles/funding/retry/refund/release semantics unchanged; A/B/C không enroll hoặc migrate; escrow money không trả reviewer |
| INV-T1 | Exact-transfer known MockUSDC only; safe calls, CEI, guards; donation không thành liability; transfer failure rollback |
| INV-G1 | Every mutation O(1), no pool/project/review enumeration; history events; sums chỉ model hoặc running totals |

## 9. API và access-control freeze (conceptual, không Solidity code)

Mọi mutation dùng nonReentrant trên mỗi contract; checked math và CEI. Coordinator gọi staking độc lập, guard không cản expected coordinator->staking call. Không guard bypass internal callable reentry; không public function nào giữa mutable partial states. Không receive/payable native ETH flow. Views public, expose exists/state/buckets/deadlines/nonces/policy getters; không xem frontend/indexer như access control.

| ReviewerStaking API | Caller / lý do | Effects / abuse bound |
|---|---|---|
| stake(amount) | Anyone, principal của msg.sender | Exact deposit; không credit ví khác |
| requestWithdraw(amount), cancelWithdraw(), withdraw() | Principal owner | Available-only reservation, maturity; no lock access |
| lock(reviewId,assignedReviewer,beneficiary) | Immutable coordinator | Fixed B, eligible/cap; authorized bug vẫn high impact, không caller amount |
| settleLock(reviewId,timedOut) | Immutable coordinator | One fixed P hoặc0, unlock remainder, credit bound beneficiary; không arbitrary slash |
| claimSlashCredit() | Creator credited, recipient=msg.sender | Pull credit cleared first; không lock/reward mutation |
| principal/available/locked/pending/capacity/lock getters | Anyone read | O(1), no enumerate |

| ReviewCoordinator API | Caller / necessary privilege | Preconditions/effects / abuse |
|---|---|---|
| registerProject(projectId) | Verified Registry creator | Funding-only + identities + exact full prefund; không enroll attacker address |
| proposeReview(projectId,milestoneId,proposedReviewer) | Creator | Live snapshot/time + empty project slot; reserve R; collusion residual |
| cancelProposal(proposalId) | Creator | Still current Proposed; unreserve; không cancel Accepted |
| expireProposal(proposalId) | Anyone | Current Proposed and time expired OR snapshot stale; no slash; keeper không chọn state |
| acceptReview(proposalId) | Named proposedReviewer | Fresh snapshot/window + eligible + no prior accepted same reviewId; lock B |
| recordDecision(reviewId,approved,rationaleHash) | Assigned reviewer trực tiếp | Accepted/exact snapshot/now<=D; narrow forwarding; credit R + atomic release |
| settleTimeout(reviewId) | Anyone | Accepted now>D, reachable state proof; one slash/release/unreserve |
| claimRewards() | Credited reviewer | Pull all own credit, recipient msg.sender; failure rollback |
| closeProjectBudget(projectId) | Anyone | Terminal verified escrow, open empty, reserved0; available->creator refund |
| claimProjectRefund(projectId) | Creator | Closed/refund>0; clear before payout |
| getProject/getProposal/getReview/rewardCredit/policy getters | Anyone read | Exists=false for missing local records; explicit Registry unknown error on resolution |

No owner/admin role, no staking->coordinator callback/privileged method, no sponsor role. Public keeper cannot fund/accept/decide for another wallet or choose slash recipient. Fixed APIs remove unnecessary lock amount/release time/admin permissions. Staking lock beneficiary supplied only by trusted coordinator (verified creator) and checked nonzero/not staking/coordinator; invariant test integration ties it to Registry creator.

## 10. ERC20/reentrancy safety

[ERC-20](https://eips.ethereum.org/EIPS/eip-20) yêu cầu caller handle false return. [OpenZeppelin SafeERC20](https://docs.openzeppelin.com/contracts/5.x/api/token/erc20#SafeERC20) hỗ trợ wrappers cho returned false/no-return tokens; wrapper không làm arbitrary token trustworthy hoặc tự bảo đảm exact accounting. V1 reuse baseline **SafeTransferLib + ReentrancyGuard** cho hai contracts mới, không sửa thư viện Phase2; đây là safe-call policy, không claim library là OpenZeppelin SafeERC20. Không thêm dependency chỉ để đổi tên; unit test false/no/malformed return và reverting query để chứng minh behavior. Không cần token permit/approval từ contract; users approve từng spender.

Known exact-transfer MockUSDC; fee-on-transfer, rebasing, callback/hooked hoặc dishonest balanceOf tokens **unsupported**. Inbound compare contract balance delta == requested; outbound verify contract debit và recipient credit == requested; recipient cannot be custody contract itself. Accounting based on verified received, not allowances. Mismatches/underflow revert entire tx. Malicious token balanceOf có thể lie cả delta, nên token address/source trust vẫn bắt buộc; sanity checks không detect mọi malicious semantics. Transfer/balance queries external untrusted, CEI + all mutation guards; failed payout rollback credits, không strand principal vào reward pool. Direct donations surplus, không sweep admin; wrong tokens/native forced ETH không recovery API v1.

## 11. Storage, gas và UX

Mappings account->T/L/Q/readyAt/count; reviewId->lock/outcome; creator->slashCredit. Coordinator projectId->immutable identity/budget/open slot; current proposal per project + nonce; reviewId->accepted snapshot/outcome; address->rewardCredit. Derive available A, eligibility, reviewId và policy thay vì duplicate writable state. Store immutable economics qua getters, không copies mỗi project. Dùng uint256 deadline arithmetic để tránh truncation, amounts uint256; attempt bounded uint8, checked casts nếu packing. Không arrays/all-reviewer scans/sorting/random selection. Reviewer history và proposal history events/indexer, verified live getters authoritative. Terminal review storage tối đa2*n/project; proposals chỉ current slot, nonce history events. Baseline Registry projectIds/milestone arrays đã tồn tại, không thêm scan; factory deployment O(n) unchanged, gateway mutations O(1) theo bounded ABI strings. Project và terminal history vẫn tăng theo usage, không tuyên bố total storage bounded.

Future UX phải tách principal/available/locked/pending withdrawal/reward claimable/slash credit; chainId/token decimals/spender đúng; proposed khác accepted; show acceptBy và D, creator preference/collusion limitation, status pending/canonical receipt, 48h delay. Evidence/rationale hashes không chứng minh quality; live getter xác minh trước signing. List từ canonical logs + reorg-aware indexer, txHash/blockHash/logIndex dedupe, rollback orphaned logs, rebuild từ live state; indexer không quyền auth. Notification/keepers best-effort, không guarantee transaction inclusion. Không frontend edits trong review này.

## 12. Event model frozen

Dấu * là indexed, tối đa3 fields/event; fields còn lại non-indexed. Enum outcome và amounts/deadlines không indexed trừ khi ghi rõ. Events emitted cho successful atomic transitions, reverted logs không evidence.

| Contract / event | Fields |
|---|---|
| Staking ReviewerStaked | reviewer*, amount |
| WithdrawalRequested | reviewer*, amount, readyAt |
| WithdrawalCancelled | reviewer*, amount |
| StakeWithdrawn | reviewer*, amount |
| StakeLocked | reviewId*, assignedReviewer*, beneficiary*, bond |
| StakeReleased | reviewId*, assignedReviewer*, releasedAmount |
| StakeSlashed | reviewId*, assignedReviewer*, beneficiary*, slashAmount |
| SlashCreditClaimed | beneficiary*, amount |
| Coordinator ProjectRegistered | projectId*, escrow*, creator*, budget, policyHash |
| ReviewProposed | proposalId*, reviewId*, proposedReviewer*, projectId, milestoneId, attempt, nonce, acceptBy, reviewDeadline, evidenceHash, criteriaHash |
| ProposalClosed | proposalId*, reviewId*, reason (Cancelled/Expired/Stale) |
| ReviewAccepted | reviewId*, proposalId*, assignedReviewer*, projectId, milestoneId, attempt, deadline |
| DecisionForwarded | reviewId*, assignedReviewer*, escrow*, approved, rationaleHash |
| ReviewSettled | reviewId*, assignedReviewer*, projectId*, outcome, rewardCredited, slashAmount, bondReleased |
| RewardFunded | projectId*, creator*, amount (atomic register) |
| RewardPaid | assignedReviewer*, amount (actual pull transfer) |
| ProjectBudgetClosed | projectId*, creator*, refundableAmount |
| RewardRefunded | projectId*, creator*, amount (actual transfer) |

ReviewTimedOut riêng redundant với ReviewSettled outcome=TimedOut; ReviewerReassigned redundant vì proposal/accepted có attempt2 và ID; RewardCredited redundant với ReviewSettled rewardCredited; StakeCooling bỏ vì không cooldown. StakeSlashed/Released giữ riêng để audit staking ledger. RewardPaid không nhầm với claimable credit. Indexer join projectId từ proposal/accepted reviewId; không enumerate mappings. PolicyHash=`keccak256(abi.encode(chainId,coordinator,staking,Registry,token,M,B,R,P,W,X,V,C,reviewPeriod,retryPeriod))`, computed sau child creation; expose actual constants cho UI, không mutable version flag.

## 13. Error model frozen

Custom errors names/payload; không string reverts trong contracts mới. Underlying baseline escrow/token-library errors có thể bubble; không bắt rồi claim success.

| Errors | Exact meaning |
|---|---|
| Unauthorized(caller), InvalidBinding(), UnsupportedToken() | Wrong privileged sender/deployment binding/known token identity or decimals |
| InvalidProject(projectId), InvalidEscrow(projectId,escrow), InvalidReviewer(reviewer) | Unknown/mismatched identity or prohibited candidate |
| AlreadyRegistered(projectId), EnrollmentTooLate(projectId), UnsupportedProjectTerms(projectId) | Duplicate registration, not Funding, review/retry period wrong |
| ZeroAmount(), InsufficientAvailableStake(required,actual), WithdrawalPending(), NoWithdrawalRequest(), WithdrawalNotReady(readyAt) | Stake request/withdraw boundaries; InsufficientAvailableStake covers trying locked collateral, no separate StakeLocked error |
| IneligibleReviewer(reviewer), CapacityExceeded(), DuplicateLock(reviewId), InvalidLockState(reviewId) | Lock policy/cap/duplicate/unknown or settled lock |
| NotAssignedReviewer(reviewId,caller), NotProposedReviewer(proposalId,caller) | Wrong human identity |
| InvalidState(id,state), StaleProposal(proposalId), StaleSnapshot(reviewId), InsufficientReviewTime(deadline) | Invalid transition/current nonce/submission/window |
| AssignmentExpired(acceptBy), ReviewExpired(deadline), DeadlineNotReached(deadline) | Accept too late, decision too late, expiry/timeout too early |
| AlreadySettled(reviewId), DuplicateDecision(reviewId), InvalidRationaleHash() | Terminal outcome replay; Decided repeated decision uses DuplicateDecision, TimedOut decision uses AlreadySettled |
| InsufficientRewardBalance(required,actual), OutstandingReview(projectId), ProjectNotTerminal(projectId), AlreadyClosed(projectId), NothingToClaim() | Reserve/backing/open-slot/close/payout failures |
| EscrowStateMismatch(reviewId), UnsupportedTokenBehavior(), TimestampOverflow() | Impossible reachable state or exact delta/checked time failure |

Deterministic validation precedence: identity/caller -> record exists/current/state -> deadline/window -> snapshot -> collateral/budget -> effects/interactions/postconditions. Only error returned cho first failing predicate; tests không require arbitrary precedence giữa independent token failures. Không generic slash(reviewer,amount) error/API.

## 14. Second-pass threat model trên lựa chọn cuối

Mỗi case có dedicated matrix T-ID, PLANNED/NOT RUN. “Possible” phân biệt harmful transaction với rejected attempt.

| ID / attack | Possible / impact | Mitigation / residual | Required test |
|---|---|---|---|
| T01 Creator own secondary wallet | Có; collusive release contributor funds | Direct creator address banned, no beneficial-owner proof; stake không quality oracle | Secondary wallet can approve; original creator reject |
| T02 Reviewer Sybils | Có; bypass cap/person và cheap mock stake | Cap/locks per wallet, creator selects; disclose economic limitation | Separate wallets each cap4; không claim global identity cap |
| T03 Accept too many assignments | Attempts có; uncollateralized accept bị chặn | Distinct B locks + count4, no reuse | 100 cannot accept2; 500 cannot accept5 |
| T04 Reward without real review | Có subjective; creator pays10; poor approve harms contributors | Reward on valid tx only, no work-quality proof; fixed outcome-neutral R | Rationale alone no reward; approve/reject each10 |
| T05 Last-second reviewer decision | Có now=D, hợp lệ; inclusion risk | Admission24h, immutable D, no extend | D−1/D/D+1 |
| T06 Late review after timeout | Rejected; replay không mutate | D check + terminal outcome | Late before keeper và after settlement reject |
| T07 Timeout vs decision race | Same valid-time competition không có; boundary exclusion | <=D vs >D, canonical tx order | Both orderings at D and D+1 |
| T08 Reassign + old reviewer submits | Attempted, blocked; retry isolated | reviewId attempt and live snapshot; settle old first | Retry same evidence + old decision replay |
| T09 Reward paid twice | Attempted, blocked | One credit/attempt, claims clear first | Repeat decisions/claim + callback |
| T10 Slash twice | Attempted, blocked | Fixed terminal lock settlement | Repeat timeout direct/gateway ordering |
| T11 Lock released twice | Attempted, blocked | Terminal lock unique ID | Repeated settle incl conflicting outcome |
| T12 Withdraw front-running assignment | Có sequencing; acceptance reverts nếu thiếu A | Q reserved, capacity re-read at accept | Request-first then accept |
| T13 Assignment front-running withdraw | Có sequencing; request bounded A remaining | Lock atomic and available-only withdraw | Accept-first then request |
| T14 Creator never funds | Có project tạo gateway nhưng không registered; timeout/refund | Full atomic pre-fund mandatory registration, no proposal | Unregistered/failing transfer no reservation or lock |
| T15 Creator withdraw reward after work | Không accepted/claimable; cancel proposed vẫn possible | No live refund or accepted cancel, creator cannot clawback K | Cancel after accept / close live / reward then refund |
| T16 Fake escrow registration | Attempted, blocked; forged ABI irrelevant | Immutable trusted Registry forward/reverse readback + identity | Attacker contract, foreign Registry, mismatches |
| T17 Malicious token | Không supported deployment; if malicious trusted token, arbitrary loss possible | Known verified MockUSDC, exact delta checks not universal detector | Fee/rebase/dishonest source trust negative fixtures |
| T18 Coordinator admin compromise | No admin attack route; deployment substitution/code bug still possible | No owner/pause/proxy/rebind/arbitrary call; verified deployment | ABI/static authority review + wrong bindings |
| T19 Reentrant token | Adversarial fixtures possible; duplicate custody attempted | CEI, guard all mutation, cross-contract atomicity | Callback on stake/withdraw/claim and escrow-failure rollback |
| T20 Chain reorg | Có; UI/indexer can display orphan settlement | Canonical logs/block hashes/live state; no fixed confirmation count called finality | Indexer planning orphan->rollback/rebuild, no UI implementation |
| T21 Proposal cancel/accept race | Có; may cost reviewer gas, no involuntary slash | Expected proposalId; accepted cannot cancel | Both canonical orderings |
| T22 Delayed keeper / stale proposal spam | Có liveness cost; no economic reward for keeper | O(1) cleanup, creator pays proposal gas, no loops; no guarantee keeper | Delay through retry/terminal then reconcile/close |

## 15. Simplification, phase boundary và migration

Phase3 v1 includes: MockUSDC staking/eligibility, capacity collateral locks, creator nomination + explicit acceptance, objective accepted-timeout slash, reward reserve/pull claims/refund, verified coordinator forwarding, unchanged Phase2 timeout/retry integration. **Only bounded objective inactivity slash** được đưa vào Phase3 theo yêu cầu user, dù ROADMAP lịch sử nhóm objective slash vào Phase4; không sửa historical roadmap/checkpoints trong task này.

| Feature | Có cần v1? | Disposition |
|---|---|---|
| Subjective slash, dispute/appeal/arbitration | Không; không có objective quality predicate | Phase4+, cần resolver/governance/evidence design riêng |
| Reputation, identity, Sybil resistance | Không để học accounting | Phase4+; không fake score hoặc claim independent reviewers |
| Random/VRF/pool selection, quorum/committee/voting | Không | Backlog, tránh predictable pseudo-random và pool scans |
| Governance/admin economics/dynamic pricing | Không | Fixed source version; future design riêng |
| Yield-bearing/rebasing/multi-asset/protocol token | Không | Backlog, new asset/version, no tokenomics v1 |
| Proxies, admin rescue/pause/override | Không | Không dùng v1; không retroactive escrow migration |
| Stake cooldown, liveness stats, sponsor attribution | Không | Bỏ; events suffice, creator funds only |
| Evidence-on-chain content / signed relayer decisions | Không | Hash commitments + baseline URI, direct wallet calls |

Immutable contracts chọn thay proxies vì proxy admin có thể fabricate approvals và confiscate bonds. Deploy-new-version tốt hơn: Registry cũ có thể tạo new project reviewer=newCoordinator; old projects giữ old coordinator, old locks/credits tự settle/withdraw theo old rules. Reviewer tự withdraw token cũ rồi stake version mới; no forced migration/token conversion. Nếu đổi cả funding token, cần Registry deployment mới vì Registry.fundingToken immutable; new projects dùng trust anchor mới, existing projects vẫn Registry cũ. Nếu tương lai staking token khác fundingToken, cần explicit new design/code version, không v1 abstraction. Independent code review/fixtures/deployment verification là implementation gates, không unresolved design parameters.

## 16. Minimal implementation order và exit

1. ReviewerStaking interface/storage/custom errors/events và independent ledger fixture model.
2. Principal deposit, pending withdrawal, eligibility/capacity, fixed lock/settle/slash credit accounting.
3. Meaningful staking unit/fuzz/stateful invariant tests.
4. Coordinator constructor child binding, registry registration/full reward escrow, proposals/acceptance/state machine.
5. Narrow authoritative decision forwarding và atomic staking/reward settlement.
6. Objective timeout reconciliation, retry ordering, proposal cleanup, rewards/slash/refund pull claims.
7. Integration với chính baseline Registry/MilestoneEscrow; Phase2 regression suite.
8. Security/invariant review, static access/selector audit, gas O(1) và deployment-binding rehearsal (local only).
9. Frontend riêng sau authorization: opt-in, proposals/accept, distinct ledgers, canonical readback/reorg handling.
10. Sepolia deployment + new-project acceptance riêng sau authorization; không A/B/C writes.

Không viết tests/implementation hoặc chạy implementation suite ở task này. **Mọi matrix test = PLANNED / NOT RUN.** Design review kiểm tra source compatibility, links, invariant coverage và chỉ doc changes; đây không phải test PASS. Remaining design blockers: **NONE** cho mock-token v1. Production economics/quality arbitration và code review chưa thực hiện, thuộc future scope/gates.

**PHASE 3 DESIGN = ACCEPTED FOR IMPLEMENTATION**

**PHASE 3 IMPLEMENTATION = NOT STARTED**

## Implementation status — 2026-10-05

ReviewerStaking implemented/tested locally; [Step 1 evidence](./PHASE3_REVIEWERSTAKING_IMPLEMENTATION.vi.md). Frozen design unchanged. ReviewCoordinator implemented/tested locally; [Step 2 evidence](./PHASE3_REVIEWCOORDINATOR_IMPLEMENTATION.vi.md). Phase 3 IN PROGRESS, not public acceptance PASS. Historical design-only statements above describe the freeze task.
