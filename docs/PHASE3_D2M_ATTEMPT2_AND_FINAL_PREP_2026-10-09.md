# Phase 3 — D2-M Attempt #2 and Final Preparation — 2026-10-09

**READY for preparation. Live execution is not authorized.** All runbooks, state/economic expectations, exact local evidence and final acceptance/handoff templates are prepared. Evidence #2 is **not pinned or public-readback verified**; publishing and exact-byte readback remain a mandatory gate before its future submission. No live timeout, stake change, signature, transaction, deployment, push or Solidity edit occurred.

## 1. Current authoritative state and identity

One fresh read-only snapshot: Sepolia chain 11155111, block **11874994**, hash `0xbb45d18fd542ef9c42a41b19f5b747503eb3b7d137384a2f9fb464250fa36d00`, timestamp `1791520608` (2026-10-09T04:36:48+00:00). Entire normalized D2-M state matches the prior production acceptance snapshot. [Snapshot](evidence/phase3-d2m-attempt2-final-prep-2026-10-09/current-snapshot.json); [allowlisted reader](evidence/phase3-d2m-attempt2-final-prep-2026-10-09/read-current.ts).

| Binding | Exact identity |
|---|---|
| Project P | `0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840` |
| Milestone | 0 |
| Creator C; also sole contributor and chosen keeper | `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce` |
| Reviewer B | `0x87Dd4D01056B295dEAe4396d8A7603175361A270` |
| Escrow ES | `0xebc61474A89301946C830dC016c228a406515bD9` |
| Coordinator CO | `0x7526bDd1F33f98fb30FA60eaeA404A2023713555` |
| Staking ST | `0xC13eE7952FcbBFf56B2538FF51e3c2fF2Df5B318` |
| Token T | `0xB6e887c91aEE5bF543545ccdF2Df717844ECd609`; MockUSDC, 6 decimals |
| Registry REG | `0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547` |
| Review #1 I1 | `0x3ddd841ff3ec425b32656ec42c403e1764d40d32b10ad2a2343e89d51ce76ef5` |
| Derived review #2 I2 | `0x5f59e83200efd9107c8b8dc042999c7688d608351234015dce906da363de8630`; future getter/state verification required |

Current state: review Accepted(1), no recorded decision; project Active(1), milestone Submitted(2), rejectionCount0, attempt1; principal100/available0/locked100/pending0/active1 mUSDC/count. Deadline **1791674844 = 06:27:24 11 October 2026 UTC+07:00** unchanged. Budget available10/reserved10/refundable0, closedfalse; openProposal0/openReviewI1. Creator compensation0, Reviewer reward0. Wallet B10 mUSDC; allowance(B,ST)0. Custody: ST100, CO20, ES**1 raw =0.000001 mUSDC**. Creator wallet1869.999999 mUSDC. Distinguish the micro-funded D2-M escrow from historical D2's 1 mUSDC funding.

Current production source `37342be09740e819be7f5ffd1d6ce5a82e370533`; deployment `090ba00a-3655-4c71-9a67-2e622603f337`; https://trustlaunch.pages.dev. Wallet/session and financial-history production gates already PASS; original financial-history P2 RESOLVED. P0/P1/P2=0/0/0; P3=2. Previous deployment reports remain in `/tmp/trustlaunch-financial-history-rc/docs/` and are not changed here.

## 2. Timeout #1 runbook and exact reads

Source of truth: [Coordinator](../contracts/src/ReviewCoordinator.sol), [Staking](../contracts/src/ReviewerStaking.sol), [Escrow](../contracts/src/MilestoneEscrow.sol), corresponding existing tests. No new implementation is needed.

**Deadline correction:** the requested `timestamp >= deadline` check is necessary but insufficient. `settleTimeout` reverts at equality; execution requires latest inclusion-compatible chain timestamp **>1791674844**, earliest protocol second **1791674845** = 06:27:25 11 October UTC+07. Host clock is advisory. Re-read after mining/confirmation; a simulation block must itself be after the deadline. Do not manipulate timestamps or override live storage.

Pin all financial/identity reads to a single recent block, save block number/hash/timestamp, and cross-check canonical receipt block hash later. Read these methods before each future execution:

| Check | Exact read | Required before timeout #1 |
|---|---|---|
| Chain/time | `eth_chainId`; `eth_getBlockByNumber(latest,false)` | 11155111; timestamp strictly after captured deadline |
| Domain/identity | REG.`getProject(P)`, `projectIdByEscrow(ES)`; ES.`creator()`, `reviewer()`, `fundingToken()`; CO.`registry()`, `staking()`, `token()` | identities above, Escrow reviewer=CO |
| Review binding / no decision / no prior settlement | CO.`getReview(I1)`; `reviewIdFor(P,0,1)` | stateAccepted1, reviewerB, snapshot P/0/1/deadline, exact I1; terminal/decision states must abort |
| Proposal/review pointers | CO.`getProject(P)`, `getProposal(P)` | openProposal0, openReviewI1, proposal1 closed; no retry proposal |
| Stake/capacity | ST.`principal(B)`, `availableStake(B)`, `lockedStake(B)`, `pendingWithdrawal(B)`, `activeReviewCount(B)`, `locks(I1)` | 100e6/0/100e6/0/1; lockLocked1, timedOutfalse, beneficiaryC |
| Credits/custody | ST.`slashCredit(C)`, `totalPrincipal()`, `totalSlashCredit()`; CO.`rewardCredit(B)`; T.`balanceOf(ST/CO/ES/B/C)` | creditC0, rewardB0, known baselines and backing |
| Reviewer budget | CO.`getProject(P)` | available10e6,reserved10e6,refundable0,closedfalse |
| Project/milestone/retry | ES.`projectState()`, `currentMilestoneId()`, `getMilestone(0)`, `reviewPeriod()`, `retryPeriod()` | Active1, milestone0 Submitted2, rejectionCount0, retryDeadline0, reviewDeadlineD1, periods172800 |

If any field differs, stop and reconcile; never process a stale review, hide unrelated wallet credits, or treat an already settled receipt as a fresh transaction.

Exact call: **CO.`settleTimeout(bytes32)` with I1**; permissionless, chosen caller C, msg.value0 wei. Do not use ES.`processMilestoneTimeout(0)` as a substitute: it does not independently clear the Coordinator reservation or settle the staking bond.

Simulation plan: `publicClient.simulateContract({address:CO,abi:coordinatorAbi,functionName:'settleTimeout',args:[I1],account:C,blockNumber:precheckBlock})`. This is `eth_call`, not signing/broadcast. At current predeadline state it should revert `DeadlineNotReached`; success is required later at the actual admissible state. Review decoded calldata/target/network/value against the exact call, then obtain fresh human authorization. After success receipt, read back at its canonical block and after hard reload. Expected events: ES `MilestoneDecisionRecorded(0,false,1)`; ST `StakeSlashed(I1,B,C,10000000)`, `StakeReleased(I1,B,90000000)`; CO `ReviewSettled(I1,B,P,TimedOut4,0,10000000,90000000)`. No RewardPaid or reward credit.

## 3. Timeout #1 exact reconciliation

Amounts below are mUSDC unless stated. Q1 = actual timeout inclusion timestamp.

| Field / getter | Before | Expected after | Actual after | PASS/FAIL |
|---|---|---|---|---|
| principal(B) | 100 | 90 | | |
| availableStake(B) | 0 | 90 = principal−locked−pending | | |
| lockedStake(B) | 100 | 0 | | |
| pendingWithdrawal(B) | 0 | 0 | | |
| activeReviewCount(B) | 1 | 0 | | |
| slashCredit(C) | 0 | 10 | | |
| rewardCredit(B) | 0 | 0 | | |
| budget available | 10 | 20 | | |
| budget reserved | 10 | 0 | | |
| budget refundable / closed | 0 / false | 0 / false | | |
| projectState | Active1 | Active1 | | |
| milestone.state | Submitted2 | Rejected4 | | |
| rejectionCount / next attempt | 0 / 1 | 1 / 2; old snapshot remains1 | | |
| retry eligibility | none | C may resubmit through Q1+172800 inclusive | | |
| retryDeadline | 0 | Q1+172800 | | |
| review #1 / lock #1 | Accepted1 / Locked1 | TimedOut4 / Settled2,timedOuttrue | | |
| openReview/openProposal | I1 / 0 | 0 / 0 | | |
| ST custody | 100 | 100 = principal90 + credit10 | | |
| CO custody / ES custody | 20 / 1 raw | unchanged20 / 1 raw | | |

Settlement reclassifies staking liabilities; it does not transfer compensation to C's wallet. No terminal Refundable state after the first timeout while retry is available.

## 4. Reviewer B 10 mUSDC top-up

Exact raw amount **10000000**. Fresh wallet balance is10000000, allowance(B,ST)0: **no faucet needed; approval required**. Re-check wallet, fee funds, allowance, pending withdrawal and external locks after timeout1.

1. B→T.`approve(ST,10000000)`; value0. Token `Approval(B,ST,10000000)`; wallet/principal unchanged. Skip only if fresh allowance already>=amount; never approve an arbitrary spender.
2. B→ST.`stake(10000000)`; value0. Staking uses `safeTransferFrom(B,ST,amount)`, exact incoming balance-delta validation. Simulate separately **after** approval is mined; current zero allowance makes a real-state stake simulation fail. Do not pretend independent eth_calls persist state.
3. Receipt `Transfer(B,ST,10000000)` + `ReviewerStaked(B,10000000)`. Wallet10→0; principal90→100; available90→100; locked/pending0; active0; ST custody100→110; Creator credit10 unchanged. Total principal +10, total slash credit unchanged; eligibility/capacity re-read.

If wallet balance changes below10, stop for a separate funding decision; faucet is not part of this shortest planned path. No top-up is performed now. Depositing stake before first settlement is excluded from this plan.

## 5. Attempt #2 evidence artifact

Original path: `/home/tienm/blockchain/TrustLaunch/docs/evidence/phase3-d2m-preparation-2026-10-09/fixture-evidence-attempt2.md`. Original bytes remain untouched: **278 bytes**, UTF-8 with LF and final newline, no wrapper or normalization.

- Keccak-256 `0x9a5e3bf15b32d3208cc34b3a6b738457eb033d289c3041af9c6150519c4e9d97`.
- SHA-256 `f031a1e65aec0e21475c53e2351ab8caa9010ee625f5139dda7208fc307bc84e`.
- Deterministic CIDv1/raw/SHA256 `bafkreihqggq6mwxmbyquoxct4i2rvogkveaq5zrf6ujz3wtsbd6da66ijy`.
- Intended URI `ipfs://bafkreihqggq6mwxmbyquoxct4i2rvogkveaq5zrf6ujz3wtsbd6da66ijy`.

Exact decoded text (the evidence identity JSON also preserves it):

```text
# TrustLaunch D2-M acceptance evidence — attempt 2

This is a dedicated Sepolia mock-token inactivity test. Reviewer accepts this attempt and intentionally records no decision. Observe the implemented timeout, collateral settlement and accounting; do not modify completed D2.
```

The title explicitly identifies attempt2. Hash and bytes differ from attempt1; there is no link, import or content dependency on attempt1. [Byte identity](evidence/phase3-d2m-attempt2-final-prep-2026-10-09/evidence-identity.json).

**Not pinned; no publication claimed.** Existing `/v1/pins` validates project-metadata JSON before Pinata upload, so cannot accept this Markdown. No provider credential is available in the process environment; prior evidence confirms the JWT belongs to the deployed worker. No secrets were read/printed, no worker modified, no upload sent and no infrastructure introduced. The user explicitly permits preparing bytes/hash/CID when compatible safe pinning is unavailable; this is a preparation dependency, not a product P2.

Before submission, publish the original binary file through an authorized compatible raw-file Pinata workflow, retain upload/pin receipt and retrieve the public bytes. Require HTTP200, byte count278, exact byte equality and KeccakH2. Raw CID is an expectation, not proof of availability; if uploader generates a DAG-PB CID, verify its returned content bytes, record its actual URI, and regenerate submission calldata. Never relabel Markdown as JSON or claim raw CID equals a provider's different codec. No clock starts merely by pinning.

## 6. Exact future attempt #2 sequence

1. Wait until chain timestamp>D1; run all timeout1 reads/simulation/review/authorization gates.
2. C calls CO.`settleTimeout(I1)`; verify every row in section3 before continuing.
3. B approves T→ST10 if allowance insufficient, then B calls ST.`stake(10000000)`.
4. Verify principal/available100, locked/pending0, active0, wallet0 and capacity.
5. **No separate retry transaction exists.** Retry is the Rejected/count1 branch of ES.`submitEvidence`.
6. Confirm exact public evidence bytes, retry window not missed, Creator identity and proposal/acceptance readiness. C calls ES.`submitEvidence(0,H2,verifiedURI2)` before or at retryDeadline. This is the transaction that starts the second48-hour timer.
7. Record receipt block timestamp S2 and `EvidenceSubmitted(0,2,H2,URI2,D2)`; require D2=S2+172800, milestoneSubmitted2,count1,retryDeadline0. Record authoritative D2 in UTC and UTC+07; do not invent its calendar date now.
8. C calls CO.`proposeReview(P,0,B)`; only **Creator**, not an arbitrary facilitator, is allowed. Facilitator may prepare/review but cannot be msg.sender. Verify fresh proposal ID from event/getProposal, not old proposal1.
9. B calls CO.`acceptReview(freshProposalId2)` before or at acceptBy with at least86400s left in D2. Proposal acceptance deadline is min(proposal inclusion timestamp+86400,D2−86400). Same B is permitted if economic eligibility holds.
10. Verify reviewAccepted1 snapshotattempt2, lock100, principal100/available0/pending0/active1, budget10/10/0 and correct Reviewer auto-discovery after reload. Acceptance does not reset D2.
11. Leave this accepted review intentionally unanswered; no approve/reject/claim/withdrawal alters it. Wait for chain timestamp>D2 and execute timeout2 only after separately authorized gates.

If retry submission window is missed, ES timeout can fail the project without a second accepted reviewer slash; that is a different branch and does not satisfy this two-timeout acceptance. Stop and report rather than silently substituting it.

## 7. Review #2 and proposal verification

Review ID = `keccak256(abi.encode(uint256(chainId),address(CO),address(REG),bytes32(P),address(ES),uint256(0),uint8(2)))` = **`0x5f59e83200efd9107c8b8dc042999c7688d608351234015dce906da363de8630`**. Verify against CO.`reviewIdFor(P,0,2)` before signing. Review1 remains immutable TimedOut; cannot accept or settle it again. Review2 must be Absent0 before proposal/acceptance; lock2Absent0. Old proposal1 openfalse; its proposalProject pointer deleted at acceptance, so cannot be reused.

Proposal ID = `keccak256(abi.encode(chainId,CO,I2,++proposalNonce[I2]))`. Nominal first proposal nonce1; actual getter/event is authoritative if anyone previously proposed/canceled. Snapshot must bind P, milestone0,attempt2,H2,current criteria hash `0x83e8f613851e9d8369172454128ac7a4b9cf7edb096abdfe47d7a57feaa3a09f`,D2. Before proposal, projectActive, milestoneSubmitted,count1, openProposal/openReview0, closedfalse, budget available20/reserved0. Proposal only excludes forbidden reviewer identities; actual principal/available/capacity checks happen at acceptance. Before acceptance: pending0, available>=100, principal>=100, active<4, same snapshot, opentrue, namedB, timestamp<=acceptBy, remaining review time>=86400. Events: `ReviewProposed`, then `StakeLocked(I2,B,C,100000000)` and `ReviewAccepted(I2,proposal2,B,P,0,2,D2)`.

## 8. Timeout #2 runbook and reconciliation

Same reads and simulation as section2, replacing I1→I2, attempt1→2 and D1→D2. Require current reviewAccepted, no decision, correct lock/snapshot, projectActive/Submitted,count1, and **timestamp>D2**. C→CO.`settleTimeout(I2)`; msg.value0. At equality reject; simulation first at actual late block. Q2 = inclusion timestamp.

| Field | Before timeout2 | Expected after timeout2 | Actual | PASS/FAIL |
|---|---|---|---|---|
| B principal / available / locked / pending | 100 / 0 / 100 / 0 | 90 / 90 / 0 / 0 | | |
| Active reviews | 1 | 0 | | |
| Creator slashCredit, no intermediate claim | 10 | 20 | | |
| Reviewer reward credit | 0 | 0 | | |
| Budget available / reserved / refundable | 10 / 10 / 0 | 20 / 0 / 0 | | |
| Budget closed / pointers | false / I2 | false / both0 | | |
| Project | Active1 | Refundable2 | | |
| Milestone / rejectionCount | Submitted2 / 1 | Failed6 / 2 | | |
| Review2 / lock2 | Accepted1 / Locked1 | TimedOut4 / Settled2,timedOuttrue | | |
| Further retries | one used | none; third submission reverts | | |
| Retry deadline | 0 after submission2 | remains0 | | |
| ES refundPool / remainingRefundPool / remainingRefundPrincipal | 0 / 0 / 0 | 1 / 1 / 1 raw | | |
| Creator release credit / total release | 0 / 0 | 0 / 0 | | |
| ST custody / principal liability / slash credit liability | 110 / 100 / 10 | 110 / 90 / 20 | | |
| CO custody / ES custody | 20 / 1 raw | unchanged20 / 1 raw | | |

Events: `MilestoneDecisionRecorded(0,false,2)`, `ProjectMadeRefundable(ReviewerTimedOutTwice3,1)`, `StakeSlashed(I2,B,C,10000000)`, `StakeReleased(I2,B,90000000)`, `ReviewSettled(I2,B,P,TimedOut4,0,10000000,90000000)`. No extra escrow finalization transaction is needed; refund mode occurs inside the timeout.

## 9. Final settlement transaction path

Retain prior acceptance scope: required compensation payout and budget closure; optional payout cleanup is not silently promoted to required. Choose whether to execute optional claims under separate future authorization and record retained liabilities if skipped.

| Classification | Actor/target/method | Gate and exact result |
|---|---|---|
| Required | C→ST.`claimSlashCredit()` | Own aggregate credit20e6, no unrelated credit; simulate; pays20,credit0,STcustody90; `SlashCreditClaimed(C,20e6)` |
| Required | C→CO.`closeProjectBudget(P)` | terminalRefundable,open pointers0,reserved0,closedfalse; available20→0,refundable0→20,closedtrue; no token transfer; `ProjectBudgetClosed(P,C,20e6)` |
| Optional cleanup; required only if final package promises zero pending payouts | C→CO.`claimProjectRefund(P)` | refundable20,Creatoronly; pays20,refundable0,COcustody0; `RewardRefunded(P,C,20e6)` |
| Optional cleanup; refund recoverability/state required even if skipped | C as contributor→ES.`claimRefund()` | own contribution1raw,notclaimed,Refundable; pays1raw,remaining pool/principal0,totalRefunded1; `RefundClaimed(C,1,1)` |
| Optional separate delayed exit, excluded from planned path | B→ST.`requestWithdraw(90000000)`, then `withdraw()` after readyAt | new48h withdrawal wait; not needed to prove bond release or compensation; if selected update final principal to0 and wallet+90 |
| Not applicable | CO.`claimRewards()` | both timeouts earn0; zero reward claim would revert |
| Not applicable | ES.`finalizeMilestone()`, `withdrawReleasedFunds()`, extra timeout/retry calls | no Approved milestone/release credit; terminal failure already established; do not replay |

Chosen required order after timeout2: compensation claim → close budget → state/economic readback. Full payout option: then unused-budget claim → contributor refund → readback. Claim ordering across independent ledgers is flexible; chosen order simplifies receipts. Contributor refund value is1 **raw**, not1mUSDC.

## 10. Economic conservation model

B principal: `100−10+10−10=90`; total two slash losses20; wallet10→0 from top-up; success reward earned/claimed0 for D2-M. B final stake90 and wallet0 versus initial stake100+wallet10: net loss20. Old D2 reward claim10 is historical and is not D2-M income.

C credits: `0+10+10=20`; before claim credit20/walletunchanged; after claim credit0/wallet+20. Claim is aggregate wallet scope; use I1/I2 `StakeSlashed` events to prove origins and do not fabricate project attribution from `SlashCreditClaimed` alone.

CO budget20: after first timeout20/0; proposal2→10/10; timeout2→20/0; close→0/0/20; optional claim→0/0/0. No successful review spent the budget; rewardFunded/registration are descriptive events for the same deposit, not two deposits.

ST custody initially100; top-up+10→110; slashes move principal liabilities into Creator credit without custody transfer; claim20→90, matching final Bprincipal90. At every checkpoint `token custody >= totalPrincipal + totalSlashCredit` (equality here, absent other activity/donations). CO custody20 backs available/reserved/refundable/reward liabilities until budget payout. ES custody1raw backs refund liability; no release credit exists.

Combined custody in raw units now: `100000000+20000000+1=120000001`. Top-up adds10000000; final retained custody after required claim/close: `90000000+20000000+1=110000001`, plus paid compensation20000000 =130000001. Full optional payout: custody90000000 + compensation20000000 + budgetrefund20000000 + contributorrefund1 =130000001. These conserve initial custody+top-up. Creator current wallet1869999999→1889999999 after compensation→1909999999 after budget refund→1910000000 after contributor refund. Total C/B wallets and contract custody before =2000000000 raw; after full payout =1910000000+0+90000000=2000000000. ETH gas is separately accounted and does not alter token equations.

Actual post-state columns remain blank: expectations are not receipts. Rebase wallet-global liabilities if unrelated activity occurs; use same-block reads for solvency, never project-budget aggregates alone.

## 11. MetaMask execution checkpoints

**Every row requires READ → SIMULATE → REVIEW → HUMAN AUTHORIZATION → SIGN → RECEIPT → POST-STATE READBACK.** No authorization/signature is requested now. All calls use Ethereum Sepolia11155111 and native value**0 wei**; gas is separate. Before confirmation capture app account/chain/project/review/amount/deadline, decoded target/method/calldata and simulation success; in MetaMask confirm full account and exact target below, network and value. After confirmation capture hash, successful canonical receipt/event amounts and same-block readback, then app hard reload. Reject wrong target/value/amount/network or unexpected wallet account.

| Future tx | Active wallet | MetaMask target | Method/amount | Precheck focus / expected receipt-poststate |
|---|---|---|---|---|
| Timeout1 | C | CO `0x7526bDd1F33f98fb30FA60eaeA404A2023713555` | settleTimeout(I1) | strictly afterD1; section3/event set |
| Top-up approval if needed | B | T `0xB6e887c91aEE5bF543545ccdF2Df717844ECd609` | approve(ST,10000000) | wallet>=10,spenderST; Approval10 |
| Top-up stake | B | ST `0xC13eE7952FcbBFf56B2538FF51e3c2fF2Df5B318` | stake(10000000) | approval mined; Transfer/ReviewerStaked10; principal100 |
| Evidence2 | C | ES `0xebc61474A89301946C830dC016c228a406515bD9` | submitEvidence(0,H2,verifiedURI2) | exact readback bytes,withinretry; record actualS2/D2 |
| Proposal2 | C | CO | proposeReview(P,0,B) | no pointers,Submitted2,>=24h; save fresh proposal |
| Accept2 | B | CO | acceptReview(actualProposalId2) | acceptBy/collateral; lock100,active1 |
| Timeout2 | C | CO | settleTimeout(I2) | strictly afterD2,no decision; section8 |
| Compensation claim | C | ST | claimSlashCredit() | aggregate credit20; pays20,credit0 |
| Budget close | C | CO | closeProjectBudget(P) | terminal,pointers0,reserved0; refundable20 |
| Optional budget payout | C | CO | claimProjectRefund(P) | Creator,refundable20; pays20 |
| Optional contributor refund | C | ES | claimRefund() | contribution1raw,unclaimed; pays1raw |

A facilitator cannot sign Creator-only proposal/evidence calls. Proposed reviewer acceptance requires B. Permissionless keeper calls are planned with C to minimize account switches.

## 12. Simulation-first gate details

Use the deployed ABI and `simulateContract` at the fresh precheck block with the intended caller/args/value0. Save sanitized request/result or decoded revert; never private keys, seed phrases, JWTs or RPC credentials. Each receipt-dependent next transaction is simulated **after** its dependency exists on chain. No fake future-state simulation, block-time override, wallet signing or broadcast now. Failed simulation, insufficient balance, changed snapshot or missing public evidence is a stop condition. Re-run simulation if state changes or delay crosses acceptBy/retryDeadline.

All listed calls support eth_call; no simulation exception is required. Token approval simulation does not persist allowance; evidence simulation cannot predict actual inclusion timestamp; proposal simulation return is provisional and must be replaced with event/getter ID after receipt. At each receipt verify status1, from,to,chain/calldata,value,blockHash and expected contract emitters; wait the accepted confirmation policy and canonical hash stability before final acceptance. Reorged/orphaned receipts must not count. Never send a second settlement when the first receipt is merely delayed; inspect state/nonce/canonical receipt first.

## 13. Final acceptance package

[PHASE3_FINAL_ACCEPTANCE_TEMPLATE.md](PHASE3_FINAL_ACCEPTANCE_TEMPLATE.md) carries blank actual-result/evidence fields for all remaining transactions, timer2, slash/compensation, optional payouts, terminal economics and regression/browser gates. Required payout path may retain CO20/ES1raw liabilities if optional claims are explicitly skipped; zero-balance acceptance requires their actual payout receipts. Do not mark full Phase3 PASS until the two accepted live timeouts and required settlement/re-audit gates are evidenced.

## 14. Exact final re-audit plan and PASS criteria

Run local tests against the authoritative development tree and the deployed exact RC separately; record HEAD/branch/dirty status/source hashes for each. Do not attribute development test counts to RC. No deployment is part of this preparation or the re-audit plan without separate authorization.

```sh
# Original development worktree; all local/off-chain:
cd /home/tienm/blockchain/TrustLaunch/contracts
forge test
forge test --match-path 'test/*security.t.sol'
cd /home/tienm/blockchain/TrustLaunch/frontend
bunx vitest run
bunx vitest run src/indexer
bunx tsc --noEmit
bun run lint
bun run build
# Exact deployed candidate, separate counts/identity:
cd /tmp/trustlaunch-financial-history-rc/frontend
bunx vitest run
bunx vitest run src/indexer
bunx tsc --noEmit
bun run lint
bun run build
```

Known baselines are historical: Foundry139; focused security34; development frontend counts evolved after earlier654; indexer25. Deployed RC full frontend530/indexer6. Capture actual final counts; no unexplained regressions or skipped failing tests. Include full access-control, double-settlement, collateral/budget isolation, conservation, retry/timeout boundaries and event consistency coverage. Existing local two-timeout/top-up/deadline/replay tests are rerun for this preparation; they never touch Sepolia.

Production browser re-audit (read-only only): root/deep links, exact RC asset identity; complete D2 history with Creator withdrawal1/rewardclaim10/budgetclose10/refund10; D2-M deposit/lock1/slash1/release90/top-up10/submission2/proposal2/lock2/slash2/release90/compensationclaim/budgetclose and any executed optional payouts. Both review IDs must be distinct and every expected log canonical/deduplicated/ordered. Reviewer/Creator hard reload and auto-discovery/account switching/wrong-chain/disconnect must clear stale data; terminal D2-M must not remain an active review. Wallet-global claims remain wallet-labeled. Record real RPC/CORS limitations; fallback exhaustion must show error rather than empty success. No production test may click a signing/write action.

Final PASS: two actual Accepted→TimedOut reviews, exactly two10slashes, Bprincipal90/available90/locked0/active0 on chosen no-withdrawal path; C earned20 with required claim verified; budgetclosed and remaining liabilities/payouts honest; ESRefundable/Failed count2, refundrecoverability/pro-rata math proven; custody/liabilities and receipt/state/UI/history consistent. All required suites/TS/lint/build pass; production required QA passes; P0/P1/P2=0; two P3 retained or separately verified resolved. RPC completeness/finality caveats cannot be hidden as proof of absent events. Missing receipts/settlement or a failing required gate yields PARTIAL/FAIL, never full Phase3PASS.

## 15. Phase 4 handoff

[PHASE4_HANDOFF_PREP.md](PHASE4_HANDOFF_PREP.md) records dependencies, production identity, limitations and non-regression constraints. It is a prepared handoff, not Phase4 authorization or implementation.

## 16. Guided UX backlog

[GUIDED_UX_BEGINNER_MODE_BACKLOG.md](GUIDED_UX_BEGINNER_MODE_BACKLOG.md) contains role-specific explanations, guided Creator wizard/step progression, money/refund/stake/slash/deadline flows, advanced disclosures and both existing P3. No UX implementation is changed.

## 17. Limitations and dependencies

Real inclusion timestamps control both48h review windows and first48h retry window. Seconddeadline cannot be scheduled exactly in advance. Public evidence publication/readback remains outstanding; unavailable metadata pinning service is not repurposed. Present availability/allowance and computed IDs must be rechecked before future signing. Claims are wallet-global and token balances can change through unrelated activity; conserved amounts above assume isolation. Sepolia MockUSDC/faucet is learning infrastructure, not real monetary security. Immutable contracts have no administrator rescue; trusted RPC completeness/finality and pin retention remain assumptions. Canonical histories use bounded finalized scans/static-prefix continuation and can fail explicitly during provider outages. Existing responsiveoverflow/unlabeledfilters remain P3.

## 18. Decision

**READY for the requested preparation-only scope; NOT AUTHORIZED for live execution.** CurrentreadbackPASS; runbooks/top-up/sequence/economics/MetaMask checklist/templates/handoff/backlog ready. ArtifactREADY locally; pinnedNO. Future evidence signing is gated on verified publication, not just local CID. Phase3 live timeout acceptance remains incomplete. After this task only the authoritative live timeout1→top-up→attempt2→timeout2→required finalsettlement/reconciliation→final re-audit remain, with evidence publication/readback as an execution prerequisite. Transactions0; signatures0; deployments0; pushes0; D2-MmutatedNO. Stop after report.

## Preparation verification evidence

Four existing Foundry lifecycle tests **PASS**, 0 failures/0 skips: top-up eligibility, decision-at-deadline versus timeout-after-deadline, old-timeout replay against accepted retry, and two timeouts with contributor refund/separate slash claim. [Test log](evidence/phase3-d2m-attempt2-final-prep-2026-10-09/focused-lifecycle-tests.txt). Foundry emitted only a non-failing signature-cache write warning in the read-only home cache; no contract compilation/source change was required. [Raw-unit conservation model PASS](evidence/phase3-d2m-attempt2-final-prep-2026-10-09/financial-model.json). [Preservation checks PASS](evidence/phase3-d2m-attempt2-final-prep-2026-10-09/preservation.json): prior original files and implementation hashes unchanged, only new authorized audit files added. Full post-live audit remains future work.
