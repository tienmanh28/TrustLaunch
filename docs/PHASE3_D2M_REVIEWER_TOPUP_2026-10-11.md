# TRUSTLAUNCH — D2-M REVIEWER B TOP-UP

Overall: **PASS — manual top-up completed and independently verified**. Historical automated gate findings are retained below. Read-only pre-state gate PASS; no transaction submitted and no signature requested.

Fresh Sepolia chainId11155111 block **11887848**, hash `0x0adecfb643334eb8a0fb46793ab6f744afe0a118c0d44e04e0c581b1e85de07a`, timestamp **1791675180 = 2026-10-11 06:33:00 +07**. Block hash rechecked after collection.

Project `0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840`; escrow `0xebc61474A89301946C830dC016c228a406515bD9`; Reviewer B `0x87Dd4D01056B295dEAe4396d8A7603175361A270`. Token decimals6 and Staking token/Coordinator bindings match the accepted deployment.

| Pre-state read | Actual |
| --- | --- |
| Reviewer wallet balance | 10 mUSDC |
| Reviewer allowance to Staking | 0 |
| Principal / available | 90 / 90 mUSDC |
| Locked / active reviews / pending withdrawal | 0 / 0 / 0 |
| Creator compensation | 10 mUSDC credit |
| Reviewer reward | 0 |
| Review attempt1 | TimedOut |
| Milestone / rejection count | Rejected / 1 |
| Project | Active |
| Retry eligible | YES |
| Retry submission deadline | 2026-10-13 06:29:24 +07, inclusive |
| Creator withdrawable / total withdrawn / release credited | 0 / 0 / 0 |
| Total contributor refunds | 0 |
| Staking custody / total principal / total slash credit | 100 / 90 / 10 mUSDC |

Approval required: **YES**, minimal exact allowance10000000 raw. Read-only `approve(Staking,10000000)` simulation from Reviewer B **PASS**, estimated gas129168. This simulation does not prove wallet control. Approval tx **NONE**, receipt **NOT RUN**.

`ReviewerStaking.stake(10000000)` simulation in current unmodified state **FAIL / reverted**; allowance is0 and the required approval has not been executed. No successful stake preflight or gas estimate is claimed. Stake transaction **NONE**, receipt/events **NOT RUN**. Do not sign stake until the real approval is confirmed and a fresh stake simulation and gas estimate succeed.

The existing local PRIVATE_KEY configuration derives Creator `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce`, not Reviewer B. Only its public signer address was recorded; no secret was printed or retained in evidence. No Reviewer B signing tool is exposed in this session. Historical Reviewer B acceptance used user-operated MetaMask. Creator signing authority cannot approve Reviewer B's tokens or add principal to Reviewer B via `stake`, which credits msg.sender. No Creator substitute transaction was attempted.

Prepared exact unsigned calls (full calldata in evidence):

1. Reviewer B → MockUSDC `0xB6e887c91aEE5bF543545ccdF2Df717844ECd609`, `approve(0xC13eE7952FcbBFf56B2538FF51e3c2fF2Df5B318,10000000)`, value0, chain11155111.
2. After approval receipt and fresh successful preflight: Reviewer B → Staking `0xC13eE7952FcbBFf56B2538FF51e3c2fF2Df5B318`, `stake(10000000)`, value0, chain11155111.

Expected post-top-up principal100/available100, locked0, active0, compensation10 and custody110 = principal100 + credit10 remain **unverified expectations**. Actual observed principal remains90; top-up has not occurred. Final post-state and top-up invariants cannot be verified without a receipt. Current backing is conserved100 =90 +10; principal90 =available90 +locked0 +pending0. No transaction by this task caused a slash, payout, refund, active review, compensation change or lifecycle change.

Transactions **0**. Signatures **0**. D2-M mutation **NONE**. Contracts/indexer/frontend unchanged by this task. No evidence2 publication/submission, proposal, acceptance or timeout2 occurred.

Required continuation: use Reviewer B's existing Sepolia wallet for exact approval10, then fresh stake preflight and exact stake10; supply the resulting hashes for independent verification. No private key needs to be shared. Stop before attempt2. The following evidence2 step is available only after top-up PASS.

Evidence: [preflight and unsigned transaction inputs](evidence/phase3-d2m-topup-2026-10-11/preflight.json), [read-only gate script](evidence/phase3-d2m-topup-2026-10-11/gate.mjs).


## Manual continuation checkpoint

User requires user-confirmed MetaMask transactions only. No signing key was accessed during this continuation. The read-only script now contains no signing-key loading or account derivation.

Fresh block11887858, timestamp1791675300 = 2026-10-11 06:35:00 +07. All economic and lifecycle pre-state values remain as above. Reviewer B ETH balance1057595790225053751 wei (approximately1.057596 ETH); sufficient for the simulated approval at the observed fee estimate. Approval simulation PASS, gas129168; maxFeePerGas1000022 wei, buffered estimated gas cost155005010035 wei. MetaMask wrapper execution may differ; the wallet must perform its own current estimate.

Connected wallet: **UNKNOWN**, Reviewer B connected account verification **NO / not observable**. This session exposes no MetaMask connection/prompt tool. Chain reads prove the address's balances, not its browser selection or user wallet control.

Manual next step: open https://trustlaunch.pages.dev/sepolia/reviewer, select Reviewer B `0x87Dd4D01056B295dEAe4396d8A7603175361A270` and Sepolia11155111, enter **10** in Stake mUSDC, choose **1. Approve mUSDC**, verify token/spender/exact10 in the preview and wallet, and personally confirm. Stop after approval and return the approval hash for independent receipt/allowance verification before stake preflight. The existing form constructs the exact entered allowance and separates approval from stake.

Current approval tx NONE; allowance0. Stake simulation **NOT RUN** at this final manual checkpoint because approval receipt is pending; stake tx NONE. Reviewer principal90, locked0, active0, compensation10, Rejected/count1, Active, retry eligibleYES. Transactions0; unexpected protocol mutationNO. No evidence2 or review2 action. Post-top-up invariants remain pending.

**WAITING FOR USER SIGNATURE. STOP before stake pending approval verification.**


## Manual approval receipt verification — PASS

Approval transaction `0x99e28104f739a4116cb60936b25e69c42d61b4621004d1c6781e71855d25bb86` succeeded on Sepolia11155111 in canonical block11887923, timestamp1791676104 = 2026-10-11 06:48:24 +07, gas used128077. Sender Reviewer B; target MockUSDC. Exactly one token Approval event, log291: owner Reviewer B, spender ReviewerStaking, amount10000000 raw =10 mUSDC. No token Transfer event.

Fresh block11887930 readback: allowance10 mUSDC, principal90 mUSDC, locked0, active reviews0, wallet10 mUSDC. Latest read block hash rechecked and matched. All approval verification checks PASS. This does not complete top-up: no stake simulation or transaction was performed in this receipt-verification task. Transactions submitted by this task0; user approval transactions confirmed1.

[Approval receipt, decoded event and fresh state](evidence/phase3-d2m-topup-2026-10-11/approval-verification.json). NEXT: fresh stake(10000000) simulation and stop for user confirmation. STOP.


## Fresh stake preflight — PASS; no submission

Sepolia11155111 block11887939, timestamp1791676296 = 2026-10-11 06:51:36 +07, hash `0x15b44d590b14c2b344848c7553f57a3263f771a080098f2a60e498bd4b19d105`, rechecked after reads. Allowance10, wallet10, principal90, available90 mUSDC; locked0, active0. Creator compensation10, projectActive, milestoneRejected/count1, retry eligibleYES. No open proposal/review. Retry deadline2026-10-13 06:29:24 +07.

Exact simulated sender Reviewer B `0x87Dd4D01056B295dEAe4396d8A7603175361A270`, target Staking `0xC13eE7952FcbBFf56B2538FF51e3c2fF2Df5B318`, stake(10000000), native value0. Token binding and six decimals verified. SimulationPASS; gas estimate104576. Current ETH balance approximately1.057404 ETH is sufficient for the buffered gas estimate at observed fees. No connected-wallet selection is claimed: the simulation uses the requested address, while the user must select that actual account in MetaMask. No approval required.

Expected if successful with no unrelated changes: principal/available100 mUSDC, wallet0, allowance0, locked0, active0; Creator credit remains10, milestoneRejected/count1, projectActive, retry eligibleYES; staking custody110 = principal100 + slash credit10. These remain expectations until the stake receipt and chain readback are verified.

Transactions submitted0. No stake signing/prompt/submission or attempt2 action. NEXT: user manually confirms exactly stake(10000000) in MetaMask, then supplies stake hash for verification. [Fresh stake preflight evidence](evidence/phase3-d2m-topup-2026-10-11/stake-preflight.json). STOP.


## Final stake receipt and top-up verification — PASS

Stake transaction `0xf2b735deeb40262bb7b23eaa3c9c2c7915f228c5dcd09a7072b041bd996a367a`, Sepolia11155111, successful canonical block11887954, timestamp1791676476 = 2026-10-11 06:54:36 +07; gas390018.

Sender Reviewer B verified. Outer destination is the established MetaMask delegation wrapper `0xdb9b1e94b5b69df7e401ddbede43491141047db3`. Decoded redeemDelegations contains exactly one context, default single-call mode and one execution, with Reviewer B delegator/delegate. Inner target is ReviewerStaking, inner native value0, exact decoded stake(10000000). Outer value0. The literal outer destination is not ReviewerStaking; effective protocol destination is verified from the inner execution and actual staking event.

Relevant token/staking events: Approval(ownerReviewer B, spenderStaking, amount0), log2; Transfer(Reviewer B→Staking,10000000), log3; ReviewerStaked(Reviewer B,10000000), log4. The zero Approval is allowance consumption, not an extra user approval. Wrapper logs are retained in the raw receipt.

Receipt-block state compared to preceding block: principal90→100, wallet10→0, custody100→110 mUSDC. Fresh post-state confirms principal100, available100, wallet0, allowance0, locked0, active0, pending withdrawal0, Creator credit10, reviewer reward0. Milestone remainsRejected/count1, projectActive, attempt1TimedOut, open proposal/review zero, proposalNonce unchanged0. Retry remains eligible through2026-10-13 06:29:24 +07 inclusive.

All final checks PASS: exact10 stake/transfer/principal delta; no new review or lock; no additional slash/reward/payout/refund; compensation unchanged; Creator wallet unchanged; no lifecycle or rejection-count change. Staking backing110 =principal100 +slash credit10; reviewer principal100 =available100 +locked0 +pending0. Inclusion hash and fresh-read block hash verified canonical.

This task submitted0 transactions. User manual top-up comprises2 confirmed transactions: approval and stake. Contracts/indexer/frontend unchanged by this verification; no evidence2 publication/submission, proposal2, acceptance2 or timeout2 performed. D2-M mutation across top-up: ONLY EXPECTED REVIEWER TOP-UP.

Evidence: [full receipt, inner-call decoding, before/after/fresh state and invariant checks](evidence/phase3-d2m-topup-2026-10-11/stake-verification.json), [read-only verification script](evidence/phase3-d2m-topup-2026-10-11/verify-stake.mjs).

NEXT IF PASS: prepare evidence2 publication/readback, then submit attempt2 under the next execution scope. **STOP.**
