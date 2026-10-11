# Phase 3 — Final Acceptance Template

**Status: NOT EXECUTED / NOT ACCEPTED.** This template is prepared on 2026-10-09. Expectations are in [D2-M final preparation](PHASE3_D2M_ATTEMPT2_AND_FINAL_PREP_2026-10-09.md). Blank fields must be completed from actual canonical receipts/state/browser evidence. A prior local test is not a live receipt.

## Identity and audit scope

| Field | Actual / evidence |
|---|---|
| Audit UTC / UTC+07 timestamps | |
| Chain ID (expected11155111) | |
| Project ID / Escrow / Creator / Reviewer | |
| Coordinator / Staking / Token / Registry | |
| Source/worktree/branch/HEAD/status for each suite | |
| Production source/deployment/asset hashes | |
| Pinned read block numbers/hashes / confirmation policy | |
| Required versus optional settlement path selected | |

Expected current production: `37342be09740e819be7f5ffd1d6ce5a82e370533`, deployment `090ba00a-3655-4c71-9a67-2e622603f337`. Reverify at final audit; record any separately authorized change.

## Execution and receipt ledger

For every executed row retain pre-state, simulation, reviewed calldata, human authorization, wallet-confirmation screenshot, successful receipt, block timestamp/hash, event decoding, same-block readback and hard-reload screenshot. Network Sepolia; native value0. Skipped optional rows need an explicit reason and retained liability, never a fabricated zero balance.

| Step | Pre-state / simulation evidence | Tx hash / canonical block | Actual post-state / screenshots | PASS/FAIL |
|---|---|---|---|---|
| Timeout1: strict chain timestamp>D1; Accepted1/no decision | | | | |
| Slash1:10; release90; active1→0; creditC+10 | | | | |
| Top-up token approve10 if necessary | | | | |
| Reviewer stake10 | | | | |
| Post-top-up principal/available100,locked/pending0,active0 | | | | |
| Evidence2 public original-byte readback | | N/A | | |
| submitEvidence2 | | | | |
| Proposal2 (Creator only) | | | | |
| Accept2 (Reviewer B only) | | | | |
| Timeout2: strict chain timestamp>D2; Accepted2/no decision | | | | |
| Slash2:10; release90; cumulative20 | | | | |
| Creator aggregate compensation claim20 | | | | |
| Close reviewer budget20 refundable | | | | |
| Optional unused-budget payout20 | | | | |
| Optional contributor refund1 raw | | | | |
| Optional reviewer delayed withdrawal, if separately selected | | | | |

## Attempt and timer record

| Field | Expected | Actual / evidence |
|---|---|---|
| I1 | `0x3ddd841ff3ec425b32656ec42c403e1764d40d32b10ad2a2343e89d51ce76ef5` | |
| D1 | 1791674844; timeout strictly later | |
| Timeout1 timestamp Q1 / retryDeadline | Q1+172800 | |
| Evidence2 file / byte length | original fixture-evidence-attempt2.md / 278 | |
| Evidence2 Keccak | `0x9a5e3bf15b32d3208cc34b3a6b738457eb033d289c3041af9c6150519c4e9d97` | |
| Published URI / CID codec / exact-byte equality | verified original bytes; do not assume prepared CID is pinned | |
| Evidence2 tx / inclusion timestamp S2 | real receipt | |
| Second authoritative deadline D2 UTC / UTC+07 | S2+172800 | |
| I2, independently checked against getter | `0x5f59e83200efd9107c8b8dc042999c7688d608351234015dce906da363de8630` | |
| Proposal2 ID/nonce/acceptBy | fresh getter/event; min(Qproposal+86400,D2−86400) | |
| Review2 binding / acceptance / lock | P/0/2/H2/criteria/D2/B;100 | |
| Old review/proposal cannot be reused | terminalI1; closedproposal1 | |

## Final economic and terminal readback

Amounts mUSDC unless raw specified. Do not count wallet-global payouts as additional credit income.

| Field | Expected chosen path | Actual / block / proof | PASS/FAIL |
|---|---|---|---|
| Reviewer principal model | 100−10+10−10=90 | | |
| Reviewer available / locked / pending / active | 90 / 0 / 0 / 0 | | |
| Reviewer wallet / D2-M earned and claimed reward | 0 / 0 / 0 | | |
| Creator compensation earned / claimed / remaining | 20 / 20 / 0 after required claim | | |
| ST custody / totalPrincipal / totalSlashCredit | 90 / 90 / 0, absent unrelated activity | | |
| Both reviews / locks | TimedOut4 / Settled2,timedOuttrue | | |
| Terminal project / milestone / rejectionCount | Refundable2 / Failed6 / 2 | | |
| Retry eligibility / pointers | none / both0 | | |
| Reviewer budget closed / available / reserved | true / 0 / 0 | | |
| Budget refundable / paid / CO custody | 20 / 0 / 20 if retained; 0 / 20 / 0 if paid | | |
| Escrow contributed/released/creatorCredit | 1 raw / 0 / 0 | | |
| RefundPool original / remaining pool & principal | 1 raw /1&1 before claim;1 raw /0&0 after | | |
| Contributor contribution / claimed flag / totalRefunded | 1 raw /false/0 or true/1raw | | |
| ES token custody | 1 raw retained or0 after contributor claim | | |
| Creator wallet delta | +20 required; +40.000001 full optional payout | | |
| Custody/liability equations and aggregate totals | conserved; unrelated activity separately reconciled | | |

If reviewer optional exit is chosen, replace final stake90 with0 and wallet+90; capture request, maturity and withdrawal receipts. Never use one model's values with another path's receipts.

## Final full regression and production acceptance

Run the exact commands and PASS criteria in preparation section14; log actual counts, source identity and limitations.

| Gate | Result / count / evidence |
|---|---|
| Full Foundry including invariants/fuzz | |
| Focused security | |
| Development frontend / indexer | |
| Exact deployed RC frontend / indexer | |
| TypeScript / lint / build in each audited tree | |
| Production assets / root / SPA / deep links | |
| Canonical D2 historical financial regression | |
| D2-M full two-attempt history and executed payouts | |
| Reviewer financial history / wallet-global attribution | |
| Reload / ordering / no duplicates / no missing expected financial events | |
| Creator↔Reviewer / unrelated-wallet isolation | |
| Reviewer auto-discovery including terminal removal | |
| Wrong-network / disconnect / reconnect / listener cleanup | |
| RPC fallback/bounded failure / IPFS non-blocking status | |
| Receipt/event/state/UI consistency and token conservation | |
| Access control / double settlement / collateral & budget isolation | |
| Original work preserved / no unrelated changes | |

## Severity and Phase 3 decision

P0: ___; P1: ___; P2: ___; P3: ___ (known responsive overflow and unlabeled activity filters remain open until separately fixed/verified).

Phase 3: **PASS / PARTIAL / FAIL — pending actual execution**.

PASS requires both accepted live timeout receipts, two exact10slashes,20compensation payout, terminal failure/refund recoverability, budget closure, honest retained/paid liabilities, all required local/browser gates passing, and zero P0/P1/P2. Describe optional cleanup skipped and remaining risk: ___.

Approver/date/evidence links: ___. Phase4 handoff accepted: ___. No Phase4 work is authorized by completing this template alone.
