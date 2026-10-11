# PHASE 3 — D2-M TIMEOUT/SLASH PREPARATION — 2026-10-09

## 1. Executive summary

**Overall: READY for read-only acceptance preparation. Live D2-M execution: NOT STARTED.** The failure semantics, actors, minimum fixture, real waiting, token accounting, transaction dependencies, UI entry points and evidence plan are concrete. There is no current policy, identity, backing or runtime blocker. This is not ready-for-signing approval: the new fixture is not created, and its local metadata/evidence candidates are not published.

Each **accepted** timeout immediately slashes **10 mUSDC** and credits the immutable project Creator, while releasing the remaining **90 mUSDC** from that bond. Timeout1 opens one retry; timeout2 makes the project Refundable. There is **no success reward on timeout**. Review/retry periods are fixed to48h for enrollment. Two accepted timeouts require at least two48h review windows, approximately four real days plus transaction latency. The current reviewer requires a10 mUSDC top-up between them.

The minimum scoped plan is **18 future transactions**:15 economic/lifecycle calls plus3 approvals at the observed allowances. This proves compensation payout and unused-budget recoverability. **TX19 budget refund and TX20 contributor refund are optional cleanup**, making20 for complete payout of all fixture claims. Nothing is signed/submitted here; neither optional exit is required to repeat an already accepted D2-L pull-claim test.

Fresh read-only evidence: **2026-10-08T21:33:39.242Z / 2026-10-09 04:33:24 UTC+7** (the latter is the pinned block time), Sepolia chain11155111, block **11872881**, hash `0xeb33aabbe39160f65a72ab76b166240f7618f5d15ff499c679229087239a35c6`. [All readiness checks PASS](evidence/phase3-d2m-preparation-2026-10-09/preflight.json); [simulation/runtime summary](evidence/phase3-d2m-preparation-2026-10-09/preflight-run.txt). All five runtimes match compiled local source outside compiler-listed immutable references, and live Coordinator/Staking/Registry/token bindings match.

The active Registry contains exactly **one** project: completed D2. No suitable active/expired fixture exists in this deployed namespace. Older-generation projects are outside this Coordinator/Registry domain and are not repurposed. **NEW REQUIRED.** D2 remains Completed/Released, credit0, budgetclosed/0/0/0; no call is submitted to it. Phase1/2 remain PASS, D2-L PASS WITH LIMITATIONS, D3 local/unpublished and Phase3 near complete. No deployment, production change, implementation-source change or timeout/slash action occurred.

## 2. Implemented failure state machine

Source of truth: [ReviewCoordinator.sol](../contracts/src/ReviewCoordinator.sol), [ReviewerStaking.sol](../contracts/src/ReviewerStaking.sol), [MilestoneEscrow.sol](../contracts/src/MilestoneEscrow.sol), [ProjectRegistry.sol](../contracts/src/ProjectRegistry.sol); function line map in [source map](evidence/phase3-d2m-preparation-2026-10-09/source-map.json). Existing Foundry tests clarify atomicity/boundaries.

```mermaid
flowchart TD
    A[Active / evidence Submitted, attempt1] --> B[Creator proposes; reward10 reserved]
    B --> C[Named reviewer accepts; bond100 locked]
    C --> D[After deadline: Coordinator settleTimeout]
    D --> E[TimedOut1; slash10; credit10; release90; Rejected1]
    E --> F[Reviewer top-up10; Creator submits attempt2 and proposes]
    F --> G[Reviewer accepts new reviewId; bond100 locked]
    G --> H[After second deadline: settleTimeout]
    H --> I[TimedOut2; slash10; credit20; release90; Failed / Refundable]
    I --> J[Creator claims compensation20; budget closes refundable20]
```

Precise answers to the15 state-machine questions:

1. Creator first submits evidence to the escrow. `proposeReview(projectId,0,R)` creates an invitation and reserves10 budget. Assignment is permanently accepted only by the named reviewer through `acceptReview(proposalId)`.
2. Stake is locked **at successful acceptance**, via Coordinator→Staking `lock(reviewId,R,C)`, not at proposal. Consent/state/fresh stake/capacity checks and lock are atomic.
3. Deadline is `submission inclusion block.timestamp + reviewPeriod`, from `EvidenceSubmitted`; acceptance does not reset it.
4. **Any caller** may trigger an accepted timeout after its deadline. Creator is the chosen keeper; timeout is not an unauthorized action.
5. Use **Coordinator `settleTimeout(reviewId)`**, which forwards escrow timeout when necessary and atomically settles reservations, collateral, credit and active count.
6. Timeout1 immediately slashes10, credits Creator10, releases90, returns reserved reward10 to available and clears active pointers. Escrow becomes Rejected/count1 and opens a48h resubmission window. Reassignment is manual after new submission; no automatic invitation or token compensation transfer occurs.
7. **One retry, two total attempts** per milestone. IDs include attempt1/2. Two distinct accepted attempts are required to exercise the full failed retry branch.
8. There is no slash deferred exclusively to a final failure. Each accepted inactivity timeout slashes immediately, including the first. Timeout2 applies another10 and makes the milestone Failed/project Refundable.
9. Fixed `INACTIVITY_SLASH=10000000` (10 mUSDC), from a100000000 bond, per accepted review.
10. At settlement tokens remain in Staking. Principal liability drops10 and Creator slashCredit liability rises10. Token transfer occurs only on Creator's later pull claim.
11. Lock beneficiary is the authenticated project's immutable Creator. `claimSlashCredit()` pulls all that wallet's existing credit; no amount or recipient parameter.
12. Timeout credits **0 success reward** and returns the reserved10 to the project budget. A timely approve **or reject** earns10; an explicit rejection is not an inactivity slash.
13. `activeReviewCount` increments once at acceptance and decrements once at settlement. It is0 after each timeout.
14. Locked100 is removed at timeout settlement; the unslashed90 becomes immediately available principal, with no48h withdrawal delay merely to become available. Actual wallet stake withdrawal is a separate delayed flow, outside D2-M.
15. Budget reservation10 returns to available at each timeout. After both: available20/reserved0/refundable0 until explicit close; close moves20 to refundable; optional refund claim pays20 and clears it.

## 3. Timeout/retry semantics

`settleTimeout()` requires ReviewState.Accepted and **block.timestamp > captured deadline**. At equality timeout reverts `DeadlineNotReached`; timely `recordDecision()` remains permitted at equality. After timeout, a decision reverts `AlreadySettled`; after the deadline but before keeper settlement it reverts `ReviewExpired`.

First escrow rejection increments rejectionCount0→1, leaves Active/Rejected and sets `retryDeadline = timeout inclusion timestamp +172800`. Creator can resubmit at or before that deadline. Retry submission sets a new48h reviewDeadline, resets retryDeadline0 and uses attempt2. New proposal/acceptance/lock and a distinct domain-derived reviewId are required. The same reviewer is allowed if economically eligible.

If Creator misses the retry window, permissionless escrow `processMilestoneTimeout(0)` after retryDeadline instead makes the project Refundable. **There is no second reviewer slash without a second accepted review.** This shorter branch demonstrates missed Creator retry, not accepted reviewer failure on retry; it is not the selected complete retry acceptance.

If nobody accepts an invitation, expiry/cancellation/stale cleanup returns reservation and applies **no slash**. This is not the chosen inactivity branch. Existing tests cover it; no unnecessary expiry/cancellation transaction is included.

Direct escrow `processMilestoneTimeout(0)` can update milestone state while an accepted Coordinator review remains unsettled. It alone does not settle collateral/reward reservation/active count; `settleTimeout(oldReviewId)` is still required. The selected plan uses the Coordinator button atomically to avoid that extra transaction. Direct-timeout reconciliation is already covered locally, including resubmission before old-review reconciliation.

## 4. Slash semantics

Staking `settleLock(reviewId,true)` is **Coordinator-only**. It changes the permanent lock Locked→Settled, marks timedOuttrue, removes locked100 and decrements active count. Principal and totalPrincipal decrease10; Creator credit and totalSlashCredit increase10. It emits `StakeSlashed10` then `StakeReleased90`; Coordinator additionally emits `ReviewSettled(TimedOut, reward0, slash10, bondReleased90)`.

The same review cannot settle twice: Coordinator returns `AlreadySettled`, and Staking guards settled lock IDs. Creator cannot choose a slash amount, destination or arbitrary review to slash. Domain ID is `keccak256(abi.encode(chainId,Coordinator,Registry,projectId,escrow,milestoneId,attempt))`.

Current principal100 becomes90 after timeout1, which is below MINIMUM_STAKE/BOND100. The reviewer cannot accept attempt2 then. Existing wallet10 can fund the **minimum10 top-up** after a separate approval, restoring principal100. Timeout2 leaves principal/available90, locked0 and active0. Reusing the two known actors avoids introducing an unverified extra reviewer/funder.

## 5. Compensation semantics

Creator compensation starts at0. Timeout1 creates10 credit, timeout2 increases it to20. One later `claimSlashCredit()` pays **20000000 raw**, clears own credit/totalSlashCredit and moves Staking token balance110→90. Fresh readback must confirm the credit is entirely from this fixture before using that amount, because the claim is wallet-global.

`SlashCreditClaimed(beneficiary,amount)` has no project/reviewId. Prior `StakeSlashed` events prove the two review-specific origins through accepted-review joins; the eventual claim is retained as a wallet-wide payout. Do not fabricate a per-review claim event or count both slash credit and its payment as separate income.

Supported-token balance deltas and nonReentrant/zero-first credit deletion protect payout. Failed transfer rolls back credit. Another wallet has no access to Creator's credit, and a repeat zero-credit claim reverts `NothingToClaim`.

## 6. Minimum live fixture

**Dedicated new one-milestone fixture. Do not reuse D2.**

| Requirement | Exact plan / reason |
|---|---|
| C: Creator + contributor + keeper | `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce`; Creator may contribute by contract; existing advanced UI supports it |
| R: assigned reviewer | `0x87Dd4D01056B295dEAe4396d8A7603175361A270`; known D2-L actor, independently verified current stake/balance |
| Registry / Coordinator / Staking | `0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547` / `0x7526bDd1F33f98fb30FA60eaeA404A2023713555` / `0xC13eE7952FcbBFf56B2538FF51e3c2fF2Df5B318` |
| Token | `0xB6e887c91aEE5bF543545ccdF2Df717844ECd609`, six decimals |
| Slug / deterministic P | `phase3-d2m-timeout-20261009` / `0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840`; currently unused, distinct from D2 |
| Number of milestones | **1**, minimum nonempty list |
| Goal and sole allocation | **1 raw =0.000001 mUSDC**, actual minimum positive constructor/frontend integer; creation simulation PASS |
| Reviewer budget | **20000000 raw =20 mUSDC**, exact `2×milestoneCount×REWARD_PER_REVIEW`; cannot reduce it to10 |
| Reviewer principal | Current100000000, locked/pending0, active0; bond100000000; top-up10000000 after timeout1 |
| Review / retry periods | **172800 /172800 seconds**, exact Coordinator enrollment policy |
| Funding deadline draft | `1791581604` = 2026-10-10 04:33:24 UTC+7, pinned timestamp+86400; an operational setup buffer, not a contract minimum |
| First submission deadline draft | `1791668004` = 2026-10-11 04:33:24 UTC+7, fundingDeadline+86400; must be strictly later than fundingDeadline |
| Escrow `reviewer` constructor field | **Coordinator**, not R's EOA. R is proposed only after evidence submission |
| Enrollment | Creator registerProject while Funding/Pending, count0; pulls full20. Activation checks actual enrollment acknowledgment |
| Evidence | Two distinct original local acceptance-document byte files, hashes/URI candidates below; nonzero hash and URI length≤256 |
| No extra actor / faucet / stake deposit100 | Creator self-funds the micro-contribution; reviewer already has100 stake and10 wallet; no new role or unnecessary principal deposit |

Current assets: Creator **1890000000 =1890 mUSDC**, Reviewer wallet **10000000 =10**, Staking custody/principal **100000000 =100**, Coordinator custody/liabilities0. Creator native balance `2149895876925334068` wei; Reviewer `1059902466245044943` wei. Both roles are recently user-attested working wallets from D2-L; no wallet connection/control request was made now. Future selected account/network/control and fees require fresh preflight.

Creator→Coordinator, Reviewer→Staking and Creator→prospective new escrow allowances are all **0** at the pinned block. Hence the three exact approvals in the plan are currently required. No allowance was changed by simulation.

[Exact fixture input/candidate identities](evidence/phase3-d2m-preparation-2026-10-09/fixture-plan.json) and [Canonical local metadata bytes](evidence/phase3-d2m-preparation-2026-10-09/fixture-metadata.json) define the current form fields. Metadata hash `0xfdf15277e366fc7ba5ee1f14f102876fdff94bead862dc465080da65f4a823cd`; raw-CID candidate URI `ipfs://bafkreifee53w2moatevyx5bdvlv2e2giicukxetkonrvkbruqkmm4uxima`. **Not uploaded and not public-readback verified.** Use actual published URI/hash after independent byte verification; a publisher may use a different CID codec, requiring unsigned input/calldata regeneration. No CID availability is inferred from its content address or contract simulation.

Attempt1: [original evidence1](evidence/phase3-d2m-preparation-2026-10-09/fixture-evidence-attempt1.md), H1=`0x13c7525506a5d16023f2ac345ea13d913aaeb054ebdba836c0c12cb1c3b0ee84`, URI1=`ipfs://bafkreigvgljeyqhy6exxzugt3j6b6akdxl2zwwvhsbj6zbk5nhy6zdlw7i`. Attempt2: [original evidence2](evidence/phase3-d2m-preparation-2026-10-09/fixture-evidence-attempt2.md), H2=`0x9a5e3bf15b32d3208cc34b3a6b738457eb033d289c3041af9c6150519c4e9d97`, URI2=`ipfs://bafkreihqggq6mwxmbyquoxct4i2rvogkveaq5zrf6ujz3wtsbd6da66ijy`. Both are explicit mock-token acceptance documents, not claimed research delivery; neither is published.

Creation `eth_call` currently returns prospective escrow `0xebc61474A89301946C830dC016c228a406515bD9`. It was created **only inside the ephemeral simulation**, with no deployed/persistent fixture. The Registry factory will create the new escrow only during a future authorized createProject transaction; no protocol-stack redeployment/modification is required. Registry creation order can change the address, so bind the actual escrow from ProjectCreated + Registry readback before any later approval/call. Conditional review/proposal IDs and every calldata are retained in [unsigned future plan](evidence/phase3-d2m-preparation-2026-10-09/transaction-plan.json); none is execution authority.

## 7. Time/wait requirements

The generic escrow constructor accepts positive periods as short as1 second. That does **not** make a1-second Phase3 test valid: the deployed Coordinator rejects enrollment unless **both periods equal172800 seconds**, and the Phase3 production create flow also fixes them to48h. No enrollment-capable short-duration setting or live test-time bypass exists.

Block.timestamp is authoritative; browser wall time is only an estimate. Foundry `vm.warp` is an offline test mechanism, not available on Sepolia. Do not manipulate public time, redeploy modified contracts or bypass guards.

For each attempt: submit at S, deadline D=S+172800, and settle at actual included Q **>D**. Earliest admissible second is **S+172801**, with actual block inclusion later. Proposal requires at least86400 seconds remaining. `acceptBy=min(proposalTime+86400,D−86400)`; acceptance must satisfy timestamp≤acceptBy and still have at least24h remaining. Equality with the acceptance boundary is permitted. Prompt submission→proposal→acceptance leaves approximately48h waiting; delaying acceptance does not move D.

After timeout1 at Q1, resubmit S2 **≤Q1+172800**. This retryPeriod is a48h **window**, not another mandatory wait. Top-up, submission, proposal and acceptance can proceed promptly; second timeout then requires Q2>S2+172800.

Minimum combined protocol time from S1 with immediate retry is **345602 seconds =96h+2s**, before transaction/operator/block latency. Each submission requires a48h+strict-boundary wait; this does not include an extra48h retry idle period or the unrelated stake withdrawal delay. Earliest expression: Q1≥S1+172801, S2≥Q1, Q2≥S2+172801.

**Illustration only**, if S1 were pinned block timestamp `1791495204` (2026-10-09 04:33:24 UTC+7): D1=1791668004 (2026-10-11 04:33:24 UTC+7), earliest admissible first-timeout second 2026-10-11 04:33:25 UTC+7; theoretical second-timeout lower bound 2026-10-13 04:33:26 UTC+7. No submission actually happened at that anchor. Exact actionable dates must come from future EvidenceSubmitted/retry getters/receipt timestamps, not this illustration. Real waiting is required and no valid expired current fixture exists.

## 8. Exact transaction plan

All native values are0. C/R are the actors in section6; P is the new deterministic projectId. Actual escrow, proposal/review IDs and dates must be verified from each preceding receipt. Project-independent protocol/token addresses are fixed above. Each row also requires fresh selected-wallet/chain/identity/backing checks and an unmodified-current-state simulation before future signing. Subsequent calls cannot currently simulate successfully as this fixture does not exist.

| Future TX | Actor | Contract | Exact function / input reference | Expected relevant events | Expected state transition | Dependency |
|---|---|---|---|---|---|---|
| TX1 | C | registry | `createProject(input in fixture-plan.json)` | ProjectCreated(projectId,creator,newEscrow,slugHash,metadataHash,metadataURI) | New Funding/Pending escrow; enrollment false; no token movement | Creation prerequisites |
| TX2 | C | token | `approve(0x7526bDd1F33f98fb30FA60eaeA404A2023713555, 20000000)` | Approval(Creator,Coordinator,20000000) | Allowance20000000; no enrollment or token movement | TX1 |
| TX3 | C | coordinator | `registerProject(P)` | RewardFunded20000000 + ProjectRegistered20000000 + Transfer(Creator,Coordinator,20000000) | Enrollment true; available20000000/reserved0; Coordinator custody20000000 | TX2 |
| TX4 | C | token | `approve(0xebc61474A89301946C830dC016c228a406515bD9, 1)` | Approval(Creator,newEscrow,1) | Contribution allowance1; token balances unchanged | TX3 |
| TX5 | C | escrow | `contribute(1)` | Transfer(Creator,newEscrow,1) + ContributionReceived(creator,1,1) | totalContributed1/goal1; escrow balance1; still Funding | TX4 |
| TX6 | C | escrow | `activateProject()` | ProjectActivated(1,timestamp) | Active / InProgress | TX5 |
| TX7 | C | escrow | `submitEvidence(0, H1, URI1)` | EvidenceSubmitted(milestone0,attempt1,hash,URI,D1) | Submitted, rejectionCount0, D1=S1+172800; no stake lock | TX6 |
| TX8 | C | coordinator | `proposeReview(P, 0, R)` | ReviewProposed(proposal1,review1,Reviewer,D2M,0,1,nonce1,acceptBy,D1,...) | Available10/reserved10; open proposal; stake remains unlocked | TX7 |
| TX9 | R | coordinator | `acceptReview(proposalId1)` | StakeLocked(review1,Reviewer,Creator,100000000) + ReviewAccepted | Accepted1; principal100/locked100/available0; active1; budget10/10 | TX8 |
| TX10 | C | coordinator | `settleTimeout(reviewId1)` | MilestoneDecisionRecorded(false,1) + StakeSlashed10 + StakeReleased90 + ReviewSettled(TimedOut,0,10,90) | Review1 TimedOut; Rejected1/Active; retryDeadline=Q1+172800; principal90/locked0/available90; active0; credit10; budget20/0 | TX9; chain timestamp > deadline |
| TX11 | R | token | `approve(0xC13eE7952FcbBFf56B2538FF51e3c2fF2Df5B318, 10000000)` | Approval(Reviewer,Staking,10000000) | Allowance10; principal90 unchanged | TX10 |
| TX12 | R | staking | `stake(10000000)` | Transfer(Reviewer,Staking,10000000) + ReviewerStaked(Reviewer,10000000) | Principal/available100; wallet0; Staking110=principal100+compensation10 | TX11 |
| TX13 | C | escrow | `submitEvidence(0, H2, URI2)` | EvidenceSubmitted(milestone0,attempt2,hash2,URI2,D2) | Submitted/count1; D2=S2+172800; retryDeadline0 | TX12 |
| TX14 | C | coordinator | `proposeReview(P, 0, R)` | ReviewProposed(proposal2,review2,...attempt2,nonce1,...) | Available10/reserved10; new proposal / distinct review2 | TX13 |
| TX15 | R | coordinator | `acceptReview(proposalId2)` | StakeLocked(review2,Reviewer,Creator,100000000) + ReviewAccepted | Accepted2; principal100/locked100/available0; active1 | TX14 |
| TX16 | C | coordinator | `settleTimeout(reviewId2)` | MilestoneDecisionRecorded(false,2) + ProjectMadeRefundable(ReviewerTimedOutTwice,1) + StakeSlashed10 + StakeReleased90 + ReviewSettled(TimedOut,0,10,90) | Failed/count2, Refundable; principal90/locked0/available90; active0; Creator credit20; budget20/0; escrow refund pool1 | TX15; chain timestamp > deadline |
| TX17 | C | staking | `claimSlashCredit()` | Transfer(Staking,Creator,20000000) + SlashCreditClaimed(Creator,20000000) | Credit0; Staking90 backs principal90; Creator wallet+20 | TX16 |
| TX18 | C | coordinator | `closeProjectBudget(P)` | ProjectBudgetClosed(projectId,Creator,20000000); no Transfer | closedtrue; available0/reserved0/refundable20; Coordinator token20 | TX17 |
| TX19 (optional) | C | coordinator | `claimProjectRefund(P)` | Transfer(Coordinator,Creator,20000000) + RewardRefunded(projectId,Creator,20000000) | available0/reserved0/refundable0; Coordinator custody0; Creator wallet+20 | TX18 |
| TX20 (optional) | C | escrow | `claimRefund()` | Transfer(escrow,Creator,1) + RefundClaimed(Creator,1,1) | pool0; totalRefunded1; Creator recovers0.000001 mUSDC; escrow custody0 | TX19 |

**WAIT between TX9→TX10 and TX15→TX16.** No reviewer decision is sent. After each timeout use successful receipt + same-block financial readback before resubmitting/accepting. Proposal IDs come from ReviewProposed/getProposal, not a blindly reused conditional nonce. No third attempt exists.

Count: **18 core =15 non-approval calls +3 exact conditional approvals** under currently zero allowances. Core ends with compensation paid and budget **available0/reserved0/refundable20**, recoverable by Creator. Optional TX19 pays that20; optional TX20 returns the1-raw contributor deposit. Complete cleanup is **20 calls =17 non-approval calls +3 approvals**. If a fresh allowance is already sufficient, skip only that approval and reduce the count; otherwise stop/replan any extra cleanup or changed state. Off-chain publication has no blockchain transaction count.

Current permissible simulations at pinned block (no state override/time manipulation):

| Simulation | Result | Gas estimate, direct call |
|---|---|---:|
| createProject / Future createProject; metadata publication is NOT tested by contract | PASS | 14806061 |
| approve / Budget approval, only if fresh allowance insufficient | PASS | 129168 |
| approve / Reviewer top-up approval, only if fresh allowance insufficient | PASS | 129168 |
| approve / Future escrow contribution approval; prospective address not yet deployed | PASS | 129144 |

Creation simulation checks constructor/factory input, not public metadata availability. Approvals check current call admissibility, not future downstream transfer authorization. No accepted-review timeout, future registration, acceptance, slash or compensation claim is falsely reported as currently executable. Future gas/fees, including MetaMask wrapper overhead, must be estimated again for the actual state.

## 9. Financial model

[Exact BigInt raw accounting](evidence/phase3-d2m-preparation-2026-10-09/financial-model.json) independently checks every planned stage for custody backing, nonnegative ledger values and token conservation. The following display is mUSDC; raw counterparts are included immediately below and in the artifact.

| Stage | R principal / locked / available | Active | C compensation credit | Staking token | Budget available / reserved / refundable | Coordinator token | C wallet | R wallet | Escrow token |
|---|---|---|---|---|---|---|---|---|---|
| Live baseline | 100 / 0 / 100 | 0 | 0 | 100 | 0 / 0 / 0 | 0 | 1890 | 10 | 0 |
| Enrolled / funded new escrow | 100 / 0 / 100 | 0 | 0 | 100 | 20 / 0 / 0 | 20 | 1869.999999 | 10 | 0.000001 |
| Accepted attempt1 | 100 / 100 / 0 | 1 | 0 | 100 | 10 / 10 / 0 | 20 | 1869.999999 | 10 | 0.000001 |
| Timeout1 | 90 / 0 / 90 | 0 | 10 | 100 | 20 / 0 / 0 | 20 | 1869.999999 | 10 | 0.000001 |
| Top-up10 | 100 / 0 / 100 | 0 | 10 | 110 | 20 / 0 / 0 | 20 | 1869.999999 | 0 | 0.000001 |
| Accepted attempt2 | 100 / 100 / 0 | 1 | 10 | 110 | 10 / 10 / 0 | 20 | 1869.999999 | 0 | 0.000001 |
| Timeout2 | 90 / 0 / 90 | 0 | 20 | 110 | 20 / 0 / 0 | 20 | 1869.999999 | 0 | 0.000001 |
| Compensation claimed | 90 / 0 / 90 | 0 | 0 | 90 | 20 / 0 / 0 | 20 | 1889.999999 | 0 | 0.000001 |
| Budget closed | 90 / 0 / 90 | 0 | 0 | 90 | 0 / 0 / 20 | 20 | 1889.999999 | 0 | 0.000001 |
| Budget refunded (optional cleanup) | 90 / 0 / 90 | 0 | 0 | 90 | 0 / 0 / 0 | 0 | 1909.999999 | 0 | 0.000001 |
| Contributor refund / final (optional cleanup) | 90 / 0 / 90 | 0 | 0 | 90 | 0 / 0 / 0 | 0 | 1910 | 0 | 0 |

Exact raw amounts: principal/bond100=`100000000`; slash/credit10=`10000000`; release/remaining90=`90000000`; top-up10=`10000000`; compensation20/budget20=`20000000`; post-top-up Staking110=`110000000`; escrow contribution/refund=`1` (0.000001). Reward earned/claimed from both timeouts=`0`.

Creator wallet baseline=`1890000000`; after budget funding and contribution=`1869999999`; after compensation=`1889999999`; after optional budget refund=`1909999999`; after optional contributor refund=`1910000000`. Reviewer wallet=`10000000`→`0` on top-up; no success reward is received. These are **expected future deltas from the pinned state**, not observations of execution.

Before each accepted timeout, locked=`100000000`, active1. Timeout1 principal100000000→90000000, locked100000000→0, slashCredit0→10000000. Top-up brings principal to100000000 and token custody110000000. Timeout2 principal100000000→90000000, locked100000000→0, credit10000000→20000000. Creator claim credit20000000→0 and Staking token110000000→90000000. The released90 does not leave Staking.

Separate buckets, with no double counting:

- **Reviewer budget20:** initially available20; each proposal reserves10 and each timeout returns10; reward spend0. Core close yields refundable20; optional claim returns the original20 to Creator. It never funds compensation.
- **Reviewer principal:** original100 + top-up10 =110; two slash debits total20 leave90. That20 becomes Creator compensation liability, then payout20 from Staking; slash and compensation are the same economic transfer across ledger stages, not40.
- **Contributor escrow:** separate1-raw deposit, no creator release credit and no success payout; terminal refund pool1. Optional contributor claim returns that same1 raw, excluded from budget/slash totals.
- **D2-L historical reward:** R's current10 wallet can fund the future top-up. D2's settled review/escrow/budget stays unchanged; future wallet/principal changes are attributed to the new fixture, not a retroactive D2 mutation.

Core endpoint backing: Staking90 backs principal90+credit0; Coordinator20 backs refundable20; escrow1 raw backs contributor refund pool1 raw. Complete cleanup: Staking90, Coordinator0, escrow0. Initially tracked token total=`2000000000` (2000 mUSDC) and every intermediate/final sum is exactly the same. Complete cleanup leaves Creator1910 + Reviewer wallet0 + Staking90 =2000. Creator net wealth gain20 is the reviewer's loss20; returned budget/contribution are round trips, not additional earnings.

## 10. Security invariants

| Required property | Preparation proof / future evidence |
|---|---|
| No early timeout | Strict timestamp>deadline; local boundary test; future eth_call at/before D must fail, never broadcast a negative test |
| Unauthorized mutation rejected | Only C proposes/submits; only named R accepts/decides; only Coordinator locks/settles; a permissionless valid timeout is authorized by design |
| No duplicate timeout/slash | Review terminal guard + lock terminal guard; simulate replay of review1 before/after retry and review2 after settlement; confirm no second ledger change |
| No double compensation claim | Credit cleared before exact-transfer payout; fresh repeat eth_call returns NothingToClaim |
| No reward after timeout | ReviewTimedOut terminal; claimable reward0; late decision/repeat reward claim fail; timeout ReviewSettled rewardCredited0 |
| Collateral has a release path | Permissionless settlement releases unslashed90 at each deadline; no automatic background execution or passive guarantee—someone must submit a valid keeper call later |
| Principal/active count cannot underflow | Accepted bond backed100; one unique settlement removes100 locked, slash10 and active1→0; BigInt model/Foundry checks |
| Reservation not stranded | Atomic timeout restores10 and clears pointers; after timeout2 available20/reserved0; close refundable20; no accepted/open proposal remains |
| Retry bounded and snapshot fresh | Attempt1/2 distinct domain IDs; new evidence/proposal needed; count2 ends Failed/Refundable; no third current-active submission permitted |
| Old assignment cannot corrupt new attempt | Old proposal closed/index cleared; terminal review1 retained; replay cannot alter review2/evidence/deadline/lock |
| Project/milestone valid | First Active/Rejected1; retry Active/Submitted1; second Refundable/Failed2; creator release/withdraw credit0 |
| Custody remains backed | Staking≥totalPrincipal+totalSlashCredit; Coordinator≥all budget+reward buckets; escrow≥remaining refund pool; no duplicated Transfer interpretation |
| Isolation | New project/escrow IDs, Registry namespace and attempt IDs; do not target completed D2 or its old terminal review |

D3 future normalization may record REVIEW_TIMED_OUT (reward0 / reservation returned10), SLASHED10, STAKE_RELEASED90, COMPENSATION_CLAIMED20 wallet-wide, and project budget close/refund. ReviewSettled's slash/release summary duplicates the same Staking economic outcome; aggregate finance counts Staking events once, not both summaries. Existing application snapshot remains unchanged; no production D3 history acceptance is claimed.

## 11. Existing test coverage

**Current focused run:30 PASS /0 fail/0 skip in six suites**, with512 fuzz cases per selected fuzz test; [Foundry log](evidence/phase3-d2m-preparation-2026-10-09/failure-path-foundry.txt) and [exact30 test names/command](evidence/phase3-d2m-preparation-2026-10-09/test-coverage.json). No test/source edits. The preceding D2-L task's full130 Foundry,634 frontend,25 indexer, TypeScript/lint/build checks remain prior evidence; they were not redundantly rerun here.

| Property | Existing exact test names (contract tests) |
|---|---|
| Accepted timeout once / exact slash / reward exclusion | ReviewCoordinator.testTimeoutGatewayFirstExactlyOnce |
| Equality/early boundary | ReviewCoordinator.testDecisionAtDeadlineTimeoutAfterDeadline; testLateDecisionBeforeKeeperFails (prior full regression) |
| Two timeouts, retry, contributor refund, separate compensation/budget | ReviewCoordinator.testTwoTimeoutsContributorRefundAndSeparateSlashClaim |
| Same evidence, different attempt IDs / bounded terminal retry | ReviewCoordinator.testRejectRetrySameEvidenceDistinctIdAndSecondReject; MilestoneEscrow.testReviewerSilenceAllowsOneRetryThenRefunds |
| Missed Creator retry | MilestoneEscrow.testCreatorMissesRetryDeadlineCreatesRefundExit; ReviewCoordinator.testDirectTimeoutThenMissedRetryReconcilesTerminal |
| Direct timeout reconciliation / second attempt | ReviewCoordinator.testDirectTimeoutThenRetryDoesNotMutateNewSubmission; testSecondAttemptDirectTimeout |
| Old timeout/decision replay cannot affect retry | ReviewCoordinator.testOldTimeoutReplayCannotMutateAcceptedRetry |
| Fixed slash, release, duplicate settlement | ReviewerStaking.testFixedPartialSlashAndRelease; testFuzzLockReleaseAndSlash |
| Below-threshold stake and required top-up | ReviewerStaking.testEligibilityAfterSlash; testStakeExactAndTopUp |
| Compensation auth, pull, double-claim | ReviewerStaking.testSlashCreditPull; security.testPayoutFailureRollback |
| Access / stale proposal / unaccepted IDs | ReviewCoordinator.testWrongReviewerAndEmptyRationaleFail; testCancelReproposeStaleNonceAndWrongCaller; testInvalidIndexAndUnacceptedAttemptIdsCannotMutateLedgers; ReviewerStaking.testStakingAuthorityAndUniqueLock (prior full regression) |
| No slash before acceptance / expired invitation cleanup | ReviewCoordinator.testExpiryReturnsReservationWithoutSlash; testStaleProposalExpiresAfterDirectTimeout |
| Fixed live periods / deployment binding | ReviewCoordinator.testUnsupportedPeriodsCannotEnroll; testPolicyHashAndChildBinding |
| Snapshot/atomic forwarding rollback | reachability.testChangedDeadlineRejectsDecisionAndTimeout; testFuzzUnreachableTimeoutState; testTimeoutForwardRevertRollsBackAllLedgers |
| Multi-project capacity / pending funds / domain separation | ReviewCoordinator.testCrossProjectSlashPendingWithdrawalAndCapacityReuse; ReviewerStaking.testFuzzCanonicalAttemptIdentity |
| Aggregate conservation over randomized actions | Existing `invariantRewardConservationConsentAndLocks` / `invariantStakeConservation` suites in prior full130 regression |

Units/fuzz/invariants prove code behavior under simulated time and actors. **Live Sepolia acceptance still needs** new fixture creation/funding/enrollment, real two deadline waits, actual MetaMask acceptance/timeout/top-up/compensation receipts, chain readbacks and UI hard reloads. Preparation simulations are not proof of those future executions.

## 12. UI entry points

Production base **https://trustlaunch.pages.dev**; local candidate uses the same relative routes. UI labels come from the actual current creation/escrow/enrollment/review/staking/financial cards. This task performed no browser wallet action and did not publish D3.

Creation form: select Phase3; use one milestone, goal/allocation`0.000001`, exact prepared title/description/criteria, refreshed deadlines and actual publicly verified URI. For Creator self-contribution choose **Nâng cao**, which exposes funding controls for the Creator; guided Creator view does not offer the contributor shortcut. Original evidence files must be loaded so their hash is computed from bytes. Creator must open **Thao tác quá hạn** and use the Coordinator timeout control rather than the generic escrow-only Process timeout button.

| TX | Actor | Route | Exact button / interaction | State required before it is usable |
|---|---|---|---|---|
| TX1 | C | `/sepolia/create` | Kiểm tra và tạo dự án | Published metadata bytes verified; unused slug; future funding/submission deadlines; Sepolia Creator |
| TX2 | C | `/sepolia/projects/0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840` | 1. Approve ngân sách reviewer | Funding/Pending; allowance<20000000; Creator wallet sufficient |
| TX3 | C | `/sepolia/projects/0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840` | 2. Đăng ký hệ thống reviewer | New project unenrolled Funding/Pending; exact48h terms; allowance>=20000000 |
| TX4 | C | `/sepolia/projects/0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840` | 1. Approve | Nâng cao mode for Creator contribution; live actual new escrow validated; allowance<1 |
| TX5 | C | `/sepolia/projects/0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840` | 2. Contribute | Funding before fundingDeadline; allowance>=1; totalContributed0 |
| TX6 | C | `/sepolia/projects/0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840` | Activate / Bắt đầu dự án | Funded goal1 and verified enrollment true |
| TX7 | C | `/sepolia/projects/0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840` | Nộp bằng chứng → Submit evidence | Active/InProgress; published original evidence bytes; timestamp<=submissionDeadline |
| TX8 | C | `/sepolia/projects/0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840#review` | Mời reviewer → Gửi lời mời review | Active/Submitted; current snapshot; no open pointer; available20; >=24h review time |
| TX9 | R | `/sepolia/projects/0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840#review` | Nhận đánh giá → Nhận đánh giá và khóa bảo đảm | Named open proposal; timestamp<=acceptBy; >=24h remains; principal/available100; no pending withdrawal |
| TX10 | C | `/sepolia/projects/0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840#review` | Thao tác quá hạn → Xử lý review quá hạn → Xác nhận xử lý timeout | WAIT: latest chain timestamp>D1; review1 Accepted; one lock; no reviewer decision |
| TX11 | R | `/sepolia/reviewer` | 1. Approve mUSDC | Reviewer wallet10; staking allowance<10; enter top-up10 |
| TX12 | R | `/sepolia/reviewer` | 2. Stake mUSDC | Allowance>=10; wallet10; first timeout settled; no locked/pending stake |
| TX13 | C | `/sepolia/projects/0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840` | Nộp bằng chứng → Submit evidence | Rejected/count1; timestamp<=retryDeadline; published attempt2 bytes |
| TX14 | C | `/sepolia/projects/0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840#review` | Mời reviewer → Gửi lời mời review | New submitted attempt2; current hash/deadline; no open pointers; >=24h remains |
| TX15 | R | `/sepolia/projects/0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840#review` | Nhận đánh giá → Nhận đánh giá và khóa bảo đảm | Named fresh proposal2; >=24h remains; principal/available100 after top-up |
| TX16 | C | `/sepolia/projects/0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840#review` | Thao tác quá hạn → Xử lý review quá hạn → Xác nhận xử lý timeout | WAIT: chain timestamp>D2; Accepted2; no decision; old review1 remains terminal |
| TX17 | C | `/sepolia/projects/0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840#review` | Ngân sách reviewer… → Claim inactivity compensation → Xác nhận Claim inactivity compensation | Own aggregate compensation20; no unrelated credit; Staking custody110 backs principal90+credit20 |
| TX18 | C | `/sepolia/projects/0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840#review` | Chốt ngân sách reviewer | Refundable; not closed; open proposal/review0; reserved0; available20 |
| TX19 optional | C | `/sepolia/projects/0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840#review` | Claim unused reviewer budget → Xác nhận Claim unused reviewer budget | Creator; closedtrue; refundable20 |
| TX20 optional | C | `/sepolia/projects/0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840` | Nhận hoàn tiền / Claim refund | Refundable; own contribution1; not claimed; pool1; no release credit |

Contract/function/raw inputs for every row are in section8 and the unsigned transaction artifact. Creator compensation also appears under the project budget disclosure or on `/sepolia/reviewer` when C is selected; it remains a Staking claim. Early/unauthorized/duplicate negative cases use read-only simulation and disabled-state screenshots, not additional transactions. A later UI discrepancy is a stop condition, not permission to edit source.

## 13. User evidence checklist

**Plan only: no screenshots, connection, signature or transaction requested now.** For every later executed row, capture all five evidence types below. Full C/R identities and protocol target addresses are section6; abbreviated role names in screenshots/notes must be reconciled to those addresses. Optional rows are captured only if separately included in future execution.

| TX | PRE-STATE SCREENSHOT | METAMASK CONFIRMATION SCREENSHOT | TX HASH | POST-STATE SCREENSHOT | POST-RELOAD SCREENSHOT |
|---|---|---|---|---|---|
| TX1 | Published metadata bytes verified; unused slug; future funding/submission deadlines; Sepolia Creator | C → registry; `createProject(input in fixture-plan.json)`; value0; raw inputs from plan | Actual future TX1 hash + canonical receipt | New Funding/Pending escrow; enrollment false; no token movement | Fresh same values and actor/network after hard reload |
| TX2 | Funding/Pending; allowance<20000000; Creator wallet sufficient | C → token; `approve(0x7526bDd1F33f98fb30FA60eaeA404A2023713555, 20000000)`; value0; raw inputs from plan | Actual future TX2 hash + canonical receipt | Allowance20000000; no enrollment or token movement | Fresh same values and actor/network after hard reload |
| TX3 | New project unenrolled Funding/Pending; exact48h terms; allowance>=20000000 | C → coordinator; `registerProject(P)`; value0; raw inputs from plan | Actual future TX3 hash + canonical receipt | Enrollment true; available20000000/reserved0; Coordinator custody20000000 | Fresh same values and actor/network after hard reload |
| TX4 | Nâng cao mode for Creator contribution; live actual new escrow validated; allowance<1 | C → token; `approve(0xebc61474A89301946C830dC016c228a406515bD9, 1)`; value0; raw inputs from plan | Actual future TX4 hash + canonical receipt | Contribution allowance1; token balances unchanged | Fresh same values and actor/network after hard reload |
| TX5 | Funding before fundingDeadline; allowance>=1; totalContributed0 | C → escrow; `contribute(1)`; value0; raw inputs from plan | Actual future TX5 hash + canonical receipt | totalContributed1/goal1; escrow balance1; still Funding | Fresh same values and actor/network after hard reload |
| TX6 | Funded goal1 and verified enrollment true | C → escrow; `activateProject()`; value0; raw inputs from plan | Actual future TX6 hash + canonical receipt | Active / InProgress | Fresh same values and actor/network after hard reload |
| TX7 | Active/InProgress; published original evidence bytes; timestamp<=submissionDeadline | C → escrow; `submitEvidence(0, H1, URI1)`; value0; raw inputs from plan | Actual future TX7 hash + canonical receipt | Submitted, rejectionCount0, D1=S1+172800; no stake lock | Fresh same values and actor/network after hard reload |
| TX8 | Active/Submitted; current snapshot; no open pointer; available20; >=24h review time | C → coordinator; `proposeReview(P, 0, R)`; value0; raw inputs from plan | Actual future TX8 hash + canonical receipt | Available10/reserved10; open proposal; stake remains unlocked | Fresh same values and actor/network after hard reload |
| TX9 | Named open proposal; timestamp<=acceptBy; >=24h remains; principal/available100; no pending withdrawal | R → coordinator; `acceptReview(proposalId1)`; value0; raw inputs from plan | Actual future TX9 hash + canonical receipt | Accepted1; principal100/locked100/available0; active1; budget10/10 | Fresh same values and actor/network after hard reload |
| TX10 | WAIT: latest chain timestamp>D1; review1 Accepted; one lock; no reviewer decision | C → coordinator; `settleTimeout(reviewId1)`; value0; raw inputs from plan | Actual future TX10 hash + canonical receipt | Review1 TimedOut; Rejected1/Active; retryDeadline=Q1+172800; principal90/locked0/available90; active0; credit10; budget20/0 | Fresh same values and actor/network after hard reload |
| TX11 | Reviewer wallet10; staking allowance<10; enter top-up10 | R → token; `approve(0xC13eE7952FcbBFf56B2538FF51e3c2fF2Df5B318, 10000000)`; value0; raw inputs from plan | Actual future TX11 hash + canonical receipt | Allowance10; principal90 unchanged | Fresh same values and actor/network after hard reload |
| TX12 | Allowance>=10; wallet10; first timeout settled; no locked/pending stake | R → staking; `stake(10000000)`; value0; raw inputs from plan | Actual future TX12 hash + canonical receipt | Principal/available100; wallet0; Staking110=principal100+compensation10 | Fresh same values and actor/network after hard reload |
| TX13 | Rejected/count1; timestamp<=retryDeadline; published attempt2 bytes | C → escrow; `submitEvidence(0, H2, URI2)`; value0; raw inputs from plan | Actual future TX13 hash + canonical receipt | Submitted/count1; D2=S2+172800; retryDeadline0 | Fresh same values and actor/network after hard reload |
| TX14 | New submitted attempt2; current hash/deadline; no open pointers; >=24h remains | C → coordinator; `proposeReview(P, 0, R)`; value0; raw inputs from plan | Actual future TX14 hash + canonical receipt | Available10/reserved10; new proposal / distinct review2 | Fresh same values and actor/network after hard reload |
| TX15 | Named fresh proposal2; >=24h remains; principal/available100 after top-up | R → coordinator; `acceptReview(proposalId2)`; value0; raw inputs from plan | Actual future TX15 hash + canonical receipt | Accepted2; principal100/locked100/available0; active1 | Fresh same values and actor/network after hard reload |
| TX16 | WAIT: chain timestamp>D2; Accepted2; no decision; old review1 remains terminal | C → coordinator; `settleTimeout(reviewId2)`; value0; raw inputs from plan | Actual future TX16 hash + canonical receipt | Failed/count2, Refundable; principal90/locked0/available90; active0; Creator credit20; budget20/0; escrow refund pool1 | Fresh same values and actor/network after hard reload |
| TX17 | Own aggregate compensation20; no unrelated credit; Staking custody110 backs principal90+credit20 | C → staking; `claimSlashCredit()`; value0; raw inputs from plan | Actual future TX17 hash + canonical receipt | Credit0; Staking90 backs principal90; Creator wallet+20 | Fresh same values and actor/network after hard reload |
| TX18 | Refundable; not closed; open proposal/review0; reserved0; available20 | C → coordinator; `closeProjectBudget(P)`; value0; raw inputs from plan | Actual future TX18 hash + canonical receipt | closedtrue; available0/reserved0/refundable20; Coordinator token20 | Fresh same values and actor/network after hard reload |
| TX19 | Creator; closedtrue; refundable20 | C → coordinator; `claimProjectRefund(P)`; value0; raw inputs from plan | Actual future TX19 hash + canonical receipt | available0/reserved0/refundable0; Coordinator custody0; Creator wallet+20 | Fresh same values and actor/network after hard reload |
| TX20 | Refundable; own contribution1; not claimed; pool1; no release credit | C → escrow; `claimRefund()`; value0; raw inputs from plan | Actual future TX20 hash + canonical receipt | pool0; totalRefunded1; Creator recovers0.000001 mUSDC; escrow custody0 | Fresh same values and actor/network after hard reload |

Common exact checks for each row: selected actual actor and Sepolia11155111; new P/actual escrow; token address and six decimals; intended **inner** target/function/raw args; zero native value; gas information. MetaMask may use the already accepted delegation wrapper as outer target—record both outer target and decoded inner execution rather than falsely demanding outer tx.to equal protocol target. Never capture secrets/unlock/password screens.

For each actual hash independently fetch successful canonical receipt and relevant decoded logs with emitter, topic, raw amount, project/review joins, block/hash/timestamp and logIndex. Take same-block before/after live ledger/token reads and block-hash rechecks; receipts supersede screenshot text. Failure/unknown/pending means stop and reconcile that hash, not blindly resubmit. Future finalized history requires a fresh independent replay; no current static snapshot can prove future events.

Wait evidence must show D1/D2, current chain timestamp and current Accepted review/locked100; at/before deadline the Coordinator button is unusable and eth_call fails. After each timeout show TimedOut, slash10, release90, principal90, locked0, active0, reward0 and reservation restoration. Before retry accept show top-up restored100 and new attempt/review/proposal ID. After core compensation claim show credit0 and actual Creator+20/Staking−20 token transfers; after close show refundable20 and no Transfer. Optional claims then show actual +20 budget or +1-raw contributor transfers and corresponding zeroed claims after reload.

## 14. Risks/blockers

**No current protocol/runtime/backing/identity blocker found; preparation READY.** The four-day real-time schedule is the implemented learning policy, and the user has set no incompatible completion deadline. It is not bypassed or treated as an immediate signing gate.

Stop/mark preparation or its later refreshed action BLOCKED if semantics no longer match deployed interfaces; runtime/binding/policy changes; available actors/control/funds are unavailable; any custody cannot back liabilities; isolation would require touching D2; a replacement stack is needed; slash/beneficiary cannot be predicted; or real waiting cannot be accommodated. No valid expired fixture currently provides a shortcut.

Execution prerequisites remain unfulfilled by design: local metadata/evidence need separately authorized off-chain publication and byte readback; creation deadlines must still be future; conditional addresses/IDs must be replaced/verified from actual receipts; every dependent transaction needs its actual future state and fresh simulation. Contract creation simulation cannot satisfy production metadata fetching. These are normal preparation dependencies, not claims that content has been published or wallets approved now.

Stop/replan if unrelated reviews/withdrawals alter R's available principal/capacity, wallet10 is spent, Creator slashCredit/reviewer reward becomes nonzero from other fixtures, or proposal acceptance window/retry submission window is missed. Actual wallet fees may vary; current native balances and estimates do not guarantee future fee conditions. Never sign an early timeout, bypass100 minimum, invent a third retry, or slash an unaccepted invite.

Reusing known actors intentionally changes their future global wallet/principal ledgers under the new fixture; it does not mutate D2's settled escrow/review/budget. If participant-level separation rather than project-level separation is later required, choose another explicitly controlled funded reviewer and replan; no such extra role was assumed here.

## 15. Recommended FIRST action

**First future action: publish and independently byte-verify the dedicated D2-M metadata/evidence candidates off-chain, then refresh creation terms and unsigned preflight.** Publication is not performed/authorized by this preparation.

**First future blockchain transaction, after later explicit authorization: C calls the existing Registry `createProject(input)` for slug `phase3-d2m-timeout-20261009`, one milestone, goal/allocation1 raw, Coordinator reviewer, fixed172800/172800 periods and verified metadata.** Future Funding and first submission deadlines must be refreshed as needed. Match P/actual new escrow from ProjectCreated and Registry readback before progressing. Do not create, register, fund, accept or timeout anything now.

**USER ACTION REQUIRED NOW: NONE.** Transactions0; signatures0; deployments0; production modifications0; implementation-source changes0; commits/pushes0. Documentation/evidence files, including local unpublished candidates and unsigned planning calldata, are reported separately in the terminal summary.
