# Phase 3 — chuẩn bị Sepolia acceptance

Ngày 2026-10-06, Asia/Saigon (UTC+07:00). **PREPARATION ONLY**. `main`, HEAD `2640b586baf1bfa690667f853dd666bb2c85f260` (`fix: close Phase 3 frontend readiness review`). Phase 2 CLOSED/PASS; core security review PASS; frontend Steps 1–5/final review PASS. Frontend413/indexer6 và CI contracts/frontend PASS là baseline, không phải tests/CI chạy lại hôm nay.

**PHASE 3 SEPOLIA ACCEPTANCE PREPARATION = PASS**

**READY FOR CONTROLLED SEPOLIA EXECUTION**

Không deploy/broadcast, không wallet signature/faucet/token transaction, không đổi production frontend hay matrix SEP statuses. Mọi giao dịch trong checklist dưới đây **NOT RUN**. Read-only RPC và offline EVM simulation chỉ chứng minh readiness. Tier A không đóng toàn bộ Phase 3; Tier B gồm real timeout/retry và delayed withdrawal vẫn bắt buộc theo matrix.

## Nguồn và quyết định

Đọc protocol [design](./PHASE3_REVIEWER_SYSTEM_DESIGN.vi.md), [ADR](./adr/ADR_PHASE3_REVIEWER_STAKING_COORDINATOR.vi.md), [staking implementation](./PHASE3_REVIEWERSTAKING_IMPLEMENTATION.vi.md), [coordinator implementation](./PHASE3_REVIEWCOORDINATOR_IMPLEMENTATION.vi.md), [core review](./PHASE3_CORE_SECURITY_REVIEW.vi.md), [frontend design](./PHASE3_FRONTEND_DESIGN.vi.md), [frontend matrix](./PHASE3_FRONTEND_ACCEPTANCE_MATRIX.vi.md), các Step1–5 reports và [final review/closure](./PHASE3_FRONTEND_FINAL_REVIEW.vi.md). Contract [matrix](./PHASE3_ACCEPTANCE_MATRIX.vi.md) SEP01..09 là closure gate riêng. Những NOT STARTED/BLOCKED lịch sử không thay verdict closure cuối.

Inspect actual `contracts/src/{ReviewerStaking,ReviewCoordinator,ProjectRegistry,MilestoneEscrow}.sol`, token thực ở **`contracts/src/mocks/MockUSDC.sol`** (không có `src/MockUSDC.sol`), scripts/Foundry config, manifests, frontend `config.ts`, `.env.example`, RPC transport và metadata preparation. Actual code quyết định constructor/ABI/predicates.

## 1. Graph, reuse và immutable compatibility

```mermaid
flowchart LR
  T[Existing MockUSDC] --> R[Existing ProjectRegistry]
  R -->|constructor argument| C[NEW ReviewCoordinator]
  C -->|constructor creates child| S[NEW ReviewerStaking]
  T -->|registry fundingToken| C
  T --> S
  R -->|createProject reviewer=C| D[NEW Project D escrow]
  R -->|createProject reviewer=C| E[NEW timeout fixture E escrow]
  C -->|immutable reviewer authority| D
  C -->|immutable reviewer authority| E
```

| Contract | Quyết định | Constructor / nguồn args | Immutable / authority |
|---|---|---|---|
| MockUSDC | REUSE EXISTING `0xB6e887c91aEE5bF543545ccdF2Df717844ECd609` | Historical `constructor(uint256 initialSupply)`; không gọi lại | ERC20 exact-transfer, decimals6; không owner/admin mint API, faucet bounded |
| ProjectRegistry | REUSE EXISTING `0xD41e0f22C003F6df0F6ff6A69b279A6d29dc2c3e` | Historical `constructor(IERC20 fundingToken_)` = token trên | fundingToken immutable; no owner/admin; factory permissionless |
| ReviewCoordinator | DEPLOY NEW, **một top-level creation tx** | `constructor(ProjectRegistry registry_)` = existing Registry trên | registry/token/staking/policyHash immutable; token đọc từ Registry; no owner/admin/pause/proxy/setter |
| ReviewerStaking | DEPLOY NEW **bên trong Coordinator constructor**, không separate tx | `constructor(IERC20 token_, address coordinator_)` = Registry.fundingToken, `address(this)` của Coordinator đang construction | token/coordinator immutable; only coordinator có lock/settle authority; no deployer privilege |
| MilestoneEscrow D/E | NEW PROJECT qua existing factory, không standalone deployment | `(token, msg.sender, input.reviewer, goal, fundingDeadline, reviewPeriod, retryPeriod, milestones)` | token/creator/reviewer/goal/times immutable; human reviewer gọi Coordinator, không escrow approve/reject |
| Phase1 escrow, Phase2 A/B/C | Giữ baseline; không dependency mới | Không redeploy/enroll/migrate | Không thay roles/state/accepted evidence |

**Không circular dependency cần workaround.** Staking cần coordinator address nhưng constructor không yêu cầu code của coordinator có sẵn. Coordinator tạo child bằng `new ReviewerStaking(token,address(this))`, verify getters ngay; đây là strategy implementation/tests. Không predicted address, initializer, rebind hay standalone staking deployment.

Registry `createProject` không chặn reviewer contract; factory truyền địa chỉ Coordinator mới vào escrow constructor. Escrow chỉ cấm zero/creator==reviewer, không yêu cầu reviewer EOA. Registry và token runtime hiện tại match local artifacts (kể cả Registry immutable token). Source/Foundry settings không khác deployment checkpoints tương ứng. Offline rehearsal tạo escrow qua factory thật và enroll full20 thành công. Token support kiểm tra code, decimals6, exact transfers đã security-reviewed. Không Phase2 mutation nào cần cho integration; A/B/C giữ immutable EOA reviewer, không opt-in retrospectively.

**Enrollment trước funding**, rồi activation: tránh fully-funded escrow bị permissionless activate trước khi register. Contract activation permissionless; Creator-only button là frontend policy. Sau activation chưa enrolled sẽ mất enrollment vĩnh viễn, không có repair API.

## 2. Exact deployment sequence và verification

1. Fresh read-only baseline: chain11155111, Registry/token code + bytecode/source/constructor, fundingToken/decimals/faucet, wallet funding/control, no existing Phase3 accepted deployment. So HEAD/artifact settings; ký riêng authorization execution khi thực hiện sau này.
2. Deployer dự kiến `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce` deploy **ReviewCoordinator(existing Registry)**. Value0 ETH; gas trả bằng Sepolia ETH. Constructor token không truyền tay: đọc Registry. Constructor tự tạo child Staking. Không có second deployment signature.
3. Sau receipt: status success, chain, canonical block/hash, sender hoặc documented wrapper/inner execution, creation input chính xác artifact + ABI constructor Registry; lấy actual Coordinator address, đọc `staking()` để lấy child. Không dự đoán địa chỉ trước tx.
4. Code cả hai + bindings/constants/policyHash + bytecode immutable slots phải khớp. Staking child constructor `(token,Coordinator)` lấy từ trace/creation evidence; nếu RPC không có trace, dùng getter/bytecode binding và explorer creation evidence, không invent child transaction hash. Child cùng deployment receipt/block, internal CREATE.
5. Record accepted Phase3 deployment evidence riêng; giữ Phase2 manifests. Source verify Coordinator/child riêng; cấu hình local frontend chỉ sau bước4; production build/public rollout chỉ sau local TierA checks.

Post-deploy read commands (read-only; biến mới lấy từ receipt):

```bash
cast chain-id --rpc-url "$SEPOLIA_RPC_URL"
cast block-number --rpc-url "$SEPOLIA_RPC_URL"
cast receipt "$DEPLOYMENT_TX_HASH" --rpc-url "$SEPOLIA_RPC_URL" --json
cast code "$COORDINATOR" --block "$B" --rpc-url "$SEPOLIA_RPC_URL"
cast call "$COORDINATOR" 'registry()(address)' --block "$B" --rpc-url "$SEPOLIA_RPC_URL"
cast call "$COORDINATOR" 'token()(address)' --block "$B" --rpc-url "$SEPOLIA_RPC_URL"
cast call "$COORDINATOR" 'staking()(address)' --block "$B" --rpc-url "$SEPOLIA_RPC_URL"
cast call "$COORDINATOR" 'policyHash()(bytes32)' --block "$B" --rpc-url "$SEPOLIA_RPC_URL"
cast code "$STAKING" --block "$B" --rpc-url "$SEPOLIA_RPC_URL"
cast call "$STAKING" 'token()(address)' --block "$B" --rpc-url "$SEPOLIA_RPC_URL"
cast call "$STAKING" 'coordinator()(address)' --block "$B" --rpc-url "$SEPOLIA_RPC_URL"
```

Chọn B>=deployment block; save block hash/time rồi mọi getter pinned B, recheck canonical hash cuối. Dùng `cast call ADDRESS 'NAME()(uint256)' --block "$B" ...` cho **từng constant** ở bảng tiếp; `decimals()(uint8)` tại token. Verify Coordinator global `totalAvailable/totalReserved/totalRefundable/totalRewardCredit` và Staking `totalPrincipal/totalSlashCredit` ban đầu0; token balances custody0 (direct unsolicited donations phải ghi rõ nếu có).

Policy = keccak256(full ABI encode `(chainId,Coordinator,Staking,Registry,token,M,B,R,P,W,X,V,C,reviewPeriod,retryPeriod)`); 5+5+5 static-word encodings concatenated như source, **không encodePacked addresses**. Script recompute độc lập constants và bindings. Future runtime verification phải patch/verify **all immutable reference slots** rồi compare toàn non-immutable bytecode; existing Phase1 verifier không tự hỗ trợ hai contracts mới, không chạy nó rồi claim Phase3 verified.

## 3. Frozen config / economics

| Nguồn | Getter | Giá trị | Configuration class |
|---|---|---|---|
| Staking | token, coordinator | Existing token, new Coordinator | Constructor immutables |
| Staking | MINIMUM_STAKE |100000000 raw =100.000000 mUSDC|Constant |
| Staking | BOND_PER_REVIEW |100000000 raw|Constant mỗi accepted attempt |
| Staking | INACTIVITY_SLASH |10000000 raw =10.000000 mUSDC|Constant |
| Staking | WITHDRAWAL_DELAY |172800 seconds|Constant48h |
| Staking | MAX_CONCURRENT_REVIEWS |4 per wallet|Constant; collateral cũng giới hạn |
| Coordinator | registry, token, staking, policyHash | Registry constructor arg; token/child derived; domain hash | Immutables |
| Coordinator | REWARD_PER_REVIEW |10000000 raw|Constant approve/reject valid, không timeout reward |
| Coordinator | ACCEPTANCE_TIMEOUT |86400 seconds|Constant maximum24h |
| Coordinator | MINIMUM_REVIEW_TIME |86400 seconds|Constant admission >=24h remaining |
| Coordinator | REVIEW_PERIOD / RETRY_PERIOD |172800 /172800|Constants enforce escrow constructor terms khi register |
| Escrow | reviewPeriod / retryPeriod |172800 /172800|Project constructor args, enrollment exact match |
| Enrollment | projectId |Registry record thực của Creator|Runtime arg, Funding only |
| Enrollment | budget |`2 * milestoneCount * 10000000`|Derived exact atomic transfer from Creator, no top-up API |
| Proposal | projectId/milestoneId/proposedReviewer |Current Submitted attempt, named wallet|Runtime args; stake not checked until accept |
| Decision | reviewId/approved/rationaleHash |Exact accepted snapshot, nonzero hash|Runtime args, assigned wallet only |

`acceptBy=min(proposal inclusion time+86400,D−86400)`. Propose/accept require D−chainTime>=86400; accept<=acceptBy. Decision<=D; accepted timeout>D. Proposal expiry>acceptBy hoặc proven stale snapshot. Invitation không lock; accept lock100/reserve10 vẫn giữ; decision release100 + reward10 atomic. Timeout slash10/release90 + return reserved10 về project budget, credit Creator trong Staking. Retry cần **new submitEvidence** sau rejection/timeout1, trước/đúng retryDeadline; attempt2 ID khác, không attempt3; same reviewer allowed nếu eligible, nhưng acceptance fixture dùng B distinct.

## 4. Read-only Sepolia baseline / role wallets / faucet

Durable [baseline JSON](./evidence/phase3-sepolia/preparation/baseline.json): chain11155111, B **11850255**, hash `0xb6bb52299484e77acb067ee90db99a89faeb21fea7997a8d061f909f5fac1ce2`, timestamp1791221304 = 2026-10-06 00:28:24 Asia/Saigon. Registry runtime13669 bytes/token2050 bytes, both exact non-immutable bytecode + immutable binding PASS. Deployment receipts match manifests; Registry deployed11793704, token11769037. Reads dùng latest pinned state và receipts, không historical `eth_call`/archive state.

Registry count3: A `0x75610bab15b1cb674db46812973d520769b32995a4bde920a2c5e0de1d65730b` stateFunding; B `0xb99ca97d29de9f6bcff8096d4022536d88f58c47b9e503f5c1bd862e28977435` Completed; C `0x5ead486c337716875454c01ea54a38001972f35f3804636ea260ccb4c9e964d4` Funding. C acceptance là **creation/public readback**, không completed funding lifecycle. Vì vậy D là next canonical concept, không yêu cầu C complete/fund và không thay accepted Phase2 verdict.

| Role | Public address | ETH snapshot | mUSDC snapshot / faucet |
|---|---|---:|---|
| Deployer + Creator + minimal Contributor + cleanup |`0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce`|2.178864334538767447|1900.000000; faucetMinted0, cap remaining10000, callable |
| Reviewer A |`0xA52992d10d8E9a6bb0689109E953F0BAb98CBF69`|1.048961567707540096|0; minted1000, remaining9000, callable now |
| Reviewer B **candidate**, prior Phase1 contributor |`0x87Dd4D01056B295dEAe4396d8A7603175361A270`|1.064829423306108664|100.000000; minted1000, remaining9000, callable now |
| Optional observer / separate contributor |TBD locally by user before scenario|Fresh check required|Separate contributor needs1 per project; do not infer faucet history |

Wallet control phải kiểm tra explicit connect/selected full address trên approved provider trước signature; historical receipt không chứng minh current control. B dùng được sau user xác nhận quyền kiểm soát và đồng ý inactivity scenario; nếu không, chọn distinct controlled wallet và rerun funding/faucet preflight. Không lấy key/seed trong chat. Creator/deployer historical public role phù hợp; delegated wallet có thể có outer wrapper. Nếu wallet uses delegation/7702, record outer sender/target và decoded **inner target/selector/value**, actual Creator events/token deltas. Không assume `tx.to==contract` luôn đúng hoặc bypass warning; không tự thay deployment flow bằng delegation.

Faucet actual constants: 1000.000000/call (`1000000000` raw), cooldown86400 seconds, lifetime10000.000000 (`10000000000` raw). Final partial mint được cap remaining. Callable iff minted<cap và last=0 hoặc chainTime>=last+86400. Snapshot A/B đều hết cooldown. **A cần một future faucet call1000 rồi stake100**, không faucet hôm nay. Creator không cần faucet; B không cần faucet nếu100 balance vẫn còn. Không unlimited mint hoặc reset cap.

| Requirement upfront, no recycling | TierA D | TierB E bổ sung | A+B tổng raw |
|---|---:|---:|---:|
| Creator reviewer budgets |20.000000|20.000000|40000000|
| Creator self-contribution |1.000000|1.000000|2000000|
| Reviewer A principal |100.000000|0 (reuse D bond after release)|100000000|
| Reviewer B principal |0|100.000000|100000000|
| Total |121.000000|121.000000|242000000|

Creator upfront42 đủ cả D/E. A stake100 sau D approval vẫn100, reuse cho E attempt1; E timeout còn90. B stake100 cho attempt2, timeout còn90. Không A reaccept với90 hoặc giả capacity1. Separate contributor option: Creator needs40, contributor needs2 tổng; khi D only contributor1; other requirements giữ nguyên. Existing faucet đủ mỗi role ngay snapshot; chưa có token-cap blocker. Recheck ngay trước execution; spent balance/control thay đổi có thể tạo gate. No approval reuse across Coordinator/Staking/escrow: each exact spender, exact required amount.

## 5. ETH / transaction budget

Không quote exact Sepolia gas từ aggregate offline rehearsal. Mọi tx value0 ETH; deployment/project creation là hai loại expensive nhất, Creator cần budget nhiều medium/small tx, reviewer ít hơn. ETH cần cho faucet/approve/stake/accept/decision/claims, kể cả permissionless cleanup; mUSDC không trả gas.

| Wallet | TierA D tx count | TierB E thêm | Withdrawal thêm | Gas drivers |
|---|---:|---:|---:|---|
| Deployer (same Creator) |1 deployment|0|0|Coordinator+child creation |
| Creator / contributor / cleanup |12|16|0|create, budget approve+register, escrow approve+fund, activate, evidence, propose, finalize/withdraw, close/refund; E includes retry,2 timeout, compensation, contributor refund |
| A |5|1|4|approve/stake/accept/decision/reward; E accept reuses stake; request/cancel/re-request/withdraw after E timeout |
| B |0|3|0|approve/stake/accept2 |

TierA total18; E adds20; mandatory delayed withdrawal adds4 =42, plus A faucet1 =**43** planned real tx if all fresh approvals. Optional cancel/re-propose before A accept adds2; optional observer replaces cleanup caller without adding tx. Allowance already sufficient can remove corresponding approval; faucet/funding shortfall changes count explicitly. Stake balances fresh0 on new child; no unsolicited top-up assumed. Separate contributor shifts funding/refund calls from Creator, not count. E Creator16 = create/approve-budget/register/approve-escrow/contribute/activate/evidence1/propose1/evidence2/propose2/timeout1/timeout2/claimSlashCredit/close/claimProjectRefund/claimRefund.

Before each signature get fresh estimateGas for exact creation/call, wallet gas limit/maxFeePerGas/priority, and ETH balance; conservative reserve `sum(planned gas limits * max fees) + contingency`, never use price label USD as ETH quote. Use current wallet simulation margin without asserting future inclusion or fixed gas. Snapshot ETH amounts look ample qualitatively, but no exact future fee sufficiency claim. Deployer13 TierA total when roles merged; do not double-count1 deployment.

## 6. Canonical fixtures / metadata

| Field | Project D — TierA | Project E — TierB |
|---|---|---|
| Slug |`phase3-sepolia-d`|`phase3-sepolia-e-timeout`|
| Title |`TrustLaunch Phase 3 Sepolia D`|`TrustLaunch Phase 3 Sepolia E Timeout`|
| Creator |Known Creator above|Same |
| Reviewer model |Escrow immutable reviewer=accepted new Coordinator; named A invited later|Coordinator, A attempt1/B attempt2, voluntary inactivity |
| Goal/allocation |1.000000 mUSDC /1000000 raw|Same |
| Milestone count |**1**, milestoneId0,100% allocation|**1**, ID0; two attempts sufficient |
| Funding deadline |`T0+604800` (7days)|Own fresh `T0+604800`|
| Submission deadline |`T0+1209600` (14days), > fundingDeadline|Same relative policy |
| Review/retry |172800 /172800 seconds|172800 /172800 |
| Criterion exact UTF8 |`Record Phase 3 approval, collateral release, reward claim and public readback`|`Record real Sepolia inactivity timeouts, retry exhaustion and separate refunds`|
| Metadata |version1 title/description/milestones criteria using existing serializer|Separate version1 document/description of agreed scenario |

Local exact canonical bytes đã chuẩn bị, **chưa pin/public upload**, và verify bằng actual frontend serializer/verification helpers. [Fixture manifest](./evidence/phase3-sepolia/preparation/fixtures.json) giữ projectId/escrow/coordinator/metadataURI=null, không generated ID. Files [D](./evidence/phase3-sepolia/preparation/project-d-v1.json)329 bytes và [E](./evidence/phase3-sepolia/preparation/project-e-v1.json)361 bytes.

| Fixture | Metadata Keccak256 | Criterion Keccak256 |
|---|---|---|
|D|`0x3a99c949d20eadb0ac80db540551e69b3ce3e8726b8af175306595e1e5309ce9`|`0xd92e53ad8345af4cd9ea5e2bbfb580ba982ff23d59ea6a35e000ea3e79468dda`|
|E|`0x4c34d20bcefd6aa6900e774aedb10b8f0a085154f189244fc708ba943ed95ce2`|`0x86987c06e7bb441f262426f7935888668bb07b978bc9fb1f2e526d4ff313b126`|

T0 = fresh Sepolia preflight block.timestamp at **execution fixture finalization**, record numeric Unix seconds and UTC+07:00 display in signed confirmation; dates deliberately not fixed to preparation time. First prepare exact deadlines, then ensure they remain future before create; expired fixture must be rebuilt explicitly. Review deadline only from evidence receipt inclusion time+48h, not funding/submission deadline. Retry deadline from timeout1 processing timestamp+48h. One milestone proves decision/reward/terminal refund; **separate E** needed because D Completed cannot also timeout/retry. No second milestone needed.

No final Project ID/address generated now. Creator+slug-derived hash obtainable on-chain via `projectIdFor` during future preflight; after create use actual `ProjectCreated`/Registry readback. Check slug unused then; never assert count/index is ID. E created only when participants ready for real wait.

Use existing `prepareProjectMetadata` / `verifyProjectMetadata` in `frontend/src/blockchain/registry.ts`: canonical JSON.stringify UTF8 bytes, no BOM/trailing newline; criteriaHash=Keccak exact criterion; metadataHash=Keccak exact serialized bytes, **not SHA256/CID**. Pin exact bytes with existing metadata workflow only in execution, record CID/URI (<256 bytes), independently fetch public bytes and verify hash before signature. Download/preserve bytes, never put future placeholder URI into signed project. Metadata upload is external write, not performed today. Evidence document publish exact bytes+hash+safe URI; frontend does not verify evidence contents, reviewer explicitly checks correct bytes via other source acknowledgment. Rationale normalized CRLF/CR→LF without trim, download same UTF8 text before decision; on-chain nonzero rationaleHash only. Missing metadata/evidence retrieval is execution gate, not hash guess.

## 7. TierA — executable immediate success path

Common signing gate **before EVERY row/approval/faucet**: report ACTION, WALLET full public address, CONTRACT actual target (or creation + verified bytecode), METHOD+args, VALUE0 ETH / exact TOKEN AMOUNT+spender, EXPECTED RESULT. STOP for that user signature in interactive execution. Do not auto-advance to next signature. Receipt → reload → same-block getters/token balance deltas → compare events+canonical block/hash → evidence → next row. Each tx one gate; no hidden batch. Hash unknown: stop all dependent writes, receipt-only recheck; no resend.

C=Creator, A=Reviewer A, K=Coordinator, S=Staking, T=Token, X=actual D escrow. Each numbered row below is one future transaction except deployment's internal child. All states below are **expected**, not observed live Phase3 results.

| # | Caller / target / method | Frontend action | Before → expected after | Capture |
|---|---|---|---|---|
| A01 |Deployer / creation `ReviewCoordinator(Registry)`|Controlled deploy tool, separate from browser|No accepted K/S → code/bindings/policy exact; zero liabilities|Creation receipt/input/child CREATE/block + all getters/bytecode |
| A02 |C / Registry `createProject(inputD)`|`/sepolia/create` explicit Phase3 opt-in|Unused slug → actual ID/X, Funding/current0/Pending/count0, K reviewer,48h terms|ProjectCreated + Registry forward/reverse + all immutable terms/metadata bytes |
| A03 |C / T `approve(K,20000000)`|Allow exact reviewer budget|Allowance insufficient →20; still unenrolled, no principal change|Approval receipt/allowance; skip if sufficient fresh |
| A04 |C / K `registerProject(idD)`|Nạp ngân sách và thiết lập đánh giá|Funding/existsfalse →existstrue,available20/reserved0/refundable0/openIDs0/notclosed|RewardFunded/ProjectRegistered; C token−20,K+20 |
| A05 |C / T `approve(X,1000000)`|Approve funding1|Allowance insufficient →1; contributed still0|Approval receipt/spender; skip only fresh sufficient |
| A06 |C / X `contribute(1000000)`|Contribute1 mUSDC|Funding0 →Funding total1/goal1, contributions(C)=1|ContributionReceived; C−1,X+1 |
| A07 |C / X `activateProject()`|Activate after fresh enrolled preflight|Funding/full/enrolled →Active/milestone InProgress|ProjectActivated + K budget unchanged |
| A08 |C / X `submitEvidence(0,hD,uriD)`|Existing Submit evidence|InProgress →Submitted/count0/D=inclusion+172800|EvidenceSubmitted, exact bytes/hash/URI/getMilestone/D |
| A09 |A / T `approve(S,100000000)`|Reviewer approve100|Insufficient allowance →100; T/A staking unchanged|Approval/spender; A faucet first if balance<100 |
| A10 |A / S `stake(100000000)`|Stake100|Principal0 →T100/A100/L0/Q0/N0/capacity1|ReviewerStaked, token−100,S+100 |
| A11 |C / K `proposeReview(idD,0,A)`|Mời reviewer early, preferably same session as evidence|Submitted/empty/available20 →proposal open/available10/reserved10, staking unchanged|ReviewProposed, nonce/proposalId/reviewId/acceptBy/D/snapshot |
| A12 |A / K `acceptReview(proposalId)`|Nhận đánh giá|Named/current,chain<=acceptBy,>=24h remaining,T/A>=100 →Accepted/openReview,T100/L100/A0/N1,Kcapacity0|ReviewAccepted/StakeLocked; beneficiaryC,deadline unchanged |
| A13 |A / K `recordDecision(reviewId,true,hRationale)`|Approve milestone explicit acknowledgment + rationale|Accepted/exact snapshot,now<=D →DecidedApprove,escrowApproved,count0;lockSettled no timeout,T100/L0/A100/N0; rewardCredit10,available10/reserved0/openIDs0|DecisionForwarded/ReviewSettled/StakeReleased; no automatic finalize |
| A14 |A / K `claimRewards()`|Claimable reviewer reward|Own credit10 →0,A token+10,K−10|RewardPaid + exact token deltas; no approval |
| A15 |C / X `finalizeMilestone(0)`|Existing Finalize|Approved/Active →Released/Completed,credit1|MilestoneFinalized,totalReleaseCredited1,creatorWithdrawable1 |
| A16 |C / X `withdrawReleasedFunds()`|Existing creator withdrawal|Withdrawable1 →0,totalCreatorWithdrawn1,C token+1|CreatorWithdrawal + escrow token0 |
| A17 |C / K `closeProjectBudget(idD)`|Chốt ngân sách reviewer|Completed/available10/no pointers →closedtrue,available0/refundable10|ProjectBudgetClosed; **no token transfer** |
| A18 |C / K `claimProjectRefund(idD)`|Claim unused reviewer budget|Refundable10 →0,C+10,K−10|RewardRefunded + buckets/token deltas |

A09/A10 can happen before A08 to conserve review window; table is dependency-valid, do not wait until late admission. Faucet if needed is **additional separate gate** `A→T.faucet()` amount1000 expected, receipt+new balance first. A08→A11→A12 within first few hours recommended; 24h is maximum, no on-chain deadline extension. Optional quick unaccepted cancel/re-propose: insert propose→cancel→re-propose before A12, two extra signatures, no slash/lock; timed expiry not required TierA.

Public readback after invite/accept/decision/claims and final: K states distinguish proposed/accepted/approved; token/principal/reward separate. Disconnect wallet, direct `/sepolia/projects/<actual-id>#review`, fresh reload and manual refresh; reconnect same EIP-6963 provider/account, wrong-chain then explicit Sepolia return, no auto signatures, no focus requests. Copy known tx hash/context before navigation; mounted-memory loss on reload is documented accepted limitation, never claim durable tx persistence.

## 8. TierB — mandatory deferred real-time timeout/retry + withdrawal

**Full timeout/retry MUST execute on Sepolia before full Phase3 closure**, per contract SEP06/07 and frontend SEP06. Immediate TierA can PASS separately while TierB remains NOT RUN/IN PROGRESS. There is **no supported shorter enrollment**: review=retry=48h constants; acceptance24h is not review timeout. Anvil time travel evidence is local only. No Sepolia `evm_increaseTime`, no altered constants or testing gateway.

1. With explicit participant agreement create/enroll/fund/activate E using same1milestone/goal1/budget20 and separate gates. Reuse A's100 principal after D settles; B approve/stake100 ready beforehand. No withdrawal request for A's100 before E accept.
2. C submits evidence1; propose A and A accepts early. Save real receipt deadline **D1**. At D1−1/D1, only read/simulate boundary; do not try to force exact timestamp live inclusion. At chainTime<=D1 timeout disabled, credit0, lock100 remains.
3. Wait **actual chainTime>D1** (~48h from evidence1). C or agreed unrelated controlled observer calls `K.settleTimeout(reviewId1)`. Capture canonical inclusion timestamp>D1. Review TimedOut, escrowRejected/count1/Active/retryDeadline=timeout receipt time+172800; A principal90,L0,A90,N0,capacity0; creator global slashCredit+10; budget available20/reserved0; no reward. Permissionless caller chooses no slash victim/amount.
4. C submits evidence2 **before/at retryDeadline**, preferably immediately after timeout readback; Submitted/count1, new D2=inclusion+172800. Only then propose B/accept2 early; new proposal and review ID distinct attempt2; B100 lock. Old A decision/timeout replay use read-only `eth_call`/frontend disabled state and capture rejection, no intentional failing signed tx. Old settled record retained. Same-reviewer shortcut not used.
5. Wait **actual chainTime>D2** (~another48h). Permissionless `settleTimeout(reviewId2)` →TimedOut, escrowFailed/count2/Refundable, refundPool1, A/B each90 principal/0locks/0capacity, reward0, C compensation total20 if no prior claims, Coordinator budget available20/no pointers/reserved0; no third invitation/attempt.
6. Separate C `S.claimSlashCredit()` →own global credit20→0/token+20 (if other project credits exist, record full actual amount; expected **increment**20 belongs E). C `K.closeProjectBudget(idE)` →refundable20; C `claimProjectRefund(idE)` →0/token+20; contributor=C `X_E.claimRefund()` →token+1/remainingRefundPool0/totalRefunded1. Three separate ledgers/claims, each gate/receipt/readback. Close can precede compensation; no hidden dependent batch.
7. Withdrawal mandatory SEP05/frontend SEP05: after A timeout1, A `requestWithdraw(90000000)` →Q90/A0/readyAt=receipt+172800; separate `cancelWithdraw()` clears Q/time; re-request90 starts **fresh48h**; no locked principal touched. Chain>=new readyAt permits `withdraw()` →T0/Q0/readyAt0/A0/A token+90. Schedule this alongside second review48h; request/cancel/re-request receipts + real mature receipt required. B may later withdraw90 separately if desired (adds2tx, not minimum). Do not withdraw A before E first accept; pending Q blocks100 bond.

Schedule in UTC+07:00 from actual chain inclusion times; maintain D1, retryDeadline, D2, withdrawalReadyAt with reminders for operator, no automatic tx. Minimum ~96h+transaction overhead for two timeout attempts if immediate retry; retry can add up to48h so completion can approach6days. Delayed keeper moves retry start to processing time; no guaranteed inclusion. Missed retry yields separate baseline timeout/refund reason and **does not prove accepted attempt2 timeout**; report FAIL/incomplete and choose new fixture under later authorization, never reset same attempt/deadline.

If someone already processes direct escrow timeout, settle stored old Coordinator review economics via `settleTimeout(oldId)` reconciliation once; never target new submission. If proposal was never accepted, `expireProposal` cleanup and baseline timeout are separate tx, no inactivity slash. Direct-first case is supplemental local-reviewed behavior, not required second live fixture here.

## 9. Frontend / contract environment / explorer plan

Actual new frontend build keys, **no values filled today**:

```text
VITE_SEPOLIA_REVIEWER_STAKING_ADDRESS=<actual child from staking()>
VITE_SEPOLIA_REVIEW_COORDINATOR_ADDRESS=<actual accepted Coordinator>
VITE_SEPOLIA_REVIEW_COORDINATOR_DEPLOYMENT_BLOCK=<actual deployment block>
```

Both addresses required by `readReviewerConfig()` in dev **and production**; zero/malformed fail closed. Deployment block optional but use actual verified block >=Registry11793704; omitted fallback is Registry lower bound (more log paging), not future/head guess. Local ignored `.env.local` additionally needs `VITE_SEPOLIA_REGISTRY_ADDRESS`, `VITE_SEPOLIA_REGISTRY_DEPLOYMENT_BLOCK=11793704`, `VITE_SEPOLIA_MOCK_USDC_ADDRESS` from accepted manifest; `VITE_ONCHAIN_CHAIN_ID` omitted/11155111. `VITE_SEPOLIA_RPC_URL` parsed dev but Sepolia gateways use approved PublicNode/Tenderly pool; custom RPC effective only explicit dev Anvil. Production Registry/token/block use checked-in manifests, overrides ignored. Phase1 `VITE_SEPOLIA_ESCROW_ADDRESS`/`...ESCROW_DEPLOYMENT_BLOCK` are legacy `/sepolia` dev config, not project D/E discovery dependency. No production31337, no keys in any VITE variable.

Local Sepolia config → browser binding/read checks → controlled TierA browser transactions/checkpoints → production build with actual three keys → typecheck/build/public-runtime → separately authorized HTTPS rollout → public wallet-free/reconnect/readback. Public target **https://trustlaunch.pages.dev**. Public-origin readbacks are needed to finish TierA; local TierA mechanics first avoid deploying config before verification. TierB execute on verified origin after participants agree. Hosting workflow unchanged; no hosting/publishing task executed here.

Phase3 deploy script actual env names: `EXPECTED_CHAIN_ID` (default11155111; `.env.example` historical31337 must override), `REGISTRY_ADDRESS`, `FUNDING_TOKEN_ADDRESS`, `EXPECTED_DEPLOYER_ADDRESS`, **`PRIVATE_KEY`**. Private key loaded locally only, never echoed/pasted/committed; signer must derive expected public address. `SEPOLIA_RPC_URL` supplied to Forge CLI, not script constructor. `ETHERSCAN_API_KEY` optional CLI verification; Foundry has no named rpc_endpoints/etherscan table in `foundry.toml`. Old DeployTrustLaunch/DeployProjectRegistry scripts do not deploy Phase3 and must not be used to redeploy reused anchors. Legacy `REVIEWER_ADDRESS/CREATOR_ADDRESS/FUNDING_GOAL/...` are Phase1 tool variables, not required for new K deployment.

Future non-broadcast fork preflight, after local secret loading and input checks, from `contracts`:

```bash
# REQUIRED: input env is loaded privately; EXPECTED_CHAIN_ID explicitly11155111.
forge script script/DeployPhase3.s.sol:DeployPhase3 --rpc-url "$SEPOLIA_RPC_URL" -vv
```

No live/broadcast command run or presented as completed. To execute later require **deployment signing gate** first; only `run()` is deployment entry point, never `runLocalRehearsal()` on public chain. Script `startBroadcast` records simulation transactions, network write requires Forge CLI broadcast, absent in every preparation command. Postcheck failure **after a future broadcast does not undo a mined creation**; stop, preserve receipt, no automatic redeploy.

Explorer plan: submit matching compiler0.8.30/optimizer200/Prague sources + constructor ABI `cast abi-encode 'constructor(address)' "$REGISTRY_ADDRESS"` for K; child `cast abi-encode 'constructor(address,address)' "$FUNDING_TOKEN_ADDRESS" "$COORDINATOR"` for S; use Foundry `verify-contract` for each actual address (Etherscan or Sourcify), record provider/job/status. These are source publication, not execution transactions; not attempted now. No API key values reported. Verified artifact/source/creation inputs and runtime bindings are protocol gate; third-party explorer propagation pending recorded separately, not sole protocol failure. Source publication requires later workflow authorization if applicable.

## 10. Script readiness, build and dry run evidence

No Phase3 deploy script existed at baseline. Created [DeployPhase3.s.sol](../contracts/script/DeployPhase3.s.sol): deploys only Coordinator, checks supported chain11155111/31337, explicit expected signer, Registry/token code/binding, hardcoded accepted Sepolia anchors, post-deploy constants/policy/child. `runLocalRehearsal()` is separate guarded31337 offline fixture using public dummy key1, disposable token/Registry and actual escrow creation/enrollment20; no user keys or external RPC. Dummy addresses have **no Sepolia status**.

Created [read-only checker](../contracts/script/phase3-sepolia-readonly.py): Python3 + `cast` + `curl`, only chain/head/code/getters/balances/receipts methods, pinned B/hash recheck, exact artifact immutable/non-immutable comparison. Runs without PRIVATE_KEY; optional `SEPOLIA_RPC_URL`, `PHASE3_BASELINE_OUTPUT`. RPC URL never saved, provider secrets cannot enter JSON. Existing wallet publicly documented role candidates only; role control remains manual. Source diff vs deployment checkpoints checked separately, not assumed from getters.

Validation performed now (durable [validation JSON](./evidence/phase3-sepolia/preparation/validation.json), [build](./evidence/phase3-sepolia/preparation/build.txt), [sizes](./evidence/phase3-sepolia/preparation/sizes.txt), [dry run](./evidence/phase3-sepolia/preparation/dry-run.txt)):

```bash
# from contracts; offline, no RPC/broadcast
forge build
forge build --sizes --skip script --skip test
forge fmt --check script/DeployPhase3.s.sol
forge script script/DeployPhase3.s.sol:DeployPhase3 --sig 'runLocalRehearsal()' --chain-id 31337 -vvv
# from repository root; only public reads
python3 contracts/script/phase3-sepolia-readonly.py
```

Build/production sizes/script formatting/offline rehearsal/live baseline PASS. Default Solidity0.8.30, optimizer=true/runs200, evm_version=prague, no viaIR/config/source changes. Rehearsal checks constructors, all constant getters, independent policy hash, child wiring, real Registry new escrow binding and atomic enrollment20. Script aggregate gas10415559 includes **local token/Registry/project/faucet fixtures**, not Coordinator deployment gas/ETH quote. Prague target is consistent with accepted Sepolia Registry/token bytecode and existing live code; verify current RPC estimation again before execution. Runtime/initcode limits checked24,576/49,152 bytes; Coordinator initcode25,972 plus32 ABI bytes well below limit.

| Production contract | Runtime bytes | Initcode bytes (artifact, before constructor ABI) |
|---|---:|---:|
| ReviewCoordinator |17778|25972|
| ReviewerStaking |5941|6543|
| ProjectRegistry reused |13669|13889|
| MilestoneEscrow factory |8058|10225|
| MockUSDC reused |2050|2357|

Initial script compile hit stack-too-deep on one15-word `abi.encode`; changed **script only** to concatenated5-word groups matching code, then build/rehearsal PASS; no compiler option workaround. Initial all-contract `forge build --sizes` fails because Forge deployment script harness embeds creation bytecodes and exceeds runtime limit; production-only sizes command above PASS. Script harness is interpreted locally, never deployed as protocol contract. Optional signature-cache write warning outside workspace and trace-source parser warnings do not invalidate simulation. Initial network sandbox DNS failure resolved via approved read-only network access; Python urllib403 resolved using curl; final checker PASS. No automatic approval rejection remains. No new full contract/frontend test/CI counts claimed; baseline suites retained, changed tooling verified directly.

## 11. Evidence model và acceptance criteria

Directory `docs/evidence/phase3-sepolia/` contains **preparation/** only now. Future directories: `deployment/`, `tier-a/project-d/`, `tier-b/project-e/`, `withdrawal/`, `public-origin/`. Evidence manifest per tier records NOT RUN/PENDING/PASS/FAIL independently; never copy preparation/local PASS into S acceptance.

Future `deployment/addresses.json`: chain, source commit, compiler/settings, Registry/token reused, actual K/S, creation receipt/hash/block/hash/time, constructor args, bytecode comparisons/immutable words/policy, explorer status. Each `transactions/<sequence>-<action>.json`: gate ACTION/WALLET/CONTRACT/METHOD/VALUE/token raw, wallet/provider/chain, actual hash, outer+inner if delegated, receipt/status/gas/decoded args/events, canonical block/hash/time, before/after snapshots at pinned blocks and exact token deltas. No key/provider credential/seed/plaintext private session. `rpc/*.json`, saved metadata/evidence/rationale public bytes + hash manifest, browser screenshots and checkpoints (provider/browser version, viewport320/375/768/1280, origin/direct URL, snapshotB, no-wallet/connect/reconnect/network-switch state). Export known tx identity before reload; screenshots alone never prove receipt/collateral/accounting.

**TierA PASS only when:** verified deploy+child+exact existing anchors; correct frontend config and chain; actual D creation/metadata/new escrow; Funding-only full20 enrollment before activate; project funding1/activation/evidence; A stake100, named invitation+acceptance within admission, immutable100 lock/D; authoritative approve settlement/escrowApproved, collateral release100/reward credit10; separate claim token+10/credit0; finalizeCompleted/released goal1 and Creator withdraw1; close/refund unused10; direct HTTPS project/dashboard wallet-free canonical readback, explicit connect/reconnect/EIP-6963 provider chain correct, no automatic signatures; reload reproduces chain state and documented **hash memory loss**, no fake persistence. Known-hash receipt recovery must avoid resend; ambiguous pre-hash case remains separate accepted limitation, not PASS evidence.

**TierB PASS only when:** real chain>D1,D2 evidenced; permissionless timeout1/2; each fixed slash10 and release90/creditCreator, reward0; fresh evidence within genuine retry48h; named distinct B/new attempt2 ID100lock; stale A read/simulation rejected; attempt2 terminalFailed/Refundable/count2/no attempt3; global compensation claim delta20 (or full documented global amount), unused budget20 refund separate from contributor1 refund; all empty terminal pointers/buckets and canonical HTTPS reload. Mandatory withdrawal request/cancel/re-request + actual matured48h own90 token payout, no locked withdrawal; matrix SEP05 stays NOT RUN until that evidence.

TierA covers contract SEP01..04,09 and frontend SEP01..04 plus immediate components of SEP07/08. TierB covers contract SEP05..07 and frontend SEP05/06; public/provider/reload rows SEP07/08 checked at both stages. Matrices unchanged; partial mixed rows need actual remaining evidence before marked PASS. Full Phase3 remains IN PROGRESS until required SEP closure and accepted limitations explicitly assessed; no blank category PASS. Existing local evidence is not substitute for genuine Sepolia waiting.

## 12. Risks / findings / execution gates

| Severity | Finding | Disposition |
|---|---|---|
| BLOCKER |Circular deployment, faucet insufficiency, Registry incompatibility, missing supported frontend addresses, production size limit|**NONE** in current preparation; actual constructor/faucet/bytecode/rehearsal demonstrate valid path |
| HIGH |Activation before enrollment permanently prevents register|Execution guard: create→register verified→fund→activate; no fully-funded unregistered interval |
| MEDIUM |FR-04 hash/context only mounted memory|Copy/export immediately, check original receipt/state before any resend; reload persistence not claimed |
| MEDIUM |FR-05 pre-hash stalled/ambiguous wallet transport and late hash recovery unproved|Live-wallet execution checkpoint; ambiguous send means STOP dependent writes, inspect wallet activity/public nonce/receipt/history, never assume failed/resend. Do not claim frontend recovery PASS from post-hash tests |
| MEDIUM |FR-06 actual Sepolia warm/project/preflight multicall/p95 unproved|Measure on configured live project; record logical/HTTP/failover counts and critical-ready p95 before closure, preserve safety reads |
| MEDIUM |Multi-day timing/participant availability|Book real48h deadlines and retry window from receipts; B control/voluntary inactivity confirmed before E starts |
| LOW |FR-10 current-milestone history only; FR-11 density/full a11y gap|One-milestone fixtures avoid archive dependency; document limits, run viewport/keyboard checks; no full screen-reader claim |
| INFO |New accepted addresses/metadata pins/ETH estimates not yet available|Expected future execution inputs, verified before signing; no placeholder addresses/URI |
| INFO |Explorer verification credentials/propagation unknown|Record separately; exact source/runtime/constructor checks mandatory |

**Preparation blocker count0**. “HIGH” activation hazard is controlled sequencing, not a new unresolved readiness finding or defect requiring Phase2 mutation. User control/funding, accepted deployment addresses, public metadata, rollout authorization and fee quote are future signing gates; snapshot funding is not a guarantee. Mock stake/creator nomination do not prove real economic security/independence; no governance/rescue/migration claim.

## 13. Concise execution checklist — all future items NOT RUN

Every row has four unchecked fields. At execution check action/expected/evidence separately, then write actual PASS or FAIL with artifact link; blank checkbox is not PASS.

| Step | Action | Expected state | Evidence | PASS/FAIL |
|---|---|---|---|---|
|0|[ ] Recheck HEAD/source/tag + fresh baseline + role control/budget|[ ] Existing anchors unchanged, chain11155111, wallets sufficient|[ ] Pinned JSON + signer/provider/fees|[ ] NOT RUN |
|1|[ ] Deployment gate/sign Coordinator(existingRegistry)|[ ] K/S code/immutables/constants/policy exact|[ ] Receipt/creation/child/bytecode/getters|[ ] NOT RUN |
|2|[ ] Local Sepolia frontend config and binding/browser check|[ ] Actual addresses/block, no fake data/auto prompt|[ ] Build/runtime/browser config snapshots|[ ] NOT RUN |
|3|[ ] Finalize D metadata/deadlines/unused slug; createD gate|[ ] New ID/escrowFunding/Pending/48h|[ ] Public exact bytes + ProjectCreated/live immutable reads|[ ] NOT RUN |
|4|[ ] Budget approval gate then separate register gate|[ ] Enrolled full20 before any full funding|[ ]2 receipts if approval required, allowance/buckets/token deltas|[ ] NOT RUN |
|5|[ ] Funding approval/contribute then activation gates|[ ] Goal1 full/Active, enrolled preserved|[ ] Receipts/event/contribution/activation snapshots|[ ] NOT RUN |
|6|[ ] A faucet if needed; staking approval/stake gates|[ ] A principal100/available100|[ ] Separate receipts/allowance/6-decimal deltas|[ ] NOT RUN |
|7|[ ] Evidence/proposal/accept each gate|[ ] SnapshotD/namedA/Accepted/100lock/unchangedD|[ ] Bytes/hash/3receipts/proposal+review IDs/lock|[ ] NOT RUN |
|8|[ ] Approve/rationale then reward claim gates|[ ] DecidedApprove/Approved/released100/reward10→0|[ ] Rationale bytes/2receipts/events/token+10|[ ] NOT RUN |
|9|[ ] Finalize/Creator withdrawal/close/budgetclaim gates|[ ] Completed/escrowcredit0/closed/buckets0|[ ]4receipts/deltas1+10/terminal snapshots|[ ] NOT RUN |
|10|[ ] Authorized HTTPS rollout/public readback/reconnect/reload|[ ] TierA states reproduced; hash limitation explicit|[ ] Origin/directURL/provider/chain/viewport/performance|[ ] NOT RUN |
|11|[ ] Agree E participants; create/enroll/fund/activate/evidence1/propose/accept1 gates|[ ] Separate fixture100lock/realD1|[ ] Each receipt/before-after/real schedule|[ ] NOT RUN |
|12|[ ] Wait chain>D1 then timeout1 gate|[ ] Slash10/A90/no reward/Rejected/retryDeadline|[ ] Timestamp/canonical receipt/lock/buckets/creatorcredit|[ ] NOT RUN |
|13|[ ] Retry evidence before retryDeadline/Bstake/propose/accept2 gates|[ ] New attempt2/distinctB/100lock/D2|[ ] Each receipt/staleA read-only rejection|[ ] NOT RUN |
|14|[ ] A request/cancel/re-request withdrawal gates|[ ] Q90/new48hreadyAt/locks untouched|[ ]3receipts/schedule/T-L-Q snapshots|[ ] NOT RUN |
|15|[ ] Wait chain>D2 then timeout2 gate|[ ] Failed/Refundable/no3rd/reward0/compensation20|[ ] Receipt/timestamps/both review/lock histories|[ ] NOT RUN |
|16|[ ] Compensation/close/budgetrefund/contributorrefund gates|[ ] Separate20/20/1 deltas, terminal liabilities cleared|[ ]4receipts/events/protocol+token snapshots|[ ] NOT RUN |
|17|[ ] Wait chain>=withdrawalReadyAt then withdraw gate|[ ] Own90 transferred/T0/Q0|[ ] Real maturity/block/receipt/token delta|[ ] NOT RUN |
|18|[ ] Public terminal readback + matrix evidence audit|[ ] All required SEP evidence real; A/B/C preserved|[ ] HTTPS reload/discovery/provider + source/address/tag comparison|[ ] NOT RUN |

## 14. Phase2 protection / git / stop

Phase2 tag `phase2-complete-2026-10-05` dereferences `bbecdf2819d6aec0b6c4b5ee9311a34e0b08ee40`; unchanged. No production Solidity (`contracts/src`), existing deploy records/manifests, A/B/C accepted evidence, frontend source/config/env, acceptance matrices or deployment changed. New script files only under `contracts/script`, no commit/staging/push.

Created: this report; `contracts/script/DeployPhase3.s.sol`; `contracts/script/phase3-sepolia-readonly.py`; preparation baseline/validation/build/sizes/format/dry-run, fixtures manifest/canonical D/E metadata and git evidence under `docs/evidence/phase3-sepolia/preparation/`. Modified pre-existing files: **NONE**. New-file formatter edits are confined to new script. Git final snapshot in [git-status.txt](./evidence/phase3-sepolia/preparation/git-status.txt). Excluded pre-existing untracked `frontend/poc/`, `frontend/public/assets/trustlaunch-brand-source.png.png`, `docs/PHASE3_FRONTEND_DESIGN.vi.md` remain untouched.

**STOP: preparation complete. No public writes or frontend publication.**

**PHASE 3 SEPOLIA ACCEPTANCE PREPARATION = PASS**

**READY FOR CONTROLLED SEPOLIA EXECUTION**

**PHASE 3 SEPOLIA ACCEPTANCE = NOT STARTED**

**PHASE 3 = IN PROGRESS**
