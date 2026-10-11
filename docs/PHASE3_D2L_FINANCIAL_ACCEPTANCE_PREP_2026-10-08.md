# PHASE 3 — D2-L FINANCIAL PAYOUT ACCEPTANCE PREPARATION

## 1. Executive summary

**Overall: READY for the staged acceptance plan at the observed checkpoint. USER ACTION REQUIRED NOW: NONE.** No transaction, wallet signature, deployment, production modification or source change. This report prepares three flows comprising **four** future transactions. Readiness is not permission to execute.

Fresh pinned Sepolia preflight: **chain11155111**, **block11868820**, hash `0xf0e7c99d98dd0017f3dbe0097b2d205f049a46330c8adca97afbf7b8fffcc543`, observed **2026-10-08T07:59:38.205Z**; canonical hash recheck PASS. [Machine-readable preflight](evidence/phase3-d2l-preparation-2026-10-08/preflight.json), [RPC transcript](evidence/phase3-d2l-preparation-2026-10-08/rpc-transcript.json).

All role/binding/state/backing checks PASS. Five deployed runtimes match compiled artifacts after masking compiler-listed immutable references; exact live hashes and references are archived. Function eth_call simulations and gas estimates PASS. Refund simulation is explicitly conditional on a successful close; **refund is not currently executable**, since current refundable is0.

Phase1/2 remain PASS. D3 remains PASS locally, not deployed, with finalized history cutoff11868544. Production is unchanged. Existing UI source was inspected; no new actual-wallet/public-origin signing acceptance was performed.

| Identifier | Canonical value |
|---|---|
| Creator / budget owner/funder | `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce` |
| Assigned reviewer / reward owner | `0x87Dd4D01056B295dEAe4396d8A7603175361A270` |
| D2 projectId | `0x5f738245f07113f5646582c9f56386390176bb6a7512b70395c5e0a05810be38` |
| D2 MilestoneEscrow | `0xbAbc80760486Bd170580Cedb21E36883d338ee43` |
| ReviewCoordinator | `0x7526bDd1F33f98fb30FA60eaeA404A2023713555` |
| ReviewerStaking | `0xC13eE7952FcbBFf56B2538FF51e3c2fF2Df5B318` |
| ProjectRegistry | `0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547` |
| MockUSDC / decimals | `0xB6e887c91aEE5bF543545ccdF2Df717844ECd609` /6 |
| ReviewId / milestone / attempt | `0xb39cadeebf51ec4b823f60b4896bd83410956db994405c4eaa3aca9811496088` /0 /1 |

The legacy reviewer is not the payout actor. Creator identity matches Registry, escrow and Coordinator; reviewer identity matches accepted on-chain review. These establish protocol identity/authorization, not possession of the user's wallets. Actual selected account/network must be confirmed at a later separately authorized execution step.

## 2. Flow dependency/order

Preferred order is valid:

1. Creator `MilestoneEscrow.withdrawReleasedFunds()` —1 mUSDC.
2. Reviewer `ReviewCoordinator.claimRewards()` —10 mUSDC global own reward credit.
3. Creator initiates `ReviewCoordinator.closeProjectBudget(projectId)` —moves unused10 from available to refundable, **no token transfer**.
4. After canonical close receipt and fresh readback, Creator `ReviewCoordinator.claimProjectRefund(projectId)` —10 mUSDC.

Flows1 and2 are independent; clean-terminal budget close/refund may also precede the reviewer claim without clawing back its reward. **Only close → refund is mandatory.** Choose Creator for close to match the existing UI; on-chain close itself is permissionless. Three flows do not mean three signatures: the normal sequential plan requires four individual contract calls. No approve, faucet, stake withdrawal, contributor refund or compensation claim belongs in this plan.

The before/after tables assume no unrelated token transfer, new reward credit or other concurrent financial action. Fresh authoritative preflight is required before each later signing step; changed amounts require revised acceptance expectations rather than blind submission.

## 3. Creator withdrawal plan

**FLOW1: READY.** Actor Creator above; contract D2 MilestoneEscrow. Exact function **`withdrawReleasedFunds()`**, no arguments, no project/review/milestone argument, native value**0 wei**. It withdraws the whole existing creator credit rather than an input amount.

Unsigned calldata: **`0x90e48a62`**. Source: `contracts/src/MilestoneEscrow.sol:348`; gateway action kind `withdraw` selects that function.

| Field | BEFORE raw (mUSDC) → DELTA → AFTER raw (mUSDC) |
|---|---|
| Creator credit | 1,000,000 (1) →−1,000,000 →0 (0) |
| Creator token balance | 1,879,000,000 (1879) →+1,000,000 →1,880,000,000 (1880) |
| Escrow token balance | 1,000,000 (1) →−1,000,000 →0 (0) |
| totalCreatorWithdrawn | 0 (0) →+1,000,000 →1,000,000 (1) |
| totalReleaseCredited | 1,000,000 (1) →0 →1,000,000 (1) |

Unchanged: totalContributed1,000,000; totalRefunded/remainingRefundPool0; reviewer wallet0; rewardCredit10,000,000; budget available10,000,000/reserved0/refundable0/closedfalse; stake principal/available100,000,000, locked/pending0, active0; Completed/Released and DecidedApprove.

Expected protocol event: **`CreatorWithdrawal(creator, 1000000)`**, emitted by D2 escrow. Expected ERC20 event: **`Transfer(escrow, creator, 1000000)`**, emitted by MockUSDC. Wallet execution wrappers may emit additional events; they do not replace protocol/Transfer evidence.

Invariants: only Creator receives/executes; full credit cleared before transfer, withdrawal guarded; no double withdrawal of this allocation (`NothingToWithdraw` after success); totalWithdrawn≤totalReleaseCredited; other ledgers untouched; terminal state does not regress.

Simulation PASS at B; estimated gas**185235 units**, observed estimate rather than fixed gas limit/fee.

UI: `https://trustlaunch.pages.dev/sepolia/projects/0x5f738245f07113f5646582c9f56386390176bb6a7512b70395c5e0a05810be38`, Creator/Sepolia connected. Guided action **“Rút 1 mUSDC”**, preview **“Rút khoản giải ngân”**; advanced control **“Creator withdraw (1 mUSDC)”**. Pre-action credit1 and Completed/Released must be verified, not inferred from demo UI or history. Post-confirmed readback credit0 and creator wallet1880; reload must reconstruct those from chain.

## 4. Reviewer reward claim plan

**FLOW2: READY.** Actor actual assigned reviewer above; ReviewCoordinator. Exact function **`claimRewards()`**, no arguments, native value**0 wei**. It claims all current own global credit; no input amount/reviewId/projectId is supported.

Unsigned calldata: **`0x372500ab`**. Source: `contracts/src/ReviewCoordinator.sol:395` and frontend `financialClaims.ts`.

| Field | BEFORE raw (mUSDC) → DELTA → AFTER raw (mUSDC) |
|---|---|
| Reviewer rewardCredit | 10,000,000 (10) →−10,000,000 →0 (0) |
| totalRewardCredit | 10,000,000 (10) →−10,000,000 →0 (0) |
| Reviewer token balance | **0 (0)** →+10,000,000 →10,000,000 (10) |
| Coordinator token balance | 20,000,000 (20) →−10,000,000 →10,000,000 (10) |

Reviewer wallet currently has0 mUSDC, not900 or100: its principal100 is in Staking. After preferred Flow1, Creator remains1,880,000,000 (1880), escrow remains0, creator credit remains0. Budget available10,000,000/reserved0/refundable0/closedfalse remains. Reviewer principal/available100,000,000, locked/pending0, active0 and terminal project/milestone remain.

Expected protocol event: **`RewardPaid(assignedReviewer, 10000000)`**, Coordinator. ERC20 **`Transfer(coordinator, reviewer, 10000000)`**.

Invariants: own caller receives whole own credit; zero-first credit and nonReentrant payout, exact custody/recipient deltas; no double claim of these credits (`NothingToClaim` after success); principal/budget separate; new legitimately earned credits in the future may be claimed later. Contract-global credit must be reread before signing, since another project could credit this wallet meanwhile.

Simulation PASS; estimated gas**191133 units**. UI: `/sepolia/reviewer`, assigned reviewer/Sepolia, **“Phần thưởng reviewer có thể nhận”** card showing10 and wallet token balance0; button **“Claim reviewer reward”**, explicit confirmation **“Xác nhận Claim reviewer reward”**. No ERC20 approval required. After receipt/readback reward0 and wallet10; deposit100/locked0/active0 unchanged. Real extension acceptance remains a later user step.

## 5. Unused-budget refund plan

**FLOW3: READY as a two-step sequence.** Budget owner/funder is Creator: enrollment pulls budget from that same creator; historical D3 RewardFunded identifies Creator/project. No contributor or reviewer can receive this refund.

### 3A — Close

Chosen actor Creator; actual authority permissionless. ReviewCoordinator **`closeProjectBudget(bytes32 id)`**, argument canonical D2 projectId above, native value0.

Calldata: `0x5766109a5f738245f07113f5646582c9f56386390176bb6a7512b70395c5e0a05810be38`.

Preconditions currently pass: registered, notclosed, Completed/Released, openProposal/openReview zero, reserved0. Current available10 and refundable0.

| Field | BEFORE → DELTA → AFTER |
|---|---|
| Project available | 10,000,000 (10) →−10,000,000 →0 |
| Project refundable | 0 →+10,000,000 →10,000,000 (10) |
| Project reserved | 0 →0 →0 |
| Project closed | false →true |
| totalAvailable | 10,000,000 (10) →−10,000,000 →0 |
| totalRefundable | 0 →+10,000,000 →10,000,000 (10) |

**No token balance changes.** In preferred order Coordinator holds10,000,000; Creator1880mUSDC, reviewer10mUSDC, escrow0, Staking100mUSDC. These remain at close.

Expected event: **`ProjectBudgetClosed(projectId, creator, 10000000)`**. No ERC20 Transfer from this call. Repeat close fails `AlreadyClosed`; no pending accepted review/reservation can be closed; terminal state and earned reviewer credit are not revoked.

Simulation PASS; gas estimate**333006 units**. UI at D2 project route, Creator/Sepolia: expand **“Ngân sách reviewer · tách biệt với giải ngân Creator”**, inspect “Chưa dùng, còn dành cho review / retry”10, reserved0, refundable0; button **“Chốt ngân sách reviewer”**. After close/readback available0/refundable10/closedtrue and the separate refund control appears.

### 3B — Refund after close

Actor Creator only; ReviewCoordinator **`claimProjectRefund(bytes32 id)`**, same projectId, native value0.

Calldata: `0x6c1307285f738245f07113f5646582c9f56386390176bb6a7512b70395c5e0a05810be38`.

| Field | BEFORE after preferred preceding steps → DELTA → AFTER |
|---|---|
| Project refundable | 10,000,000 (10) →−10,000,000 →0 |
| totalRefundable | 10,000,000 (10) →−10,000,000 →0 |
| Creator token balance | 1,880,000,000 (1880) →+10,000,000 →1,890,000,000 (1890) |
| Coordinator token balance | 10,000,000 (10) →−10,000,000 →0 |

Available/reserved0, closedtrue remains; rewardCredit0/reviewer wallet10, stake100/0, active0, creator credit0, escrow0, Completed/Released remain.

Expected event: **`RewardRefunded(projectId, creator, 10000000)`**, Coordinator, plus MockUSDC **`Transfer(coordinator, creator, 10000000)`**. Refund is budget return, not reviewer earnings, creator escrow allocation or contributor refund.

Simulation **conditional PASS**, estimated gas**95983 units**, as described in section8. Current refundable0 means no live refund can be submitted yet. After successful close, fresh readback and a new **unmodified-current-state** refund simulation are mandatory. Repeat refund of this credit fails `NothingToClaim`; no destination or amount parameter can redirect it.

UI same Creator/project budget card, after closedtrue/refundable10: **“Claim unused reviewer budget”**, confirmation **“Xác nhận Claim unused reviewer budget”**. After canonical refund receipt/readback refundable0 and creator wallet1890; reload keeps closedtrue/allbudgetbuckets0. No new approval.

## 6. Accounting reconciliation

**PASS — three distinct claims, no double counting.**

Original funded reviewer budget20 was split at settlement into **10 claimable reviewer reward** and **10 still-unused project available budget**. Reserved0 means no outstanding commitment. These two buckets are disjoint liabilities inside the same Coordinator; they are not two labels for the same10.

Creator escrow allocation1 is a separate liability backed by a separate escrow custody1. Principal100 is separately backed by Staking100 and is not touched by these payouts.

Coordinator liability equation at B: available10 + reserved0 + refundable0 + globalRewardCredit10 =**20 mUSDC**. Reward claim moves10 custody to reviewer and clears its liability. Close reclassifies the other10 from available to refundable without paying anything. Refund pays that10 and clears its liability. Total external token payouts across the three flows: Creator11 + Reviewer10 =**21 mUSDC**, from escrow1 + Coordinator20. No stake payout.

| Preferred checkpoint | Creator wallet | Reviewer wallet | Escrow custody | Coordinator custody | Credit / reward / available / refundable |
|---|---:|---:|---:|---:|---|
| Before | 1879 | 0 | 1 | 20 | 1 /10 /10 /0 |
| After withdrawal | 1880 | 0 | 0 | 20 | 0 /10 /10 /0 |
| After reward claim | 1880 | 10 | 0 | 10 | 0 /0 /10 /0 |
| After close | 1880 | 10 | 0 | 10 | 0 /0 /0 /10 |
| After refund | 1890 | 10 | 0 | 0 | 0 /0 /0 /0 |

Table amounts are mUSDC; multiply by1,000,000 for exact base units. Reserved remains0. Staking custody/principal/available100, locked/pending0, active0 at every checkpoint. Global coordinator aggregate available/reward/refundable buckets match this one current enrolled project's liabilities at B.

## 7. ERC20 balance reconciliation

**PASS.** Exact six-decimal token balances and supported-token code were read at the same pinned block:

| Account/contract | Raw mUSDC base units | Human mUSDC | Backing / meaning |
|---|---:|---:|---|
| Creator | 1,879,000,000 | 1879 | Spendable wallet tokens |
| Reviewer | 0 | 0 | Reward not yet paid; principal elsewhere |
| D2 escrow | 1,000,000 | 1 | creatorWithdrawable1,000,000; remainingRefundPool0 |
| Coordinator | 20,000,000 | 20 | totalAvailable10,000,000 + totalRewardCredit10,000,000; reserved/refundable0 |
| Staking | 100,000,000 | 100 | totalPrincipal100,000,000; totalSlashCredit0 |

All three custody inequalities are equalities; no missing backing or surplus assumption. Escrow totalContributed=totalReleaseCredited=1,000,000, totalCreatorWithdrawn=totalRefunded=remainingRefundPool0. Reviewer stake principal=available100,000,000, locked=pending=readyAt=active0; Creator slashCredit0.

Native gas balances: Creator**2,151,870,937,442,451,259 wei (2.151870937442451259 Sepolia ETH)**; reviewer**1,060,454,664,249,830,659 wei (1.060454664249830659 Sepolia ETH)**. Actual future gas fees/limits are wallet/network-time values; mUSDC deltas above exclude gas and unrelated activity. No gas top-up/faucet operation was performed or authorized.

## 8. Simulation/preflight results

| Call | Actor | eth_call | Estimated gas units | Condition |
|---|---|---|---:|---|
| withdrawReleasedFunds() | Creator | PASS | 185235 | actual B state |
| claimRewards() | Reviewer | PASS | 191133 | actual B state |
| closeProjectBudget(D2) | Creator | PASS | 333006 | actual B state |
| claimProjectRefund(D2) | Creator | PASS conditional | 95983 | exact modeled post-close state |

No wallet client/signing/transaction-send method is used. The evidence script enforces an RPC read/simulation/estimate allowlist. All unsigned transaction calldata, actors, values and gas responses are in `preflight.json`.

Refund depends on a close not yet executed. Its read-only state override changes **only** the Coordinator's close effects: project.closed true (preserving packed creator/exists bytes), available0, refundable10, aggregate totalAvailable−10 and totalRefundable+10. Slots/offsets come from compiler storage layout; archived overrides are auditable. No caller, ownership, token balance, reward credit, access control or bytecode override. The actual close simulation already passes without overrides.

This tests refund mechanics against precisely the reachable close state; it is **not a receipt**, not evidence that close happened, not permission to bypass it and not an executable signed-transaction state override. It models close on the current state with reward still unclaimed; since reward claim is independent, preferred-order post-state is calculated separately in sections4–6. Future refund preflight must use actual post-close state without overrides. Estimates are observations, not guaranteed final execution gas.

Fresh runtime checks: escrow, Registry, Coordinator, Staking and MockUSDC MATCH outside immutable references; binding getters additionally prove actual addresses/token/roles. Compiler artifacts/storage layout were generated offline because the existing artifact lacked layout and the single-contract inspect initially omitted MockUSDC; no code was edited, dependency installed or contract deployed. Initial artifact-missing log retained. All source/package/lockfile hashes are preserved.

## 9. D3 history expectations

Future inclusion hashes, block/hash/logIndex are **unknown until the user actually executes**. Do not invent them. Later acceptance should obtain each canonical receipt, replay the event through the correct indexer namespace, and compare current getter/token deltas.

| Future call | Expected history | Attribution / resulting state evidence |
|---|---|---|
| Creator withdrawal | Existing escrow activity **CreatorWithdrawal**; no invented reviewer-history category | Registry joins escrow→D2 project, actor Creator, amount1, tx/block/log. Event has no milestone/reviewId; D2 sole released milestone0 supports contextual association, not an ABI field. Credit0 and totalWithdrawn1 must be read from contract. D3 reviewer table remains unchanged. |
| Reviewer claim | D3 **REWARD_CLAIMED** from RewardPaid | reviewer87Dd…A270, amount10, wallet scope, Coordinator emitter and canonical provenance. No projectId/reviewId/milestone allocation exists in this event; do not falsely label it a per-review payout even though currently one D2 credit10 is observed. Live rewardCredit0 is separate evidence. Earned D2 credit10 history remains unchanged. |
| Budget close | D3 **BUDGET_CLOSED** from ProjectBudgetClosed | D2 project, creator/owner, amount10, Coordinator/provenance; no reviewId/milestone because budget is project-wide. Current closedtrue/available0/refundable10 readback verifies reclassification. |
| Budget refund | D3 **BUDGET_REFUNDED** from RewardRefunded | D2 project, Creator, amount10, Coordinator/provenance; project scope, no invented review allocation. Current refundable0 and actual ERC20 delta verify payout. |

The **existing combined indexer** can safely represent all results: CreatorWithdrawal belongs to existing escrow project activity; the other three calls belong to D3 normalized history. The reviewer-only D3 snapshot/exporter does not ingest creator escrow withdrawals, and the reviewer-only panel should not show them as reviewer rewards. This is an intentional separation, not missing financial attribution. The existing escrow live recent-events reader also decodes CreatorWithdrawal.

Current D3 cutoff11868544 cannot contain any future payouts. D3 is not deployed. Later evidence must reindex/export/independently verify updated local history or use the scoped local API/escrow activity; a production history screenshot cannot be claimed until a separately authorized future publishing step. Existing production financial UI/readback can still support the later payout acceptance. No history or production update was made in this preparation.

## 10. User screenshot/evidence checklist

**Planning only. Do not capture or sign anything now.** Signing screenshots later should show account, Sepolia, verified inner target/function, zero native value, intended token effect and gas information. Never expose seed/private key, secrets or unlock/password screens. No screenshot replaces canonical receipts/getters.

| Future step | PRE-TX | SIGNING (later, required for actual-wallet acceptance) | POST-TX | RELOAD |
|---|---|---|---|---|
| Withdrawal | D2 detail, Creator account/Sepolia, Completed/Released, credit1, wallet1879, withdraw1 button | Creator; verified inner escrow/withdrawReleasedFunds(), value0; preview transfers1 mUSDC | success hash, credit0, wallet1880, unchanged terminal state; indexed/live escrow event if available | same credit0/wallet1880/Completed/Released from fresh chain reads |
| Reward claim | reviewer route, reviewer87Dd…A270/Sepolia, reward10, wallet0, principal/available100, locked0, active0 | reviewer; inner Coordinator/claimRewards(), value0; global own credit10, no token approval | success hash, reward0, wallet10, stake100/locked0/active0 | same reward0/wallet10/stake100/0 and current account after refresh |
| Budget close | D2 budget card, Creator/Sepolia, initial funded20, available10, reserved0, refundable0, notclosed, no open review/proposal | Creator selected; inner Coordinator/closeProjectBudget(D2), value0; explicit **no token payout** | close hash, closedtrue, available0/refundable10/reserved0, Creator wallet1880; separate refund button | same closed/refundable state and wallet; no auto-refund |
| Budget refund | only after close canonical receipt: same D2/Creator, closedtrue/refundable10, wallet1880 | Creator; inner Coordinator/claimProjectRefund(D2), value0; returns10 to Creator | refund hash, refundable0/available0/reserved0, closedtrue, wallet1890; reward/escrow credits0 | same final ledger and wallet values, Completed/Released, no double claim |

Non-screenshot evidence per call:

- Actual chain11155111, selected actor and intended inner target/calldata/value; record outer wallet-execution target separately if wrapped. Do not mistake an outer wrapper for the protocol contract.
- Tx hash, successful receipt, inclusion block/hash/timestamp, exact emitting contract/topic/decoded event and logIndex; canonical block-hash recheck.
- Fresh same-block before/after getters and actual ERC20 balances for both sender custody and recipient; exact raw and6-decimal human values; receipt watermark before UI refresh.
- ERC20 Transfer for each payout; **no transfer** for close; separate close/refund receipts.
- Replayed indexed entry identity/namespace/cutoff and unchanged attribution/earned totals, including wallet-global reward claim labeling.
- User confirms actual wallet/account/network and post-reload correctness at the later acceptance gate. Missing/reverted/unknown receipt means stop and reconcile hash; never blindly resubmit.

## 11. Blockers/risks

**No current protocol/backing/source-interface blocker found.** All current readiness checks and three immediate simulations pass; refund is a normal explicit dependency, not a currently authorized transaction.

Stop later if actor/network/inner target differs; amount changes; ERC20 custody cannot cover aggregate liabilities; project/budget pointers or terminal state changes; runtime/binding mismatch; actual simulation fails; refundable does not become10 after close; receipt is missing/reverted/noncanonical; or history attempts to invent per-review global payout allocation. Do not workaround, edit source or submit corrective transactions automatically.

Limits: role identity is proven on chain, wallet control remains a later user check; blockB preflight/gas can become stale; reward is wallet-global and can grow from other projects; production has no deployed D3 panel yet; real MetaMask acceptance remains unverified. Current APIs/model can represent project/global events honestly, so no contract change is needed. No user action is needed now.

## 12. Recommended FIRST transaction to execute

**After later explicit authorization only: FLOW1 — Creator calls D2 MilestoneEscrow.withdrawReleasedFunds() for the existing1 mUSDC allocation credit.**

Actor `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce`; target `0xbAbc80760486Bd170580Cedb21E36883d338ee43`; chain11155111; calldata `0x90e48a62`; value0 wei. First reread current amounts/identity/backing and simulate on fresh current state. Expected credit1→0, creator1879→1880 and escrow1→0 if the checkpoint has not changed.

**USER ACTION REQUIRED NOW: NONE. Transactions0; signatures0; deployments0; source changes0; commits/pushes0.** This report is preparation, not execution authorization.
