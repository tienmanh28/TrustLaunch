# TrustLaunch — Full system audit 2026-10-06

## Executive summary và phạm vi

**FULL SYSTEM AUDIT = BLOCKED; GATE 4C = DO NOT CONTINUE.** Có 0 CRITICAL, 2 HIGH, 3 MEDIUM, 3 LOW, 3 INFO. Đây là đánh giá engineering độc lập của worktree hiện tại, không phải chứng nhận bảo mật tuyệt đối. Không sửa sản phẩm, tạo tests mới, ký/gửi transaction, deploy, commit hoặc push. PDF cuối chưa được tạo.

HEAD **`f1827f9787bda60a2731604ac13f5d201af0f5ad`**. Ngày 2026-10-06 Asia/Saigon. Worktree khác HEAD: create-form/reviewGateway đã sửa từ trước, reviewPolicy.ts và Gate4 evidence chưa tracked. Kết luận áp dụng **HEAD + các thay đổi có sẵn**, không chỉ snapshot commit. Input hashes nằm trong [input-sha256.json](./evidence/full-system-audit-2026-10-06/input-sha256.json).

Điểm chặn: Phase3 enrollment-before-activation chỉ là UI guard. Escrow immutable cho phép mọi địa chỉ activate khi đủ goal; Coordinator từ chối enroll sau activation. Test có sẵn đã thực thi đúng tình huống này. Không có theft đã chứng minh; có mất khả năng review bình thường và bắt buộc timeout/refund. D hiện contribution0, nên chưa ở trạng thái bị khai thác. Việc enroll trước mọi funding giảm risk của D; không sửa invariant toàn hệ thống. Quy tắc audit yêu cầu HIGH state-machine finding chặn Gate4C cho đến review/remediation/explicit risk decision riêng.

## Git / inventory

```text
M frontend/src/blockchain/reviewGateway.ts
 M frontend/src/pages/SepoliaCreateProjectPage/SepoliaCreateProjectPage.test.tsx
 M frontend/src/pages/SepoliaCreateProjectPage/SepoliaCreateProjectPage.tsx
?? docs/PHASE3_FRONTEND_DESIGN.vi.md
?? docs/PHASE3_SEPOLIA_GATE4_PROJECT_D.vi.md
?? docs/evidence/full-system-audit-2026-10-06/
?? docs/evidence/phase3-sepolia/gate4/
?? frontend/poc/
?? frontend/public/assets/trustlaunch-brand-source.png.png
?? frontend/src/blockchain/reviewPolicy.ts
```

Không stage/delete các file để làm sạch status. `frontend/poc/`, ảnh `trustlaunch-brand-source.png.png`, `PHASE3_FRONTEND_DESIGN.vi.md` là intentional untracked theo yêu cầu; Gate4 docs/evidence và reviewPolicy là additional existing untracked, cần đưa vào handoff sau task khác được phép commit. Không coi chúng là sản phẩm mới do audit tạo.

| Khu vực | Vai trò / kiểm tra |
|---|---|
| contracts/src | Registry factory, escrow baseline, MockUSDC, Coordinator, staking, IERC20, safe-call và guard; không proxy/admin setter |
| contracts/test | unit/fuzz/security/reachability + 3 invariant harnesses; fault tokens và fake bindings chỉ test |
| contracts/script, deployments | deployment/export/smoke; Sepolia Phase1/2 manifests + ABIs; không chạy scripts broadcast |
| frontend/src/blockchain | ABI/config, bigint models, RPC pool, wallet discovery/reconnect, gateways, historical snapshot |
| frontend/src/features/reviewer | account/session lifecycle, confirmations, enrollment, proposals, decisions, cleanup và financial claims |
| frontend/src/pages | Demo tách Sepolia routes; create/shared escrow/reviewer/project dashboards |
| frontend/src/indexer | Bun SQLite replay store + sync; không có root indexer/ directory |
| frontend/scripts, cloudflare | preflight/verification, local indexer, metadata pinning service/Worker; production static website |
| docs, docs/evidence | designs, journal, phase acceptance, receipts, snapshots, local/browser history; inventory đầy đủ trong evidence |
| .github/workflows/ci.yml | frontend scripts/tests/indexer/build/runtime; forge fmt/build/test |
| frontend/poc | intentional experimental prototype; không production source of truth |

Không đọc/in metadata secrets, `.env` private, wallet keys hoặc token. Public config trong `.env.example`/manifests được đọc. Không phát hiện duplicate production contract implementation trong src. Demo mock catalog cố ý thuộc Demo; không bằng chứng fallback mock financial state trong Sepolia gateways. Generated out/cache/dist là validation artifacts; không commit.

## Validation độc lập

| Lệnh / suite | Kết quả |
|---|---|
| forge test | 121 PASS /0 FAIL /0 SKIP, 12 suites |
| MilestoneEscrow unit/fuzz/invariant | 22 /3 /4 PASS |
| ProjectRegistry + DeployProjectRegistry | 8 +1 PASS |
| ReviewerStaking unit/security/invariant | 16 /6 /1 PASS |
| ReviewCoordinator unit/security/reachability/invariant | 40 /13 /6 /1 PASS |
| npm test (Vitest) | 415 PASS, 42 files; excludes SQLite store/sync |
| bun run test:indexer | 6 PASS, 2 files, 21 assertions |
| npm run lint | PASS = tsc --noEmit (typecheck, không ESLint) |
| deployment/phase2/pinning script typechecks | PASS |
| npm run build | PASS |
| bun run check:public-runtime | PASS, không local API/Anvil trong built production assets |
| forge fmt --check (contracts cwd) | **FAIL** test/MilestoneEscrow.t.sol |
| git diff --check | PASS trước output docs; chạy lại sau ghi docs |

Logs được lưu trong `docs/evidence/full-system-audit-2026-10-06/`. 421 =415 frontend +6 indexer; không 421 Vitest. Build hiện tại không tự chứng minh deployed production identical hoặc Phase3 build env enabled. Chưa chạy browser wallet writes, full real-wallet race matrix hoặc Sepolia future economic acceptance.

## Contract audit và security boundaries

Registry: ID keccak256(abi.encode(creator,slugHash)); strict slug, duplicate/metadata limits; constructor token has code; new escrow receives immutable creator/reviewer/terms. Metadata hash là commitment, không xác minh truth. Không enrollment hoặc token transfer trong create. New factory code có thể bị gọi ngoài UI với Coordinator reviewer và unsupported terms; chỉ enroll mới kiểm policy. Không sửa legacy semantics.

> **Bổ sung 17/12/2026 (review D7, G2-H1 HIGH):** sau bản sửa HIGH-1 bên dưới, hệ quả của câu trên không chỉ là "không enroll được". Escrow có binding nhận góp vốn trước khi enroll; nếu đã góp đủ `fundingGoal` mà chưa enroll thì `activateProject` revert `EnrollmentRequired`, `triggerFundingRefund` revert `FundingGoalExceeded`, và `claimRefund` cần Refundable, nên **tiền bị khoá**. Nếu terms khác 48h, enroll không bao giờ thành công, nên khoá vĩnh viễn. Chi tiết, PoC, guard UI và hướng sửa v2: `docs/KNOWN_LIMITATIONS.md` §9.

Escrow: creator-only evidence/withdraw, immutable reviewer-only approve/reject; contribute deadline inclusive, exact goal cap theo actual received; activation/finalize/timeout/refund-trigger permissionless. Một retry, rejectionCount tối đa2 từ guarded transitions. Finalize tạo credit; withdraw mới transfer. Refund denominator giảm theo principal; claimant cuối nhận dust. RefundPool=contributions−releaseCredit, giữ creator credit độc lập. Safe-call + nonReentrant transfer flows. Escrow không exact recipient-delta cho payouts và không decimals constructor check: accepted Phase2 supported-MockUSDC boundary, không universal fee/rebase token guarantee. uint64 deadline casts có extreme-time truncation trên legacy terms; Coordinator `_epoch` chặn supported Phase3 epoch. Không được retroactively tuyên bố mọi Phase2 timestamp/token được hardened.

Staking: onlyCoordinator lock/settle; immutable child binding, decimals6; principal là tổng balance ledger gồm L/Q; Q không cộng lại vào T. Fixed B100, slash10; available=T−L−Q; current capacity≤4 và collateral. Pending withdrawal không blanket-disable eligibility nếu remaining available còn đủ bond (testWithdrawalAfterProposalRecheckedAtAcceptance). Atomic locks và terminal states ngăn duplicate/slash replay. Pull creator compensation; exact transfer custody/recipient delta. Không arbitrary caller amount/destination trong settlement.

Coordinator: register creator-only, trusted registry identity/reverse mapping/token/reviewer and Funding/Pending/48h terms; exact2*n*R transfer. Proposal reserves10, không stake-check tới accept. Review ID domain includes chain/coordinator/registry/project/escrow/milestone/attempt; proposal nonce prevents reused invitations. Accept locks B100 atomically. Decision authorizes assigned reviewer, snapshot/time/rationale; reward10 cho cả approve và reject; postcondition validates forwarded escrow state; failed external call rolls back all ledgers. Timeout>D settles once, no reward, releases reservation, slash10; old attempt reconciles actual reachable escrow state without timing out a newer submission. Budget cleanup terminal/no pointers/no reserve, followed by creator pull refund. Reward claims không bị clawback khi budget close.

Threats: creator/Sybil reviewer collusion, cheap faucet stake và dishonest judgments được ADR chấp nhận; hash không truth/availability guarantee. Front-run cancellation/accept và deadline ordering fail atomically; front-run pre-enrollment activation là FSA-H01. Compromised UI có thể xây calldata khác: contract guards không substitute signing inspection. RPC/indexer/cache/wallet là trust boundaries; direct canonical chain reads có thẩm quyền, keeper inclusion không guarantee.

## Cross-contract invariants

| Invariant / lý do | Code enforcement | Test source | Status |
|---|---|---|---|
| Coordinator custody ≥ available+reserved+refundable+rewardCredit; donations có thể làm > | register/credit/close/claim exact deltas | ReviewCoordinator.invariant model equality without donations | IMPLEMENTED CORRECTLY |
| Staking custody ≥ totalPrincipal+totalSlashCredit | stake/pay/settleLock | ReviewerStaking.invariant; coordinator cross-ledger | IMPLEMENTED CORRECTLY |
| T=deposits−slash−withdrawn; T=A+L+Q | availableStake/requestWithdraw/settle | invariant handlers | IMPLEMENTED CORRECTLY |
| L=active*100; active≤4; Q≤T−L | lock/settle/requestWithdraw | capacity + withdrawal + cross-project tests | IMPLEMENTED CORRECTLY |
| Proposal XOR review; reserve10 iff open pointer | propose/accept/_release/_clear | Coordinator invariant | IMPLEMENTED CORRECTLY |
| No duplicate reward/slash/refund | terminal state, delete credit, refundable0 | unit/security/invariant | IMPLEMENTED CORRECTLY |
| Legacy projects cannot enroll if reviewer != Coordinator | _identity | testWrongEscrowReviewerCannotEnroll | IMPLEMENTED CORRECTLY |
| Phase3 cannot activate without enrollment | only frontend guardActivation | testAtomicRegistrationFailureAndLateEnrollment exposes bypass | **FIXED LOCALLY — NOT DEPLOYED / H01** |
| No expired accept, decision<=D, timeout>D | explicit timestamp guards | accept boundary, decision deadline tests | IMPLEMENTED CORRECTLY |
| Approval≠transfer; enrollment≠fund; fund≠activate; finalize≠withdraw | distinct calls/custody/credits | gate4 receipts + contract unit | IMPLEMENTED CORRECTLY |
| Escrow conservation: totalContributed=creatorWithdrawn+totalRefunded+tracked escrow obligations | release/refund ledgers, exclude donations | MilestoneEscrow.invariant/fuzz | IMPLEMENTED CORRECTLY supported token |

## State machines trực tiếp từ code

```mermaid
stateDiagram-v2
    [*] --> Funding
    Funding --> Active: goal reached + activateProject (permissionless)
    Funding --> Refundable: after deadline and goal not reached
    Active --> Completed: finalize last approved milestone
    Active --> Refundable: missed submit/retry or second rejection/timeout
```

Project enum 0 Funding,1 Active,2 Refundable,3 Completed. Milestone enum 0 Pending,1 InProgress,2 Submitted,3 Approved,4 Rejected,5 Released,6 Failed; TS numeric gating matches current order. Pending→InProgress at activation/next finalize; InProgress→Submitted by creator≤submission deadline; Submitted→Approved/Rejected via reviewer≤review deadline; first reject/timeout→Rejected c1→Submitted attempt2 by creator≤retry deadline; second→Failed+Refundable. Approved→Released finalize, never revert to Submitted. Missed submit/retry→Failed+Refundable.

Enrollment Absent→exists Funding-only; remains exists until budget close sets closed; no de-enroll. Proposal Absent→Open→Cancelled/Expired/Stale/Accepted; latest retained proposal only, history events. Review Absent→Accepted→DecidedApprove/DecidedReject/TimedOut; no accepted cancellation/reassignment. Terminal review ID never reusable. Lock Absent→Locked→Settled; settlement releases100 or slash10/release90. Withdrawal NoRequest→Pending(Q,W)→cancel or withdraw at timestamp≥W; top-up does not reset W; partial pending permits accept if available100 remains. Retry≤2 escrow attempts, unaccepted proposal cancel/expire does not consume an attempt or reward.

Unreachable AuthorizedReview2 Approved while old Review1 still open is covered by coordinator reachability fixtures/post-state checks; mock impossible states are not Sepolia facts. No on-chain event directly signals Completed after last finalize beyond finalization plus getters.

## One-milestone economic ledgers (mUSDC)

Budget20 enters Coordinator at enroll; reviewer deposits own principal separately. Table before pull claims; terminal cleanup only when project actually Completed/Refundable and no open obligation.

| Case | Budget in | Locked bond | Reward credited | Slash / creator credit | Available budget → terminal refund | Reconciliation |
|---|---:|---:|---:|---:|---:|---|
| A first approval |20|100→0|10|0|10|20=10 reward+10 unused; creator release1 only on finalize |
| B first rejection |20|100→0|10|0|10, not yet refundable|Retry pending; budget unavailable for refund until terminal |
| C first accepted inactivity |20|100→0|0|10/10 in staking|20, not yet refundable|Budget remains20; reviewer principal100→90 |
| D rejection then retry approval |20|100 each accepted attempt→0|20 total|0|0|20=20 reward; different reviewer permissible |
| D timeout then retry approval |20|100 each→0|10|10/10|10|Budget20=10 reward+10 unused; slash separate |
| E timeout then retry timeout |20|100 each→0|0|20/20|20|Needs top-up or another reviewer: first reviewer90 insufficient second bond |
| F cancel proposal |20|0|0|0|20 after release reservation|During open proposal available10/reserved10 |
| G expire proposal |20|0|0|0|20 after cleanup|Expiry alone does not move reserve until call |
| H ineligible before accept |20|0|0|0|available10/reserved10 until cleanup|Accept reverts atomically, no lock/reward |
| I request withdraw |20|depends accepted locks|unchanged|unchanged|unchanged|Q reserved within T, no token out until mature pull; cannot request locked100 |
| J terminal unused |20|0 required|0/10/20|independent|20/10/0|close moves available→refundable; claim custody decreases exactly |

Claimed reward reduces credit and custody same amount; creator refund likewise; compensation reduces staking credit/custody. Released bond is ledger availability, not token transfer. B then second rejection rewards20 and terminal contributor refund1. First timeout without any accepted reviewer has no slash; escrow timeout can proceed without coordinator review; budget20 ultimately unused.

## Frontend / wallet / signing audit

Critical Phase3 readProjectReview pins blockNumber across registry, token, escrow, staking, coordinator policy and verifies block hash. ReviewerGateway verifies binding/capacity model. executeReview and financialClaims compare fresh amount/attempt, inspect retained provider/account/chain and session generation before and after simulation. No auto-approve→enroll, faucet→stake, fund→activate or hidden multicall seen in action dispatch.

WalletProvider implements passive EIP6963 discovery, MetaMask preference, retained selected object, account/chain inspect and bounded request timeout. useReviewerAccount invalidates unsigned state on changes; submitted hash retains original sender, receipt block floor prevents old snapshots. Reconnect is explicit. Legacy gateway rechecks account/chain after simulation; only activation has internal session-event latch. Create snapshots terms/metadata, confirmation and explicit wallet simulation; input fields remain editable while busy but closure captures signed input; receipt validates terms. Index React keys with controlled fields did not demonstrate stale value serialization; missing middle-removal test remains listed below.

runTransaction preserves submitted hash for confirmation_unknown and requires success receipt. Generic readableError exposes shortMessage; reviewerError maps custom failures and keeps diagnostic. Replacement hashes are not surfaced via onReplaced: FSA-M03. No hash persistence across reload by design, UI explicitly warns copy before navigation; it is an intentional limitation, not blockchain duplicate-claim risk. Native window.confirm contains full create signing terms but mobile display may require scrolling; no fresh real-wallet browser evidence here.

| Wallet-write family | Read→simulate→sign | Receipt/readback | Limitation |
|---|---|---|---|
| Registry create | RegistryGateway + creator/chain twice; metadata bytes and terms | ProjectCreated decoder + registry/escrow terms | no canonical receipt hash check / minimum receipt block in this gateway; not separately reproduced reorg |
| approve/contribute/faucet/evidence/activate/timeout/finalize/creator withdraw/contributor refund | SepoliaGateway dispatch, explicit target/action; activate additionally guardActivation | runTransaction then page refresh/history | full same-block preflight only on activation, contract authoritative guards elsewhere |
| stake approve/stake/request/cancel/withdraw | ReviewerGateway pinned snapshot + eligibility/amount + session | receipt and block-floor refresh | pull withdrawal only at chain maturity |
| budget approve/register/propose/cancel/expire/accept/decision/settleTimeout | executeReview same-block fresh reasons + simulation + provider/session | canonical receipt block hash + fresh snapshot | no universal event-decoding assertion for every write; getters are authoritative |
| claimRewards/claimSlashCredit/closeProjectBudget/claimProjectRefund | financialClaims fresh exact amount + permission checks | canonical receipt hash + fresh ledgers | unused budget distinct compensation and contributor refund |

## Full user journey / traceability

Routes: C=`/sepolia/create`; P=`/sepolia/projects/:projectId` embedding escrow/reviewer panels; R=`/sepolia/reviewer`. Tests referenced are actual suite files, not invented individual assertions. Sepolia proofs for future steps are absent.

| Journey / actor / prerequisites | Route / function | Token / state / event | Coverage / failure / docs |
|---|---|---|---|
| A legacy create / creator future deadlines valid metadata | C Registry.createProject reviewer EOA | no tokens; new Funding; ProjectCreated | Registry/create-page/gateway tests; duplicate/invalid role/terms; Phase2 C acceptance |
| B Phase3 create / creator supported config | C same function reviewer Coordinator | no budget transfer; Funding; ProjectCreated | create-page canonical D calldata test; periods/binding; Gate4A |
| C approve budget / creator balance20 | P MockUSDC.approve(Coordinator,20e6) | allowance only; Approval | enrollment tests; wrong wallet/spender; Gate4B |
| D enroll / creator Funding/Pending + balance/allowance | P Coordinator.registerProject |20→Coordinator; exists; RewardFunded/ProjectRegistered | atomic/late tests; allowance failure; Gate4C prepared only |
| E contribute / contributor Funding≤deadline + escrow allowance | P escrow.contribute |1→escrow; Funding remains; ContributionReceived | escrow unit/fuzz + gateway; goal overflow; Phase2 B |
| F activate / UI creator, on-chain anyone goal full | P escrow.activateProject |no token; Funding→Active; ProjectActivated | activationGuard + H01; no enroll check in escrow; Phase2 B |
| G faucet / reviewer cooldown/cap | R/P token.faucet |mint1000; FaucetClaimed/Transfer | escrow token tests/gateway; cap/cooldown; Phase2 faucet history |
| H stake / reviewer balance+staking allowance | R staking.stake |100→staking; principal+100; ReviewerStaked | staking unit/security/invariant; exact-delta failures; Step1 |
| I invite / creator enrolled Submitted≥24h remaining | P/R proposeReview |reserve10; ReviewProposed | proposal tests; invalid reviewer/outstanding; Step2 |
| J accept / proposed wallet stake/capacity/current snapshot | R/P acceptReview |lock100 no transfer; ReviewAccepted/StakeLocked | accept boundary/capacity/withdraw tests; Step2 |
| K evidence / creator active current milestone deadline | P submitEvidence |no transfer; Submitted; EvidenceSubmitted | escrow/evidence tests; hash/URI/retry; Phase2/Step4 |
| L approve / assigned reviewer accepted≤D | R/P recordDecision(true,rationale) |credit10 release100; Approved; DecisionForwarded/ReviewSettled | decision tests; stale/unauthorized; Step3 |
| M reject / same permissions | R/P recordDecision(false,rationale) |credit10 release100; Rejected c1 or Failed c2; same events | unit/decision; retry constraints; Step3 |
| N inactivity / anyone accepted>D | P/R settleTimeout; escrow timeout separately permissionless |slash10→creator credit; reward reserve returned; ReviewSettled/StakeSlashed | timeout/reconciliation; exactD prohibited; Step4 |
| O retry / creator Rejected c1≤retry deadline | P submitEvidence new hash |no token; Submitted attempt2; EvidenceSubmitted | retry tests; c2/expired; Step4 |
| P finalize / anyone Approved | P finalizeMilestone |credit1 no transfer; Released/Completed; MilestoneFinalized | escrow unit/invariant; duplicate; Phase2 B |
| Q creator withdraw / creator credit>0 | P withdrawReleasedFunds |1 escrow→creator; CreatorWithdrawal | financial/escrow; replay; Phase2 B |
| R reward / reviewer credit>0 | R/P claimRewards |10/20 Coordinator→reviewer; RewardPaid | financialClaims/coordinator; no credit/replay; Step5 |
| S slash credit / creator credit>0 | R/P claimSlashCredit |10/20 staking→creator; SlashCreditClaimed | staking + financialClaims; unauthorized destination unavailable; Step5 |
| T unused budget / terminal clean then creator claim | P/R closeProjectBudget then claimProjectRefund |available→refundable, separate pull; ProjectBudgetClosed/RewardRefunded | coordinator/financialClaims; outstanding review; Step5 |
| U contributor refund / Refundable principal>0 not claimed | P claimRefund |unreleased pool pro-rata; RefundClaimed | escrow fuzz/invariant; replay/dust; Phase1/2 refunds |

Important ordering: evidence K precedes invitation I/accept J in this implementation, since proposals snapshot submitted evidence. Invitation before evidence is not supported; listing flows alphabetically does not change protocol order.

| Design requirement | Code / component | Test | Classification |
|---|---|---|---|
| hybrid Creator/Reviewer/Observer IA | router + SepoliaReviewerPage + project panels | reviewer page/component | IMPLEMENTED CORRECTLY locally, production disabled: H02 |
| fixed economics + separate enrollment | reviewPolicy/reviewGateway/ReviewEnrollmentCard | enrollment/create/ReviewCoordinator | IMPLEMENTED CORRECTLY supported path; H01 system boundary |
| one default milestone + add/remove + budget2*n*10 | SepoliaCreateProjectPage / reviewerBudget | one/add/remove + canonical serialized test | IMPLEMENTED CORRECTLY worktree; production DIFFERENTLY |
| same-block critical reads | readProjectReview/ReviewerGateway | gateway/read/model/reorg | IMPLEMENTED CORRECTLY Phase3; PARTIAL legacy families |
| wallet invalidation/reconnect/preserve submitted hash | useReviewerAccount/walletProvider | walletProvider/reconnect/lifecycle | IMPLEMENTED CORRECTLY in-session; persistence intentionally absent |
| decision boundary and error mapping | reviewModel/reviewerModel/executeReview | reviewDecision/reviewTimeout | IMPLEMENTED CORRECTLY supported custom errors |
| cancellation/expiry cleanup | cleanupReasons/executeReview | enrollment/reviewGateway | IMPLEMENTED CORRECTLY; expiry does not auto cleanup |
| claims and terminal budget | financialClaims/FinancialClaimCards | financial and coordinator unit | IMPLEMENTED CORRECTLY locally; Sepolia NOT RUN |
| a11y focus trap | ReviewConfirmation vs shared Modal | lifecycle components | IMPLEMENTED PARTIALLY; L02 |
| all role/mobile real-wallet/browser journeys | route CSS + historic evidence | current browser attempted separately | IMPLEMENTED PARTIALLY: wallet-free browser renders verified; actual wallet journeys not repeated |
| NFT/signature credentials/vesting/governance | roadmap proposed only | no accepted implementation evidence | NOT IMPLEMENTED / WAITING FOR FUTURE PHASE |

This table is subsystem traceability, **not exhaustive acceptance of every row** in PHASE3_FRONTEND_DESIGN or acceptance matrix. Rows still PLANNED there remain unverified until dedicated evidence. Older initial design categories are not automatically OBSOLETE; ADR supersedes first-come/cooldown/subjective slash concepts as documented.

## ERC20 / 6-decimal / time audit

On-chain amounts use integers; reviewer input parser regex≤6 places + parseUnits6; budget calculation bigint; stipend/slash each10e6, bond/min100e6. Create goal/allocation and contribution use parseUnits6 without equivalent input precision validation (M02). No floating point found feeding these calldata; however exact library rounding silently changes input. `Number(formatUnits(...))` escrow display can lose precision at large values; display-only, no proof of calldata contamination. Dates convert Number(timestamp)*1000; practical Sepolia timestamps safely represented, Solidity uint64 theoretical range not JS Date supported. Chain timestamps govern actions, browser clock not authority. funding/submission/retry valid at equality, timeout only after; withdrawal valid at equality. Reviewer labels explicitly Asia/Ho_Chi_Minh; legacy date display browser-local needs clear timezone when teaching.

## Indexer / ABI / event audit

SQLite store consumes ProjectCreated plus escrow event ABI; `(txHash,logIndex)` keyed replay validates conflicting payload/chain/cursor; sync checks cursor canonical block, each event block hash, sorted log order and transactional page application. Reorg fails closed requiring replay, not automatic fork repair. New escrow addresses queried same page. Direct RPC and static historical snapshot remain production read model; no hosted SQLite required. No coordinator/staking/token event handler in this legacy indexer (I03); Phase3 uses direct getters/logs. Missing event history must not be reported as absent action. Event names/indexed project/reviewer slots in coordinator/reviewer ABIs match Solidity in inspected gateways and ABI tests. Event decoding gate receipts independently confirms sender/topic/project; general exhaustive ABI byte-for-byte comparison not performed for every artifact. MockUSDC frontend ABI has no events; historical gate4 fork correctly used compiled ABI for token logs.

## Fresh Sepolia state / evidence integrity

Fresh public read-only RPC block **11852100**, hash `0x8c5fe5e936596c2b4071efe16cafc75fefcd4232db64874aa5f45d3cdd8afd2e`, observed `2026-10-05T23:44:13.519Z`. All reads pinned; canonical block hash rechecked. [Live evidence](./evidence/full-system-audit-2026-10-06/live.json); [bytecode comparison](./evidence/full-system-audit-2026-10-06/bytecode.json). Registry/token/coordinator/staking/D escrow runtime match source outside compiler immutable slots; public immutable getters checked separately. No secret RPC provider used.

Registry count4. A Funding, B Completed, C Funding; original human reviewer retained; all legacy enrollments absent. D Funding, milestone0 Pending, one allocation1, goal1, contribution/custody0, reviewer Coordinator, periods48h, dates canonical. D enrollment/proposal absent. Creator balance1900, Coordinator allowance20. Coordinator custody/global ledgers0; staking custody/total principal/slash credit0. Does not imply every address stake mapping was independently enumerated.

Gate4A receipt SUCCESS tx `0x2c9b6996a8af8f8b9656dd850f1ed5a2cb3f52d7dfb2a3ceb5e0e973dfe8b3d1`, block11851922; from creator to Registry. Gate4B SUCCESS `0xdfc408ea9bcadd01fe8665f477e3d2f71c9e47cdf1a968d0af9b8adc1ec7f9ef`, block11852018; from creator to token. Archived receipt data compared to live logs/address/hash/block in evidence validation. Approval did not move20 into Coordinator: custody0 + current balance1900 consistent with archived pre-state. Historical before/after balance causality requires archived snapshots, not a current getter alone.

| Evidence group | Integrity classification | Scope / limits |
|---|---|---|
| Gate4A/B tx/receipt/project/approval | VERIFIED via live receipts + current pinned identity/state | Browser intention/control not proved by receipts |
| Gate4C preflight/bytecode/unsigned calldata | VERIFIED historical snapshot; latest enrollment still absent | Prepared does not mean executed |
| Gate4C fork simulation | PARTIALLY VERIFIED: stored local artifacts + contract tests | Not rerun fork; local tx never Sepolia completion |
| A/B/C isolation | VERIFIED current registry/reviewer/state versus gate1 baseline | No mutation by this task; not every historical storage slot |
| gate1/2/3 screenshots/reports | PARTIALLY VERIFIED documentary evidence | Current five-code match independently repeated; historical browser not recreated |
| remaining Phase1/2 evidence archive | PARTIALLY VERIFIED inventory/JSON/dated reports | Not every historic receipt re-fetched; do not blanket VERIFIED entire archive |
| future Gate4C/D/E/Gate5 acceptance | UNVERIFIED / NOT EXECUTED | No invented receipt/event/status |

Phase2 regression **PASS for unchanged contract source vs bbecdf baseline, 38 legacy unit/fuzz/invariant/registry/deploy tests, live A/B/C identities/states**; fresh legacy real-wallet browser acceptance not repeated. Contract source diff for Registry/Escrow/MockUSDC vs Phase2 checkpoint is empty.

## Production / CI / UX

Read-only GETs succeeded for homepage, main JS, create/reviewer/Explore/RPC chunks and reviewer deep link at [production](https://trustlaunch.pages.dev). Main entry `index-hpKs6wvd.js`; current local build `index-B2Zw6Eet.js`. Different build hashes alone are not proof of code bug; fetched create chunk proves actual old400/600 state/add-only and absence remove. Explore chunk downloaded successfully, no current evidence of prior missing asset; historical stale-cache incident retained. No service-worker registration found in inspected source. Cannot infer full cache behavior from one GET or source. Fresh browser at all three widths confirms reviewer dashboard says Phase3 not configured / no accepted deployment; production config disabled (FSA-H02). This is missing build configuration, not wrong deployed on-chain binding.

CI runs push/PR; no continue-on-error; frozen Bun lock, pinned Foundry1.8.4. Tests/typecheck/indexer/build/runtime actually invoked, contract fmt currently would fail L01. `lint` is tsc only; no dedicated ESLint/security analyzer/dependency scanner/browser accessibility or production coherence job. Cache not masking tests in workflow. Missing Phase3 script typecheck jobs outside existing list need future CI consideration. No deploy run during audit.

Shared Modal focuses/returns, Escape/aria title; no generic Tab trap/inert background. Reviewer wrapper adds trap but textarea/select/contenteditable absent from selector; current reviewers largely text readout/buttons so not demonstrated signing failure. Form labels wrap controls; error alerts exist. Fresh wallet-free Chromium navigation at360/768/1440 passed all9 route renders with no pageerror. Create/reviewer have no horizontal overflow; Explore overflows at360/768 (FSA-L03). No wallet-connected journeys, landscape/zoom or interactive keyboard trap verification performed. No claim to certify 200% zoom or screen-reader behavior from CSS/static source.

## Findings (confirmed observations; remediation separate)

### FSA-H01 — HIGH — FIXED LOCALLY — NOT DEPLOYED

| Field | Value |
|---|---|
| ID / SEVERITY / AREA | FSA-H01 / HIGH / Protocol state / enrollment |
| REMEDIATION STATUS | FIXED LOCALLY — NOT DEPLOYED; historical baseline below, remediation appendix authoritative for local source |
| FILE | contracts/src/MilestoneEscrow.sol; contracts/src/ReviewCoordinator.sol; frontend/src/blockchain/activationGuard.ts |
| FUNCTION / COMPONENT | activateProject / registerProject |
| DESCRIPTION | Một address bất kỳ có thể activate project đủ vốn trước enroll; registerProject sau đó luôn EnrollmentTooLate. |
| WHY IT MATTERS | Normal reviewer workflow becomes unusable; cannot reach authorized approve through absent coordinator project; contributors must use timeout/refund. |
| REPRODUCTION | Dùng existing testAtomicRegistrationFailureAndLateEnrollment: tạo Coordinator-bound unenrolled escrow, fund full, activate, register reverts. No public write needed. |
| EXPECTED | Phase3 cannot bypass required enrollment (requested invariant). |
| ACTUAL | Escrow only checks Funding+goal; UI guard not contract security. |
| RECOMMENDED FIX | Review additive future architecture/factory/escrow version that enforces enrollment; legacy immutable cannot retrofit. For D, enroll before any funding, but get explicit protocol risk decision; do not silently alter baseline. |
| TEST REQUIRED | Real Registry escrow adversarial third-party activation and complete timeout/refund recovery; document accepted operational mitigation if retained. |
| BLOCKS GATE 4C? | YES |
| AFFECTS FINAL LEARNING PDF? | YES |

### FSA-M01 — MEDIUM

| Field | Value |
|---|---|
| ID / SEVERITY / AREA | FSA-M01 / MEDIUM / Production drift |
| FILE | production assets/SepoliaCreateProjectPage-B33Mckjf.js; frontend/src/pages/SepoliaCreateProjectPage/SepoliaCreateProjectPage.tsx |
| FUNCTION / COMPONENT | initial milestones / remove control |
| DESCRIPTION | Live production still initializes400/600 two milestones and add-only; local worktree initializes1000 one with remove. |
| WHY IT MATTERS | Public creator can see40 budget and cannot reduce canonical D shape; local tests cannot certify production. |
| REPRODUCTION | GET current main/create chunk; inspect useState([{allocation:`400`},{allocation:`600`}]) and no Xóa milestone. |
| EXPECTED | Public UI matches accepted one/add/remove behavior. |
| ACTUAL | Source fix exists only local worktree; deployed chunk old. |
| RECOMMENDED FIX | Separate authorized reviewed build/redeploy after audit; verify build env, chunk/reload and one-milestone calldata. |
| TEST REQUIRED | Production wallet-free create1/add/remove plus exact calldata integration. |
| BLOCKS GATE 4C? | NO |
| AFFECTS FINAL LEARNING PDF? | YES |

### FSA-M02 — MEDIUM

| Field | Value |
|---|---|
| ID / SEVERITY / AREA | FSA-M02 / MEDIUM / Token input precision |
| FILE | frontend/src/pages/SepoliaCreateProjectPage/SepoliaCreateProjectPage.tsx:110; frontend/src/pages/SepoliaEscrowPage/SepoliaEscrowPage.tsx:439 |
| FUNCTION / COMPONENT | parseUnits(goal/allocation/contribution,6) |
| DESCRIPTION | Create/contribution accept >6 decimals and viem rounds silently; reviewer parser correctly rejects. |
| WHY IT MATTERS | Entered amount is changed without validation; small transfers can become1 raw even though typed amount below one raw. |
| REPRODUCTION | Installed viem parseUnits("1.0000005",6)=1000001; parseUnits("0.0000005",6)=1; create inputs only parseUnits and no precision regex. |
| EXPECTED | Reject excess precision or explicit normalized amount confirmation before signature. |
| ACTUAL | Silent rounding; no JavaScript float necessary. |
| RECOMMENDED FIX | Use strict shared decimal validator before parseUnits; display canonical parsed amount. |
| TEST REQUIRED | Boundary 6 vs7 decimals, malformed/negative/huge; create goal/allocation and contribution UI→calldata. |
| BLOCKS GATE 4C? | NO |
| AFFECTS FINAL LEARNING PDF? | YES |

### FSA-M03 — MEDIUM

| Field | Value |
|---|---|
| ID / SEVERITY / AREA | FSA-M03 / MEDIUM / Transaction replacement tracking |
| FILE | frontend/src/blockchain/transactions.ts; reviewGateway.ts; reviewerGateway.ts; financialClaims.ts |
| FUNCTION / COMPONENT | runTransaction / waitForTransactionReceipt |
| DESCRIPTION | Submitted original hash retained; no onReplaced callback verifies reason or updates effective hash/context. |
| WHY IT MATTERS | Viem can follow speed-up/cancel/replacement receipt; UI may show old hash/confirmed for cancelled intended action, while readback does not compare every intended effect. |
| REPRODUCTION | Inspect all waitForTransactionReceipt call sites: no onReplaced; original onUpdate confirmed hash used even if receipt.transactionHash differs. This is source-verified integration gap; real replacement browser reproduction NOT RUN. |
| EXPECTED | Classify repriced/cancelled/replaced; preserve both hashes; only intended-effect evidence yields action-success. |
| ACTUAL | Generic successful receipt produces confirmed phase with original hash. |
| RECOMMENDED FIX | Add replacement handling and intended-effect readback for actions; maintain unknown state until resolved. |
| TEST REQUIRED | Wallet nonce replacement/cancel tests with real local receipt replacement and refreshed state. |
| BLOCKS GATE 4C? | NO |
| AFFECTS FINAL LEARNING PDF? | YES |

### FSA-L01 — LOW

| Field | Value |
|---|---|
| ID / SEVERITY / AREA | FSA-L01 / LOW / CI formatting |
| FILE | contracts/test/MilestoneEscrow.t.sol; .github/workflows/ci.yml |
| FUNCTION / COMPONENT | forge fmt --check |
| DESCRIPTION | Foundry formatter proposes changes in legacy test file; check exits1. |
| WHY IT MATTERS | CI contracts job fails before build/tests despite tests passing locally. |
| REPRODUCTION | cd contracts && forge fmt --check; saved format.txt. |
| EXPECTED | Format check exits0 with declared toolchain. |
| ACTUAL | FAIL one file. |
| RECOMMENDED FIX | Separate formatting-only patch, verify formatter version and rerun CI; do not format during audit. |
| TEST REQUIRED | No new behavior tests; required format/build/test checks. |
| BLOCKS GATE 4C? | NO |
| AFFECTS FINAL LEARNING PDF? | YES |

### FSA-L02 — LOW

| Field | Value |
|---|---|
| ID / SEVERITY / AREA | FSA-L02 / LOW / Accessibility |
| FILE | frontend/src/components/ui/Modal.tsx; frontend/src/features/reviewer/ReviewConfirmation.tsx |
| FUNCTION / COMPONENT | Modal keyboard focus |
| DESCRIPTION | Shared aria-modal lacks focus containment; reviewer wrapper traps current button/input subset only. |
| WHY IT MATTERS | Keyboard users can reach page behind shared modal; generic accessible dialog contract incomplete. |
| REPRODUCTION | Open shared modal and Tab beyond last control; source has Escape only; reviewer query does not include textarea/select. Fresh interactive browser reproduction pending. |
| EXPECTED | Tab/ShiftTab contained, background inert, focus restored. |
| ACTUAL | Shared focus return/initial focus only; partial reviewer wrapper. |
| RECOMMENDED FIX | Consolidate robust dialog focus behavior in separate scoped change. |
| TEST REQUIRED | Keyboard first/last, textarea/select, Escape/return, 200% zoom and mobile. |
| BLOCKS GATE 4C? | NO |
| AFFECTS FINAL LEARNING PDF? | YES |

### FSA-I01 — INFO

| Field | Value |
|---|---|
| ID / SEVERITY / AREA | FSA-I01 / INFO / Documentation drift |
| FILE | docs/PRODUCT_SPEC.md; docs/PROTOCOL_DESIGN.md; docs/ROADMAP.md; docs/PHASE3_FRONTEND_ACCEPTANCE_MATRIX.vi.md |
| FUNCTION / COMPONENT | implementation status / dated checkpoints |
| DESCRIPTION | Product/protocol still claim registry local/browser unverified; roadmap says Phase3 not started; frontend matrix header reports old blockers/counts while later rows evolved. |
| WHY IT MATTERS | New chat can follow wrong phase/gate if it treats first paragraph as current. |
| REPRODUCTION | Read headers versus current Gate4 evidence/current code; see source-of-truth map below. |
| EXPECTED | Historical claims dated and current state master-context-first. |
| ACTUAL | Stale headers; history still useful. |
| RECOMMENDED FIX | Preserve history; master context declares precedence; later separate documentation refresh can date superseded sections. |
| TEST REQUIRED | Link/status consistency check against latest gate evidence. |
| BLOCKS GATE 4C? | NO |
| AFFECTS FINAL LEARNING PDF? | YES |

### FSA-I02 — INFO

| Field | Value |
|---|---|
| ID / SEVERITY / AREA | FSA-I02 / INFO / Validation terminology |
| FILE | docs/evidence/phase3-sepolia/gate4/frontend-form-fix.json; frontend/package.json |
| FUNCTION / COMPONENT | reported frontend test/lint baseline |
| DESCRIPTION | 421 total combines415 Vitest and6 Bun indexer; lint means TypeScript, not an independent style analyzer. |
| WHY IT MATTERS | Aggregate labels can conceal missing suite/style coverage in learning and new chats. |
| REPRODUCTION | Read package scripts and independently saved logs. |
| EXPECTED | 415 frontend +6 indexer; typecheck/lint alias explicit. |
| ACTUAL | User baseline loosely called421 frontend. |
| RECOMMENDED FIX | Use suite-specific counts in canonical context/preparation. |
| TEST REQUIRED | Existing checks suffice; no new tests. |
| BLOCKS GATE 4C? | NO |
| AFFECTS FINAL LEARNING PDF? | YES |

### FSA-I03 — INFO

| Field | Value |
|---|---|
| ID / SEVERITY / AREA | FSA-I03 / INFO / Read-model scope |
| FILE | frontend/src/indexer/sync.ts; frontend/src/indexer/store.ts |
| FUNCTION / COMPONENT | registryEvents / escrowEvents |
| DESCRIPTION | Legacy SQLite history excludes Coordinator/Staking/token events; Phase3 reads direct chain state/logs instead. |
| WHY IT MATTERS | Absence in indexer cannot prove no staking/reward/approval. |
| REPRODUCTION | Inspect IndexSource with registryEvents/escrowEvents only and ABI decoders. |
| EXPECTED | Document scope or add Phase3 event projection if complete history promised. |
| ACTUAL | Current intentional architecture partial history. |
| RECOMMENDED FIX | Keep direct RPC authority; explicitly label phase-specific histories; future event handlers need replay tests. |
| TEST REQUIRED | Token/coordinator/staking event association and reorg replay if indexer scope extended. |
| BLOCKS GATE 4C? | NO |
| AFFECTS FINAL LEARNING PDF? | YES |


### FSA-H02 — HIGH

| Field | Value |
|---|---|
| ID / SEVERITY / AREA | FSA-H02 / HIGH / Production Phase3 configuration |
| FILE | frontend/src/blockchain/config.ts:101; production build config; frontend/src/pages/SepoliaReviewerPage/SepoliaReviewerPage.tsx |
| FUNCTION / COMPONENT | readReviewerConfig / Reviewer dashboard |
| DESCRIPTION | Public production reviewer dashboard shows “Phase 3 chưa được cấu hình ... Chưa có deployment được chấp nhận”; Phase3 transactions/read stake unavailable despite deployed and accepted Gate2/3 history. |
| WHY IT MATTERS | Critical enrollment/reviewer economic UI path cannot be assumed usable in canonical public origin. Old frontend build omits required explicit Coordinator/Staking config; current live contracts themselves wired correctly. |
| REPRODUCTION | Wallet-free Chromium GET /sepolia/reviewer at360/768/1440; browser.json captures message. No wallet action needed; readReviewerConfig returns null without build VITE addresses. |
| EXPECTED | Public verified Sepolia configuration permits supported Phase3 read/transaction preparation after explicit wallet connect. |
| ACTUAL | Route renders but configuration disabled; declaration says no accepted deployment. |
| RECOMMENDED FIX | Separate authorized build/config/redeploy using verified public addresses/block; verify origin chunks and wallet-free reads, then fresh signing gate. Never redeploy in audit. |
| TEST REQUIRED | Production build env/source provenance and correct config; public reviewer and D enrollment readback, legacy isolation; no fabricated transaction acceptance. |
| BLOCKS GATE 4C? | YES — canonical public frontend path unavailable; separately controlled local preparation is not production acceptance. |
| AFFECTS FINAL LEARNING PDF? | YES |

### FSA-L03 — LOW

| Field | Value |
|---|---|
| ID / SEVERITY / AREA | FSA-L03 / LOW / Responsive Demo Explore |
| FILE | frontend/src/components/layout/Header.tsx; production Explore route |
| FUNCTION / COMPONENT | Header Demo wallet/action cluster on Explore |
| DESCRIPTION | Public /explore document width exceeds viewport at360 and768; no overflow at1440. Measured Header Demo wallet/action cluster extends to365.34px at viewport360; document scrollWidth365. |
| WHY IT MATTERS | Horizontal page scrolling on mobile/tablet; impacts catalog usability, no demonstrated chain/calldata effect. |
| REPRODUCTION | Browser viewport360×900 or768×900; compare document.documentElement.scrollWidth > innerWidth. browser.json/overflow.json/screenshot. |
| EXPECTED | Catalog fits viewport or intentional local table scroller. |
| ACTUAL | Document overflow at narrow widths. |
| RECOMMENDED FIX | Constrain Header wallet/action cluster widths and responsive controls in separately authorized UX change. |
| TEST REQUIRED | Mobile360/landscape/tablet768/desktop1440 plus zoom; verify no document-level overflow. |
| BLOCKS GATE 4C? | NO |
| AFFECTS FINAL LEARNING PDF? | YES |

## Test quality / missing tests / technical debt

Foundry coverage is meaningful: state/time equality, exact-transfer fault tokens, atomic rollback, conservation, proposal/lock replay and cross-project counters. Invariant handlers include reachability counters and independent ledgers; they exercise bounded fixture actors and supported token, not arbitrary real-world identity/economic soundness. Reachability mocks intentionally construct impossible forwarding outcomes; successful mock rejection is not full deployment integration.

Component tests mock wallet/RPC and native confirmation; they prove gating/render/session assertions, not browser extension signing. Canonical create test encodes/decodes one tuple and hashes metadata independently, stronger than count-only DOM test. Missing: remove **middle** milestone with distinct A/B/C fields→metadata→calldata; raw6 vs7 decimal rejection; full real-provider account A→B→A during legacy non-activate writes; transaction replacement/cancel; reload recovery of pending hash; independent real escrow pre-enroll activation/recovery test; anonymous mobile signup/create/claims keyboard & zoom; full event ABI/indexer scope matrix; deployment build-env/asset coherence automation. Do not add tests in this task.

TODO/FIXME/HACK/ts-ignore/eslint-disable search production src found no clear high-impact suppressed security check. Type casts `as never` in dynamic ABI gateways reduce compile-time guarantees; mitigated partly ABI/getter tests, still maintainability debt. Console.info timing logs in SepoliaEscrowPage expose public performance/block context, no secret evidence found. Demo data, prototype POC, generated artifacts and past temporary scripts are scoped, not all dead code. Gate4 execute-approved scripts are write-capable historical tools: never run merely to verify evidence; use own allowlisted reads. `.env.example` still has AI Studio boilerplate, not evidence keys in browser. No private values copied.

## Documentation source-of-truth map / consistency

| Topic | Authoritative document / scope |
|---|---|
| Current phase/gate/known risks | TRUSTLAUNCH_MASTER_CONTEXT.vi.md (check current HEAD/status and new evidence before use) |
| Current audited behavior | Solidity/TS source + current audit; code wins implementation claims |
| Product intent | PRODUCT_SPEC.md; historical implementation-status header is stale |
| Protocol intent | PROTOCOL_DESIGN.md + Phase3 ADR/design for additive current policy |
| Sequencing | ROADMAP.md; current phase checkpoint superseded by master context |
| Phase1/2 historical acceptance | dated PHASE1 acceptance, PHASE2_FINAL_SUMMARY + final ProjectC report/tag |
| Phase3 protocol/UX requirements | ADR + PHASE3_REVIEWER_SYSTEM_DESIGN, PHASE3_FRONTEND_DESIGN + matrices |
| Live action proof | receipts + events + pinned state docs/evidence; simulation is separate |
| Learning Definition of Done | FINAL_LEARNING_DELIVERABLE_SPEC.vi.md |
| Preparation / missing material | FINAL_LEARNING_PDF_PREPARATION_STATUS.vi.md |
| Current audit | FULL_SYSTEM_AUDIT_2026-10-06.vi.md and timestamped evidence |

Product/protocol/roadmap headers PARTIALLY STALE, retain intent. Phase3 design/ADR ACCURATE as scoped requirements (not PASS evidence). Step reports/core review/gates1–3 HISTORICAL—KEEP AS EVIDENCE; counts/checkpoints are dated. Gate4 section20 ACCURATE historical preparation, current stop superseded by audit hold. Phase2 receipt/preflight/acceptance documents HISTORICAL—KEEP; no relabeling phase2 acceptance to ongoing. Final spec ACCURATE/INCOMPLETE execution: strong learning intent but lacks explicit substantial phase-end question banks; appended clarification. Master context and preparation now canonical; no destructive rewrite of old files.

All Markdown paths/titles inventoried in `documentation-inventory.md`; automated labels are triage only, not a claim every paragraph or every archived receipt was manually verified. Search drift scoped to phase/current/Gate4/budget/count/addresses; historical20/40 values are not contradictions when dated/two-milestone. Gate4C fork result PASS must never be promoted to public enrollment PASS. Historical results 380/415/421/121 retain suite/date context. Exact A/B/C/D records and latest transactions below master context prevent C→D mixing.

## Learning-document audit / remediation order / gate

Existing learning spec requires architecture-first explanation, all relevant Solidity files and key function reasoning, two learning/evidence layers, rebuild exercises, security/testing and final Vietnamese Markdown/PDF. Final handbook itself is not delivered; collected logs/reports are raw source material. Detailed gap matrix in preparation document, including phase-end question banks and future-phase markers. Main teaching path must not become chronologically pasted forensic log. Phase3 roadmap economics scope moved objective inactivity slash forward; later NFT/governance/signatures/vesting remain planned.

Fix order: (1) H01 architectural/risk review and H02 production Phase3 configuration and verify D protected before funding; (2) M01 production fix delivery in separately authorized task; (3) M02 precision and M03 replacement semantics; (4) L01 CI formatter/L02 accessibility; (5) I01–03 status/history/coverage documentation. Retest affected paths then refresh pinned Sepolia state and wallet/signing gate. No silent fix or deployment now.

**DO NOT CONTINUE GATE4C** under requested HIGH invariant rule. Enrollment calldata/accounting itself passed inspection and historical simulation; this is not a claim20 token transfer steals funds. Current D not funded; enrolled-first protects its workflow, but system guarantee absent and owner must review finding separately. Gate4C/D/E/Gate5 not executed. Final PDF preparation PARTIAL; all future chapters WAITING FOR PHASE. Stop after reports.


## Fresh browser/evidence addendum

Browser began with missing default executable/shared library errors; reused existing temporary Chromium and its local libs without installing software. Nine wallet-free navigations finished; no wallet injection/permissions/signatures/control clicks. Reproducible scripts/results in audit evidence. This proves rendering/overflow/public config at that build, not wallet or actual on-chain lifecycle acceptance. Gate4A/B archived/live receipts compare equal for transactionHash,blockHash,blockNumber,from,to,status,logs; fresh A/B/C creator/escrow/reviewer/state comparisons all true in evidence-integrity.json. Scope limitations above remain.


## HIGH-1 remediation — 2026-10-06 (local only)

**FSA-H01 STATUS: FIXED LOCALLY — NOT DEPLOYED. FULL SYSTEM AUDIT vẫn BLOCKED; Gate 4C STILL BLOCKED.** Các finding khác giữ nguyên. Các mô tả/reproduction phía trên là baseline đã audit, không phải kết luận về source sau patch.

Root cause: `MilestoneEscrow.activateProject()` permissionless, chỉ kiểm Funding + exact goal; không biết enrollment. Registry chỉ tạo escrow, không có Phase3 flag. Phase3 được nhận diện bởi immutable reviewer = Coordinator; frontend dùng configured Coordinator và probe `registry()` khi thiếu config. Coordinator lưu `projects[id].exists`, enroll chỉ Funding/Pending. Direct caller có thể activate trước enroll, khiến enroll luôn EnrollmentTooLate. UI creator-only + enrollment guard không phải protocol invariant.

Thiết kế additive giữ constructor/createProject calldata hiện tại: escrow mới probe `registry()` của contract reviewer một lần khi construction, lưu immutable `enrollmentRegistry`. EOA và legacy contract không có binding API giữ activation cũ. Contract trả registry binding phải có registry code, registry = deploying factory, và Coordinator token = escrow token; binding sai bị reject. Đây là reserved Coordinator binding API, không claim hỗ trợ mọi arbitrary contract reviewer có getter registry. Coordinator thật có getter immutable, không thể giả làm EOA/legacy để bỏ guard. Không dùng config/frontend/admin/proxy hoặc dynamic phase toggle. Escrow activation với binding luôn gọi reviewer `isEnrolledEscrow(address(this))`; false, missing API hoặc revert đều fail closed. Getter dùng interface nhỏ, tránh Solidity import cycle Registry→Escrow→Coordinator→Registry.

Coordinator chỉ set acknowledgement sau creator auth, registry identity/reverse lookup, Funding/Pending và supported terms checks, và exact budget transfer thành công. Mapping chỉ tăng false→true, không admin setter/de-enroll; activation không chuyển token. Reentrant token callback trong budget pull vẫn thấy false; failed transfer rollback cả project/accounting/proof. Approval≠enroll; enroll≠fund; fund≠activate. Phase2 A/B/C bytecode và reviewer không bị sửa.

> **Bổ sung 17/12/2026:** thiết kế này chặn activate trước enroll nhưng không chặn góp vốn trước enroll và không cho refund khi đã góp đủ mà không enroll được. Đó là G2-H1 (HIGH), xem `docs/KNOWN_LIMITATIONS.md` §9.

Deployment compatibility (không live write): A frontend-only fix **không đủ**; B contract changes **bắt buộc**; C new Coordinator **bắt buộc** (proof API mới và immutable registry); D new Registry + new escrows **bắt buộc** (factory embeds creation bytecode, không upgrade); child ReviewerStaking mới do constructor Coordinator mới tạo, immutable coordinator binding. MockUSDC có thể reuse. Existing Coordinator source có thể thêm getter locally nhưng runtime deployed không đổi.

Trace bằng source constructors + historical Sepolia evidence: `contracts/deployments/sepolia/registry-manifest.json`, `docs/evidence/phase3-sepolia/gate4/gate4a-approved-baseline.json`, `gate4a-verification.json`, `gate4c-bytecode-validation.json` và audit block11852100. Runtime match outside compiler immutable slots đã được kiểm trước remediation; không claim fresh chain read/deployment validation hôm nay. Registry `0xD41e…2c3e` immutable token, new MilestoneEscrow embedded; Coordinator `0x3Af7…2BF` immutable registry/token/staking; child `0x6308…926` immutable coordinator/token; D reviewer immutable Coordinator. Không delegatecall/proxy/setter trong những contracts này.

**PROJECT D CAN CONTINUE: NO, theo yêu cầu invariant sau remediation.** ID `0x6d1f81fc6f445188a2e11c40c21d7d48bf24d7a840b3ef77661b4ce2fcea1da9`, escrow `0x1bf4F397d1f2031F8b59c9F8DCE7EAf43f578848` không có guard, không upgrade được, không đổi reviewer được. D hiện Funding/unenrolled có thể enroll rồi chạy theo operational ordering cũ; không bị hỏng vĩnh viễn về mặt workflow, nhưng ordering đó không retrofit invariant và không đáp ứng gate này. Không gọi D permanently bricked. Phải retire D cho gate mới và recreate trên new Registry với new Coordinator. Project ID có thể giống nếu cùng creator/slug trên registry khác; identity phải bao gồm chain + registry + escrow, không tự dùng lại old frontend config. Không approve/enroll/fund/activate/deploy/push trong task này.

Regression tests: direct arbitrary caller và stale activateProject calldata trước enroll bị chặn; failed budget pull không tạo proof; allowance-only, enrollment-only, funding-only vẫn Funding/Pending; enrolled/unfunded vẫn FundingGoalNotReached; duplicate enroll revert; enrolled/full-funded permissionless activation đúng; wrong registry/token binding bị reject; old Coordinator thiếu proof API fail closed; legacy EOA và legacy contract không binding API vẫn activate. Existing financial/reviewer/invariant suites được chạy lại. Không sửa ABI manifests deployed hoặc production config để giả deployment mới.

Learning case cho PDF: **“Why frontend guards are insufficient for protocol invariants.”** So sánh UI guard và permissionless calldata, forbidden transition, immutable architecture/redeployment tradeoff, atomic enrollment acknowledgement, regression oracle, local-vs-live evidence. Local PASS không đồng nghĩa deployment PASS hoặc full-system audit PASS.


Validation sau patch: Foundry **127 PASS / 0 FAIL**, 12 suites (unit/fuzz/invariant); frontend **415 PASS**, 42 files; indexer **6 PASS**; Typecheck **PASS** và Lint **PASS** (repo `bun run lint` chính là `tsc --noEmit`, không có separate ESLint); frontend build **PASS**, Forge build **PASS**; changed Solidity files `forge fmt --check` **PASS**; full format **FAIL** chỉ pre-existing `contracts/test/MilestoneEscrow.t.sol` (FSA-L01, untouched); `git diff --check` **PASS**. No blockchain writes/deployment/push. Remediation = **PASS locally**, deployment/live resolution remains pending; FULL SYSTEM AUDIT/Gate4C vẫn BLOCKED.


## 06/10/2026 — Secure redeployment preparation sau HIGH-1

**OLD Phase 3 Sepolia deployment = OUTDATED TESTNET DEPLOYMENT. REMEDIATED Phase 3 deployment = PENDING, chưa deploy.** HIGH-1 locally verified; không đồng nghĩa deployed fix. Full system audit vẫn **BLOCKED**, HIGH-2 production configuration chưa khắc phục. Không chạy Gate 4C trên old Project D.

New Registry bắt buộc vì factory nhúng escrow creation bytecode cũ; cần new Coordinator, immutable Staking child và new acceptance escrow; reuse MockUSDC. A/B/C ở old Registry, giữ historical reads/indexer; không mutate/import dự án immutable. Old D là **HISTORICAL / SUPERSEDED TESTNET PROJECT**, preserve create/approval tx, ID, escrow, metadata CID, audit history. Allowance20 mUSDC giữ hiện tại; future revoke có signing gate riêng. Proposed successor D2 / `phase3-sepolia-d2`, không reuse old IDs.

Đã chuẩn bị dependency graph, script mới và offline Forge local EVM rehearsal (không public RPC/broadcast). Frontend/indexer migration cần namespace chain+Registry+project ID và riêng historical/new config; production chỉ bật sau redeploy/verify, không dùng obsolete addresses. Không Sepolia writes, không production deployment/push. Xem [kế hoạch đầy đủ và evidence](./PHASE3_SECURE_REDEPLOYMENT_PLAN.vi.md).

Learning topic: **“Why immutable contracts may require redeployment after discovering a missing protocol invariant.”** Old D tiếp tục là real learning case: frontend guard không thay protocol invariant; phải tạo acceptance evidence mới và giữ nguyên evidence lịch sử.


## 06/10/2026 — Local HIGH-1 checkpoint trước R2A

Checkpoint được phép tạo local commit `fix: enforce Phase 3 enrollment before activation`; không push/deploy/signing/blockchain writes hoặc production changes. Fresh validation: **129 contract / 415 frontend / 6 indexer PASS**; typecheck, lint (`tsc --noEmit`), frontend/Forge build, deployment-script typecheck, full `forge fmt --check`, `git diff --check` PASS. [Checkpoint scope và validation](./HIGH1_LOCAL_CHECKPOINT_2026-10-06.vi.md). Các counts/failures/R2A HEAD gate trước đó là historical. HIGH-1 source được freeze bằng checkpoint commit; runtime Sepolia vẫn chưa remediation. Có thể rerun R2A preparation trên HEAD mới, phải refresh preflight/nonce/fees/simulation và reassess inventory scope; unsigned payload cũ không phải authorization. Full-system audit/Gate4C vẫn BLOCKED; HIGH-2 chưa resolved.


## R3 — xác minh live stack remediated (06/10/2026; trạng thái mới nhất)

**R3 REMEDIATED DEPLOYMENT VERIFICATION = PASS. HIGH-1: DEPLOYED — AWAITING END-TO-END ACCEPTANCE.** Mục này thay thế trạng thái PREPARED/PENDING trong các mục R2 lịch sử, không xóa evidence cũ. Source HEAD `a5e7f7c043323d7757306da52d6c8a6842125706`; fresh isolated git archive build, Solidity0.8.30/Prague/optimizer200. Snapshot Sepolia block **11852567**, hash `0x8fc30d1857854a7d9ef80a11e90984698d4c7b5e13462fd74cd01532dd0d95e7`; canonical hash kiểm tra lại cuối collection.

NEW Registry `0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547` (block11852376); NEW Coordinator `0x7526bDd1F33f98fb30FA60eaeA404A2023713555` và NEW Staking child `0xC13eE7952FcbBFf56B2538FF51e3c2fF2Df5B318` (block11852524). Cả ba runtime và MockUSDC MATCH byte-for-byte fresh artifacts sau patch immutables; Registry live runtime chứa creation bytecode escrow remediated. Wiring/economics PASS; 129 local contract tests PASS/0 FAIL. Hai deployment receipts SUCCESS, đúng deployer/address/block, value0, exact initcode; R2B một external creation tx và một Staking CREATE child theo source/nonce/address/code. Không claim debug trace. Historical storage proof R2A không khả dụng tại endpoint; constructor source + exact initcode + receipt không logs chứng minh không transfer/approve/create project. R2B token storage root trước/sau block trùng.

NEW Registry projectCount0; Coordinator budgets/reward credits0, Staking principal/slash credits0; cả ba contract giữ0 MockUSDC. Coordinator/Staking storage root trùng deployment block; Registry current storage root rỗng. Không D2/enrollment/proposal/invitation hoặc staking state được tạo. Old Registry/Coordinator/Staking/A/B/C/D code+storage hashes trùng R2B baseline; old D state/identity readable và unchanged; allowance old Coordinator **20 mUSDC** giữ nguyên.

HIGH-1 verified cho escrow có immutable reviewer = NEW canonical Coordinator: creator enrollment phải hoàn tất budget transfer mới ghi acknowledgement; funded-but-unenrolled activation revert, enrolled-but-unfunded revert, funded+enrolled activate. Registry vẫn hỗ trợ legacy EOA/custom reviewer; không có canonical reviewer allowlist. Frontend độc hại đổi reviewer tạo trust configuration khác, nên future D2 bắt buộc readback reviewer=NEW Coordinator và enrollmentRegistry=NEW Registry. Không overclaim invariant cho mọi reviewer tuỳ ý.

**Production HIGH-2 OPEN; remaining MEDIUM OPEN; FULL SYSTEM AUDIT STILL BLOCKED.** Chưa public end-to-end acceptance, chưa frontend/indexer migration. [R3 final evidence](./evidence/phase3-secure-redeployment/r3/r3-final-verification.json), [HIGH-1 proof/tests](./evidence/phase3-secure-redeployment/r3/r3-high1-invariant-verification.md), [exact frontend/indexer migration analysis](./evidence/phase3-secure-redeployment/r3/r3-migration-readiness.md). New Registry index start11852376; Coordinator/Staking start11852524; dùng namespace chain+Registry+projectId và DB riêng, preserve old history.

**Next safe action:** chuẩn bị LOCAL frontend migration/config và read-only dual Registry verification với new addresses; kiểm tra canonical bindings và historical A/B/C/D trước D2. R3 không sửa production config/hosted indexer/frontend, không transaction/signature/create D2/approve/enroll/fund/activate/stake/invite/faucet/revoke/deploy/push. Existing dirty worktree giữ nguyên; chỉ thêm R3 evidence và continuity updates.


## R4 — Local frontend migration + dual Registry read-only (2026-10-06)

R4 triển khai cấu hình LOCAL mới; không triển khai production, không push, không ký ví và không có blockchain write. SOURCE HEAD vẫn là `a5e7f7c043323d7757306da52d6c8a6842125706`; thay đổi R4 nằm trong working tree, giữ nguyên các thay đổi chưa commit trước đó.

- Active Registry: `0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547` từ block 11852376.
- Active Coordinator: `0x7526bDd1F33f98fb30FA60eaeA404A2023713555`; Staking: `0xC13eE7952FcbBFf56B2538FF51e3c2fF2Df5B318`, từ block 11852524; MockUSDC không đổi.
- LOCAL Sepolia từ chối cấu hình Registry/block/token cũ và cấu hình Phase 3 trộn hai thế hệ. Production vẫn dùng manifest Registry cũ; chỉ đổi biến VITE không đủ để migrate production. HIGH-2 vẫn OPEN.
- Registry cũ `0xD41e0f22C003F6df0F6ff6A69b279A6d29dc2c3e` có view riêng READ-ONLY cho A/B/C/D, nguồn hiển thị LEGACY REGISTRY. Detail dùng `?registry=legacy`, không render action escrow/reviewer. RegistryGateway chặn tạo dự án từ config readOnly trước khi truy cập ví.
- Old D là HISTORICAL / SUPERSEDED TESTNET PROJECT, không phải acceptance Phase 3 canonical. Future D2 là canonical remediated acceptance project, CHƯA TẠO. Không migration immutable project.
- Identity cache/route/indexer phân biệt chain + Registry + project ID. Indexer dùng database riêng từng Registry, có test ID trùng và từ chối tái sử dụng database. Config local đã chuẩn bị block/address Coordinator/Staking; projection event Coordinator/Staking chưa nằm trong Registry/escrow indexer hiện tại và phải triển khai riêng nếu cần, không merge với Registry cũ.
- ABI frontend đã thêm `enrollmentRegistry`, `EnrollmentRequired`, `isEnrolledEscrow`; đối chiếu tất cả function/event/error frontend với ABI compile hiện tại PASS. Activate trên remediated Coordinator chỉ enable sau fresh enrollment acknowledgement; RPC lỗi/missing/false giữ disabled. Contract guard vẫn authoritative; frontend chỉ là UX.
- Create dùng NEW Registry và NEW Coordinator khi chọn Phase 3; default một milestone, ngân sách reviewer 20 mUSDC. Flow: Create → approve reviewer budget → enroll → fund → activate. Calldata minh họa được encode/decode bằng builder frontend, không submit và metadata placeholder chưa publish.
- Fresh RPC reads: NEW Registry projectCount 0; wiring đúng; accounting Coordinator/Staking 0; OLD Registry 4 project, A/B/C/D đọc được. Không D2/enrollment/proposal/reviewer accounting D2. Không suy diễn ID D2 từ old D.
- Frontend 426 tests PASS (43 files); indexer 7 PASS (2 files); contract regressions 129 PASS (12 suites). Typecheck/lint cùng TypeScript checker; build PASS. Browser desktop/mobile disconnected-wallet read-only kiểm tra 8 route mỗi viewport; evidence không có signature/write. Correct Sepolia / wrong chain / disconnected / creator / reviewer được kiểm tra bằng provider simulation chỉ eth_accounts + eth_chainId.

Evidence và giới hạn: [R4 config map](evidence/phase3-secure-redeployment/r4/r4-config-map.md), [R4 final verification](evidence/phase3-secure-redeployment/r4/r4-final-verification.json), [R4 test results](evidence/phase3-secure-redeployment/r4/r4-test-results.md). HIGH-1 vẫn FIXED IN SOURCE / DEPLOYED / R3 VERIFIED / AWAITING END-TO-END ACCEPTANCE; full-system audit vẫn BLOCKED. Không đóng HIGH-2 hoặc tuyên bố acceptance D2 đã hoàn tất. Bước tiếp theo an toàn: chuẩn bị offline bộ tham số/metadata/checklist D2 để review, chưa ký hoặc gửi giao dịch.


## R5 — D2 offline preparation (06/10/2026; latest preparation status)

**R4 PASS; D2 PREPARED OFFLINE ONLY. D2 chưa có blockchain object.** Source HEAD `a5e7f7c043323d7757306da52d6c8a6842125706`. Title Project D2 — Remediated Phase 3 Acceptance; slug `phase3-sepolia-d2`; goal/allocation1 mUSDC, one milestone, reviewer NEW Coordinator, budget20 mUSDC, review/retry48h. Funding deadline1791892800 (13/10/2026 12:00 UTC / 19:00 Việt Nam); submission1793102400 (27/10/2026 12:00 UTC / 19:00 Việt Nam). New metadata685 bytes được chuẩn bị deterministically, CID/URI PENDING vì pinning configuration không đủ; không invent CID.

Local builder serialization/ABI roundtrip PASS; canonical serialization/calldata BLOCKED khi URI chưa publish. Local isolated creation + unfunded activation revert + funded-unenrolled EnrollmentRequired + enrolled-funded activation PASS, với local dependency addresses và URI local-only. Ngay sau create, activation unfunded revert FundingGoalNotReached, chưa chứng minh enrollment fix: future HIGH-1 gate phải có funded-unenrolled read-only fixture simulation, không gửi negative activation tx. Evidence submission phải trước proposal/acceptance theo source.

Frontend426/indexer7/contracts130 PASS; typecheck/lint/build/Forge format/diff checks PASS; initial script typecheck failure đã sửa và log retained. **READY FOR FRESH SEPOLIA PREFLIGHT = NO / BLOCKED tại metadata/public URI và canonical calldata.** Không fresh Sepolia signing preparation, no signatures/blockchain writes/upload/production deployment/push; old D giữ historical. HIGH-1 AWAITING END-TO-END ACCEPTANCE; production HIGH-2 OPEN và full audit vẫn BLOCKED. [D2 plan](PHASE3_D2_ACCEPTANCE_PLAN.vi.md), [offline evidence](evidence/phase3-secure-redeployment/d2/README.md). Mục này chỉ cập nhật latest preparation status, không rewrite evidence gates lịch sử.


## D2 metadata publication check — 06/10/2026

**D2 METADATA PUBLICATION = BLOCKED; D2 creation = NOT YET EXECUTED; READY FOR FRESH SEPOLIA PREFLIGHT = NO.** Exact prepared payload giữ nguyên 685 bytes; SHA-256 `ff423fa1551de7591888ed662f087cccb1c9855402c7ff777713d21099bb97da`, Keccak256 `0x9adf8ef9317143de5a73a2ee5e8ed8bfa0a39921d1c0718d6008ebe9971c6dac`. UTF-8 JSON.stringify insertion order, no BOM/no newline và hash verification PASS. Payload có D2/remediated generation, ba địa chỉ mới, một milestone, old D historical/superseded; nhưng **không chứa slug `phase3-sepolia-d2`, goal 1 mUSDC hoặc reviewer budget 20 mUSDC** theo yêu cầu publication. Các giá trị này nằm trong form state riêng. Không tự sửa authoritative bytes đã hash, không upload payload chưa đạt content check. Cần xác nhận publish nguyên bytes hay chuẩn bị version mới có các nội dung còn thiếu trước publication.

Đính chính blocker tooling trước: có evidence deployed pinning endpoint `https://trustlaunch-pinning.tienmanh1728.workers.dev/v1/pins`, origin `https://trustlaunch.pages.dev` và local upload access token present; thiếu local PINATA_JWT/UPLOAD_ALLOWED_ORIGIN không chứng minh remote worker unavailable. Remote availability chưa kiểm tra vì content gate BLOCKED. Không in secret values. CID/canonical URI/public readback/canonical ProjectInput/canonical unsigned calldata vẫn PENDING; local-only artifacts giữ nguyên. Không fresh Sepolia simulation/read, signatures, blockchain writes hoặc push. Evidence: `docs/evidence/phase3-secure-redeployment/d2/00-preparation/d2-metadata-publication-check.json`.

## Disposition — 09/11/2026

Nội dung phía trên giữ nguyên như snapshot 06/10. Trạng thái hiện hành của từng finding nằm ở [STATUS_REGISTER.md](./STATUS_REGISTER.md#audit-findings-closed-on-2026-11-09). Chưa chạy lại full re-audit.

| Finding | Trạng thái 09/11 | Bằng chứng |
|---|---|---|
| FSA-H02 | **CLOSED (superseded)**: Portfolio Public v1.0 cố ý không có wallet routes; reviewer page thuộc Full DApp build riêng | `frontend/src/app/fullRoutes.tsx:59`; build check "no Full DApp route chunks" |
| FSA-M01 | **CLOSED (superseded)**: production là release v1.0.0 (tag `4f451b64`, 04/11), không có create form | GitHub release v1.0.0 |
| FSA-M02 | **CLOSED (fixed)**: từ chối input >6 chữ số thập phân trước khi chuyển đổi | `frontend/src/blockchain/tokenAmount.ts:7`, `tokenAmount.test.ts` |
| FSA-L01 | **CLOSED (fixed)**: `forge fmt --check` PASS trong CI | `.github/workflows/ci.yml:96`; run 42649686126 |
| FSA-L02 | **CLOSED (re-checked PASS)**: Modal chung giữ Tab/Shift+Tab trong dialog, nền `inert` với portal; 7 dialog đều dùng | `Modal.tsx:37-44`; `ReviewCards.test.tsx:53`, `ReviewLifecycle.test.tsx:269` |
| FSA-L03 | **CLOSED (re-checked PASS)**: đo Chromium 360/768/1440px, light/dark, cả Portfolio Public và Full DApp build: `/explore` và `/` có scrollWidth = viewport | Đo Playwright thủ công 09/11 |
| FSA-M03 | **OPEN**: gateways Phase 1–3 chưa có `onReplaced` | Xem status register |
