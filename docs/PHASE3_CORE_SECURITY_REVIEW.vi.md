# Phase 3 contract core — adversarial security review

Ngày 2026-10-05, Asia/Saigon. Baseline thực tế `a6b0d053a5a12c9cc29a934af9284579f5c87be6` trên `main`; ReviewerStaking checkpoint `395c713`. Review implementation hiện tại, không chỉ thiết kế. Kết quả giới hạn ở frozen MockUSDC learning v1 và các local tests; không phải chứng nhận production hoặc chứng minh hình thức.

## Phạm vi và phương pháp

Đọc source ReviewerStaking, ReviewCoordinator, ProjectRegistry, MilestoneEscrow, MockUSDC, IERC20, SafeTransferLib, ReentrancyGuard; các unit/security/reachability/fuzz/stateful tests liên quan; đủ năm tài liệu design, ADR, acceptance matrix và hai implementation reports. Đối chiếu authority, mọi ledger transition, reachable states và narrow external call graph; bổ sung tests cho các threat cụ thể rồi chạy Foundry. Không sử dụng RPC, deployment, giao dịch mạng hoặc frontend làm evidence.

Threat model: creator/reviewer/keeper bất kỳ có thể sắp thứ tự giao dịch, bỏ workflow, replay ID, dùng nhiều wallets, gọi baseline timeout/finalize trực tiếp, gửi donation hoặc gọi sai index/attempt. Registry thực và token MockUSDC đã xác minh là immutable deployment trust anchors. Fault tokens và Registry/escrow substitutes chỉ là test-only negative fixtures; không chứng minh arbitrary Registry/token an toàn. Keccak collision resistance và EVM transaction rollback là assumptions.

## Findings

| ID | Severity | Vị trí | Kết quả / xử lý |
|---|---|---|---|
| P3-INFO-01 | INFO | CoordinatorHandler / StakingHandler và security fixtures | Thiếu integrated withdrawal execution, historical replay exploration và success-no-movement token mode; test-only improvements hoàn tất |
| P3-INFO-02 | INFO | PHASE3_ACCEPTANCE_MATRIX.vi.md | Nhiều rows vẫn ghi PLANNED dù Step 2 đã có local evidence; thêm bảng evidence cập nhật có giới hạn, không blanket PASS |

CRITICAL: **0**. HIGH: **0**. MEDIUM: **0**. LOW: **0**. INFO: **2**. Không xác nhận exploit trong production code ở phạm vi frozen model. Không sửa production contracts hoặc protocol semantics.

### P3-INFO-01 — phạm vi invariant/test chưa đủ rõ

- Contract/function: test `CoordinatorHandler.withdrawal`, `CoordinatorHandler` historical review paths; `StakingHandler.settle`; `StakingFaultToken.move`.
- Preconditions: người đọc coi handler đã kiểm tra tất cả withdrawal và replay integration chỉ vì suite PASS; invariant config `fail_on_revert=false`.
- Sequence: request/cancel withdrawal được generate nhưng coordinator handler không gọi withdraw; replay terminal review không nằm trong selectors. Staking handler dùng `require(!ok)` để probe double settlement; một assertion revert ở handler có thể bị fuzzer bỏ qua theo config, nên không dùng handler revert làm failure oracle duy nhất. Fault fixture có false return và lệch delta nhưng chưa có true return với zero movement hoặc explicit transfer revert.
- Impact: false confidence/coverage gap, không phải demonstrated custody exploit. Independent lock/bucket scans và deterministic replay tests hiện hữu đã giảm rủi ro nhưng không thay coverage bị thiếu.
- Current tests: staking suite có withdraw riêng; coordinator unit có stale/duplicate examples. Không có integrated executed-withdrawal ghost ledger hoặc explicit successful-no-op token negative test.
- Minimal fix: thêm executeWithdrawal + withdrawn/counter vào coordinator model; thêm historical replay selector với sticky `replayViolation`, assert trong invariant. Đổi staking replay probe sang sticky violation để không phụ thuộc handler revert. Thêm fault modes 10/11 và state/balance rollback checks; không đổi Foundry config hay production.
- Regression required/completed: §Tests bên dưới; invariant assertion nằm trong test contract, không bị `fail_on_revert=false` nuốt. Đây là cải thiện test, không tuyên bố tìm được double-settlement bug.

### P3-INFO-02 — acceptance evidence bị lệch trạng thái

- Vị trí: coordinator/fuzz/invariant/integration rows trong acceptance matrix.
- Preconditions/sequence: đọc row PLANNED tách khỏi Step 2 evidence report, suy ra chưa chạy local test hoặc ngược lại suy ra mọi permutation đã PASS từ tiêu đề chung.
- Impact: documentation ambiguity, không tác động on-chain.
- Current tests: không thể kiểm tra trạng thái tài liệu bằng contract tests.
- Minimal fix: append authoritative security-review evidence với actual names, giới hạn từng nhóm; giữ frozen conceptual rows để traceability. Frontend/Sepolia vẫn NOT STARTED/NOT RUN.
- Regression required: đối chiếu test names, command results và diff scope; không cần production test.

## Accounting proof theo transition

T=principal, L=lockedStake, Q=pendingWithdrawal, A=T−L−Q, N=activeReviewCount; B=100e6, P=10e6. SC=unpaid creator slash credits. Custody staking >= sum(T)+sum(SC), donation chỉ surplus.

| Operation | Preconditions | Delta thành công | Lý do giữ invariant |
|---|---|---|---|
| stake(x) | x>0, exact receipt x | T+=x, totalPrincipal+=x, A+=x, custody+=x | L/Q/N/withdrawal maturity không đổi; checked addition + rollback |
| requestWithdraw(x) | Q=0, 0<x<=A, timestamp bounded | Q=x, readyAt=now+48h, A−=x | L+Q<=T; không reserve locked stake |
| cancelWithdraw | Q>0 | Q=0, readyAt=0, A+=old Q | Không asset movement; re-request cần delay mới |
| withdraw | Q>0, now>=readyAt | T−=old Q, Q=0, readyAt=0, totalPrincipal−=old Q, custody−=old Q | A giữ nguyên, L<=T còn đúng; exact debit/credit hoặc toàn bộ rollback |
| lock(id,r,c) | coordinator, Absent ID, valid r/c, T>=100e6, A>=B, N<4 | L+=B, N++, A−=B; lock=Locked | Mỗi lock đúng B; Q không dùng làm collateral |
| settle decision | coordinator, Locked | L−=B, N−−, A+=B; lock=Settled | T/Q/SC không đổi; terminal ID không relock |
| settle timeout | coordinator, Locked | T−=P, L−=B, N−−, A+=B−P; SC[c]+=P | Vì A>=0 trước settlement và B>=P, L'+Q<=T'; slash không dùng Q hoặc bond khác; totalPrincipal−=P, totalSlashCredit+=P, custody không đổi |
| claimSlashCredit | own SC>0 | SC=0, totalSlashCredit−=old SC, custody−=old SC | Zero-first + guarded exact payout; failure restores credit |

Không underflow reachable với trusted coordinator: N và L được tạo/giảm cùng unique lock state. `remainingCapacity=min(4−N,A/B)` khi T>=100e6; cap và collateral độc lập. T100 accept A rồi B bị chặn; T200 accept A/B không còn available để withdraw hay C; T250 với hai locks/Q50 sau slash còn T240/L100/Q50/A90. Completed withdrawal không lấy lock còn lại. Release100 hoặc timeout release90 mở capacity ngay, vẫn cần A>=100 cho assignment mới.

Reward symbols: U=available, Z=reserved, F=refundable, K=rewardCredit, RP/RF=paid reward/refund, RD=funded. Tổng trên projects/wallets: **RD=U+Z+F+K+RP+RF**; custody >= U+Z+F+K.

| Operation | Delta | Protection |
|---|---|---|
| register | Exact RD+=2*n*10e6, U+=same | Creator verified, Funding only; transfer failure rolls back registration/totals |
| propose | U−=10e6, Z+=10e6 | One project slot; không lock stake |
| accept | Z giữ nguyên; bond locked | Current named invitation/snapshot + current staking state; lock failure rollback consent |
| cancel/expire | Z−=10e6, U+=10e6 | Current proposal ID/index deleted; replay rejects |
| decision | Z−=10e6, K+=10e6 | One Accepted -> terminal path; escrow forward/postcheck and stake settlement atomic |
| timeout | Z−=10e6, U+=10e6 | Không reviewer credit; fixed slash ở ledger staking riêng |
| close | U->F | Verified Completed/Refundable, no open proposal/review, Z=0, once |
| claim reward/refund | K->RP hoặc F->RF | Own identity, zero-first, exact custody/recipient deltas, guard |

Budget 2*n*R covers tối đa hai rewarded decisions/milestone vì baseline rejectionCount chỉ cho attempts 1/2 và mỗi canonical review ID terminal một lần. Re-proposals chỉ di chuyển U/Z, không chi tiền mới. Timeout trả reservation về U; attempt1 timeout + attempt2 decision dùng R và refund R khi terminal. Attempt1 approve dùng R, unused retry R refund sau finalize/close. Hai timeouts dùng zero rewards, full 2R refund sau cleanup. Không third attempt hay third reward reservation reachable trên real baseline escrow. K không bị creator reclaim; donations không tăng available budget. Integer amounts cố định raw6, không rounding path trong Phase 3 rewards/slashes.

## Access-control matrix — tất cả mutating public/external APIs

Mọi function sau đều `nonReentrant`; constructors thiết lập immutable bindings một lần, không runtime initializer. Views/getters public chỉ đọc state.

| Contract/function | Allowed caller | Required state | Assets/effects | External calls | Replay protection |
|---|---|---|---|---|---|
| Staking.stake | Anyone, own account | x>0 | exact token receipt -> own T | balanceOf, transferFrom, balanceOf | Mỗi call cần fresh token receipt |
| Staking.requestWithdraw | Principal owner | no Q, x<=A | reserve own Q | None | One pending request |
| Staking.cancelWithdraw | Principal owner | Q>0 | Q->A | None | Q cleared |
| Staking.withdraw | Principal owner | Q>0, mature | own principal payout | balanceOf/transfer, exact postqueries | Q/time cleared before payout |
| Staking.lock | Immutable coordinator | Absent ID, eligibility/cap | B bond/N | None | Permanent unique lock state |
| Staking.settleLock | Immutable coordinator | Locked | release B or slash P/credit bound creator | None | Settled state before effects |
| Staking.claimSlashCredit | Own credited beneficiary | SC>0 | own SC payout | guarded exact token payout | SC zero-first |
| Coordinator.registerProject | Registry creator | verified identity, Funding, supported terms, not enrolled | full prefund U | Registry/escrow getters, token receipt | exists permanent |
| Coordinator.proposeReview | Enrolled creator | live Submitted snapshot/window, empty slot, available R | U->Z only | Registry/escrow getters | open slot, terminal review record, per-attempt nonce |
| Coordinator.cancelProposal | Creator | current open proposal | Z->U | None | deleted proposal index/open flag |
| Coordinator.expireProposal | Anyone | open, expired or stale | Z->U, no slash | Registry/escrow getters | current proposal ID required |
| Coordinator.acceptReview | Named proposedReviewer | current proposal/time/snapshot, absent review, Z=R | Accepted + B lock | Registry/escrow getters, staking.lock | invitation closed/index deleted, immutable review ID |
| Coordinator.recordDecision | Assigned reviewer | Accepted, now<=D, rationale!=0, exact snapshot | Z->K, bond release | getters; exact escrow approve/reject; postcheck; staking.settleLock | review terminal + matching openReview |
| Coordinator.settleTimeout | Anyone | Accepted, now>D, reachable baseline state | Z->U, fixed P slash | getters; optional exact old timeout; postcheck/reconcile; staking.settleLock | Accepted required + terminal lock |
| Coordinator.claimRewards | Own credited reviewer | K>0 | own reward payout | exact token payout | K zero-first |
| Coordinator.closeProjectBudget | Anyone | terminal escrow, empty slot/Z0, not closed | U->creator F | Registry/escrow getters | closed permanent |
| Coordinator.claimProjectRefund | Project creator | F>0 (only close creates F) | own refund payout | exact token payout | F zero-first |

Permissionless timeout không chọn victim/beneficiary/amount: tất cả từ accepted review và collateral lock. Không exposed release/slash(amount,reviewer), transfer-to arbitrary recipient, generic target/calldata, admin override hoặc token recovery.

## Attempt/state/integration adversarial results

- Registry factory tạo real immutable escrows; getProject unknown reverts, project/escrow forward/reverse association permanent. `_identity` so sánh creator/escrow, reverse ID, code, escrow creator/token/reviewer==Coordinator trước quyền decision. Caller không truyền arbitrary target. Foreign project ID không lấy quyền creator khác; matching getter ABI không là trusted deployment evidence.
- Proposal giữ latest record/project; ID lookup deleted khi cancel/expire/accept. Nonce checked `++`, stale ID không accept invitation mới. Staking không bị gọi ở propose. Cancel-first -> accept fails; accept-first -> cancel fails. Reward reserve remains backed sau failed acceptance.
- Review identity hash full ABI tuple chain/coordinator/Registry/project/escrow/milestone/attempt. Cùng reviewer/milestone/attempt trên projects khác không chung lock/ledger. Attempt2 khác attempt1 cả khi evidence giống nhau. Attempt3 ID view có thể tính nhưng không tạo review; malformed index/absent ID reverts không mutate.
- Deadline D−1/D: decision valid, timeout fails; D+1: decision fails, timeout valid. Fuzz bổ sung cả transaction orderings, kiểm tra credit/slash/lock state. Terminal record chặn replay và conflicting settlement.
- Direct escrow timeout1 rồi retry trước reconcile: old settlement chỉ xử lý economics, không timeout retry; same/new evidence và deadline mới được giữ. Retry slot chưa mở trong coordinator cho đến old lock settle. Direct timeout rồi missed retry hoặc timeout2 terminal vẫn release old lock và cho budget cleanup.
- Escrow forwarding target là enrolled verified escrow và chỉ approve/reject/processMilestoneTimeout(milestone). Snapshot yêu cầu Active/current/Submitted, matching evidence/criteria/deadline/count; stale/settled/finalized/refundable không decision được. Downstream revert hoặc impossible poststate rollback outcome/open pointer/reservation/reward và lock; events trong reverted tx cũng không tồn tại.
- Accepted timeout pending thực thi baseline rejection đúng attempt. Reconcile rejects count regression, impossible combination, altered old pending deadline, unauthorized Approved/Released. Nguồn caller keeper không chọn reviewer/slash creator.
- `ReviewState`: Absent default; Accepted từ consent; DecidedApprove/DecidedReject/TimedOut terminal. `LockState`: Absent->Locked->Settled. ProposalCloseReason Cancelled/Expired/Stale đều reachable. Project registered/open->closed khi terminal; zero refund sau hai rewarded attempts hợp lệ, không unclaimable liability. Q cùng active locks hợp lệ, không tuyến tính reviewer enum.
- `_reconciled` Approved/Released attempt1 branches không reachable trong bình thường vì one-open-project rule: attempt2 authorized approval cần old attempt đã terminal. Đây là frozen defensive checks, không exploit/dead asset state; không xoá production code.

## Reentrancy, exact delta và static audit

Token transfers: staking deposit/withdraw/slash claim; coordinator register/reward claim/refund. SafeTransferLib checks false/no-return behavior; malformed data/reverting query fails. Inbound exact custody receipt, outbound exact custody debit AND recipient credit. Credit effects zero-first; all mutations guarded. Deposit credits sau transfer nhưng guard chặn same-contract cross-function callbacks. Coordinator->staking là separate guard hợp lệ; staking token callback vào guarded coordinator không thể mutate partial decision. MockUSDC không callback, không fee/rebase; dishonest balanceOf có thể fake cả checks, ngoài supported asset model.

Test modes bao gồm false, honest no-return, malformed, partial/extra credit, excessive/short debit, reverting query, callback, **true/no movement**, **explicit reverting transfer**. Failure restores balances/liabilities. Refund callback thử gọi khác function `closeProjectBudget` cũng bị guard, không chỉ duplicate claim. Donations là surplus không sweep; accidental unsupported assets không là tracked claimable balance.

Static search: Phase 3 không unchecked, assembly, delegatecall, tx.origin, block.number assumption, unsafe narrowing cast, payable/receive, selfdestruct hoặc generic executor. Low-level `.call` chỉ baseline SafeTransferLib với fixed IERC20 selectors; decimals dùng staticcall, getters static calls. Deletes chỉ Q/time, current proposal reverse index và consumed credit; permanent review/lock records không xoá. Storage aliases chọn qua authoritative key, không caller-controlled arbitrary pointer. Checked timestamp math + `_epoch` bound bảo vệ gateway calls; Phase 2 uint64 casts/unchecked rejection count giữ nguyên và bounded by baseline state machine ở realistic epochs. Epoch gần uint64.max vẫn fail closed, không practical current-chain lock finding.

Events có đúng IDs/wallets/amounts/attempts và <=3 indexed fields; DecisionForwarded/ReviewSettled sau forwarding/postcheck/lock settlement. Một số baseline/state events trước external calls vẫn rollback nếu tx fails: vị trí emit trước call tự nó không là bug. RewardPaid khác reward credit; StakeReleased timeout là B−P90, StakeSlashed P10. Event tests hiện hữu có vài tests chỉ assert event; separate state/balance tests và strengthened model bổ sung evidence, event assertion không substitute conservation.

## Liveness và accepted limitations

Không accept invitation: expiry/cancel unreserve, no slash/collateral; creator có thể re-propose nếu còn admission window. Creator intentionally chọn unstaked wallets hoặc không submit/propose là baseline liveness risk, không forced bond. Accepted disappear: after D anyone settle, fixed slash10/release90, retry bounded hai attempts. Stale proposal/budget cleanup permissionless, không scan; failed claims không chặn settle/other wallet payout. Capacity4 per wallet, không global scarce slot; collateral đúng mỗi assignment. Creator không cancel accepted hoặc clawback reward; reviewer chọn withdraw trước accept có thể làm accept fail nhưng không chiếm unbacked obligation.

Sybil wallets, creator secondary-wallet self-review, bribery/collusion, quality không objectively detectable. Bad approve có thể release contributors theo frozen escrow quyền reviewer, không arbitration/cooldown; không phân loại nó thành unauthorized code exploit. MockUSDC faucet khiến stake không real economic security. Late keeper không tăng slash, keeper không có fee/inclusion guarantee. Outage/censorship vẫn có thể objective slash. Immutable bugs không admin rescue; new version future only. Forced ETH/wrong-token donation không recovery API; voluntarily donated surplus không tracked liability. Không thay architecture vì các accepted limits này.

## Tests bổ sung và coverage limits

| Actual test / change | Threat / invariant |
|---|---|
| testFuzzDeadlineOrderingHasOneTerminalOutcome | D−1/D/D+1, both orderings, timeout XOR decision, reward/slash exclusive |
| testOldTimeoutReplayCannotMutateAcceptedRetry | Old timeout/decision/release/reward attempt while new retry active; INV-V3/S4/R3 |
| testCrossProjectSlashPendingWithdrawalAndCapacityReuse | Distinct project locks, Q survives slash, withdraw only Q, immediate capacity reuse; INV-S1/S2/S6 |
| testInvalidIndexAndUnacceptedAttemptIdsCannotMutateLedgers | max index, attempt2/3 absent, zero review ID, unchanged state |
| testSuccessfulNoOpAndRevertingTransfersCannotCreateOrConsumeLiabilities | Register/reward payout true no movement/revert; exact rollback |
| testRefundExactDeltaAndCrossFunctionCallbackProtection | Refund no-op failure, cross-function guard, exact payout/duplicate claim |
| testSuccessfulNoOpOrRevertingDepositCannotCreditPrincipal | No ghost principal from no-op/revert |
| testTimeoutForwardRevertRollsBackAllLedgers | Timeout external-call failure preserves accepted lock, reservation, principal and credits |
| Existing two-milestone test extended with old decision/timeout replay | Cross-milestone stale IDs cannot settle active next milestone |
| Existing testPayoutFailureRollback extended modes10/11 | Withdraw/slash-credit true no movement/revert restore balances |
| Coordinator invariant executeWithdrawal/replay + ghost withdrawn + sticky failure | Generated integrated withdrawal and terminal-history probes; independent reward/lock ledgers |
| Staking invariant sticky replay failure | Replay success cannot be hidden by handler revert under fail_on_revert=false |

Existing tests cover actual real Registry/escrow integration, two sequential milestones/full budget, approve/reject/retry/terminal refund, consent/cap4, fault atomicity. Coordinator invariant remains one reviewer/six one-milestone projects, staking invariant three wallets; not exhaustive multi-creator/multi-reviewer/multi-milestone state-space proof. Valid transitions seeded to avoid all-revert tests; counters demonstrate withdrawal/decision/timeout paths occurred, not that all random calls succeed. Expected caught protocol reverts are not reflected in outer handler revert counts. Domains bounded explicitly; fault reachability fuzz skips reachable combinations, its PASS proves tested negative cases only. Baseline escrow invariant catches expected reverts and lacks success counters, so use its conservation assertions with Phase 3 deterministic integration paths, không sửa Phase 2 tests. No comparative gas benchmark or frontend/reorg/live deployment evidence; mutations are statically O(1).

## Validation evidence

Solidity0.8.30; local Forge1.7.1; config unchanged fuzz512, invariant256/depth64. Full-suite seed `0x20261005`.

- `forge build --root contracts`: PASS, compiler/lint warnings reviewed (expected timestamp policy, known baseline casts, test-only transfers). No compiler error.
- Full contract suite: **121 PASS / 0 FAIL / 0 SKIP**, 12 suites; includes all ReviewerStaking, ReviewCoordinator, security, fuzz and invariants plus unchanged Phase 2 regressions.
- Eight added concrete test functions, existing fault/multi-milestone tests expanded, two invariant handlers strengthened. No vanity duplicate inherited suite.
- Six invariants (four baseline + staking + coordinator), each256 runs/16,384 calls. Zero outer handler reverts for recorded full run; caught expected protocol reverts remain intentional.
- Targeted ReviewerStaking seed `0x03`: 23 PASS / 0 FAIL. Targeted ReviewCoordinator seed `0x03`: 60 PASS / 0 FAIL (final test sources).
- Modified Solidity files formatting PASS; `git diff --check` PASS.
- Repository-wide `forge fmt --check`: existing FAIL only `test/MilestoneEscrow.t.sol` under local1.7.1; preserved byte-for-byte. CI uses1.8.4; this review does not claim a new CI run or change prior CI evidence. Not a contract-core exploit/blocker.
- Repository has no configured additional contract security analyzer command; Slither/Semgrep unavailable in PATH. Forge lint/static source/access review performed. No tool-install/network scope expansion.
- Foundry signature-cache read-only warning outside workspace affects optional cache persistence, not test execution.

Full local logs for this session: `/tmp/trustlaunch-security-build.log`, `/tmp/trustlaunch-security-full.log`, `/tmp/trustlaunch-security-staking.log`, `/tmp/trustlaunch-security-coordinator.log`, `/tmp/trustlaunch-security-format-all.log`. Logs are ephemeral local artifacts; document records commands/results, not durable CI evidence.

## Git/scope và verdict

Production source, interfaces/libraries, Phase 2 tests/deployed semantics/tag, A/B/C historical evidence, Foundry config, frontend, deployment scripts untouched. At start unrelated untracked `frontend/poc/` và `frontend/public/assets/trustlaunch-brand-source.png.png`; giữ nguyên. Không commit/push/tag, deploy hoặc network transaction.

Changed: ReviewCoordinator.t.sol, ReviewCoordinator.security.t.sol, ReviewCoordinator.reachability.t.sol, ReviewerStaking.security.t.sol, StakingFaultToken.sol, hai Phase 3 invariant tests, acceptance matrix; created report này. Final diff/status reviewed locally; no production fix required.

**PHASE 3 CORE SECURITY REVIEW = PASS**

**NO CRITICAL/HIGH BLOCKERS**

**READY FOR FRONTEND DESIGN**

CRITICAL findings: 0; HIGH findings: 0; MEDIUM findings: 0; LOW findings: 0; INFO findings: 2 (test/doc improvements addressed).

Full test result: **121 PASS / 0 FAIL / 0 SKIP**.

**PHASE 3 FRONTEND = NOT STARTED**

**PHASE 3 SEPOLIA ACCEPTANCE = NOT STARTED**

**PHASE 3 = IN PROGRESS**
