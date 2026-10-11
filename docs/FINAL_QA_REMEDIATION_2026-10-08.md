# TrustLaunch pre-release P1/P2 remediation — 2026-10-08

**TRUSTLAUNCH PRE-RELEASE REMEDIATION = PASS**

**Release readiness: READY FOR RE-AUDIT. No deployment authorized or performed.**

This assessment covers the narrowly authorized frontend repairs for financial precision and Create wizard draft loss. It does not supersede the final independent integration audit or attest to fresh production deployment. Evidence is in [final-qa-remediation-2026-10-08](evidence/final-qa-remediation-2026-10-08/).

## P1 PRECISION

**Root cause:** Create funding goals, milestone allocations and escrow contribution/approval amounts reached `parseUnits(..., 6)` without validating the original decimal string. Viem rounds excess fractional digits, so `1000.0000005` could become `1000000001` raw units. The allocation summary also used floating-point arithmetic. Staking already rejected excess precision; it needed an explicit action-boundary recheck.

**Fix:** `tokenAmount.ts` validates decimal syntax and fractional length first, then constructs units using whole/fraction strings and BigInt. It never rounds, truncates, guesses locale separators or converts token amounts through Number. Positive amounts are required, matching the existing field rules. Create retains the existing funding-goal uint128 constraint; valid positive allocations necessarily fit the same bound because their sum must equal the goal. ERC20 approval/contribution and staking use uint256 bounds. The existing staking input grammar remains intact.

Immediate errors appear alongside monetary fields and are exposed through accessible invalid/error attributes. Create validates goal and every allocation before wallet discovery/preflight, then reparses current raw amounts immediately before calling the transaction gateway. If an amount changes during asynchronous preflight, submission stops. Escrow validates both when opening its transaction preview and again on final confirmation. Stake and withdrawal-request forms reparse raw strings immediately before calling their action handler. Invalid text stays editable and is never silently rewritten. Allocation totals use exact BigInt arithmetic and `formatUnits`.

| Input | Result | Exact raw units |
| --- | --- | --- |
| `1000` | Accepted | `1000000000` |
| `1000.1` | Accepted | `1000100000` |
| `1000.000001` | Accepted | `1000000001` |
| `0.000001` | Accepted | `1` |
| `1000.123456` | Accepted | `1000123456` |
| `1000.0000005` | Rejected | No conversion/submission |
| `0.0000001` | Rejected | No conversion/submission |
| `1000.1234567` | Rejected | No conversion/submission |

Negative, empty, zero-required-positive, NaN, Infinity, scientific notation, commas, malformed text and overflowing values are also rejected. Tests exercise exact uint128/uint256 upper boundaries and one raw unit above each. Existing unambiguous viem decimal forms such as leading zeros, `.1` and `1.` remain available for Create/contribution conversion; staking retains its pre-existing stricter regex. Outer whitespace is trimmed only for validation/conversion; stored field text remains unchanged.

**Field coverage:** Create goal; every milestone allocation; escrow token approval and contribution; reviewer staking approval/stake; withdrawal-request amount. Reviewer reward budget has no editable monetary input: it remains derived by existing integer policy from milestone count. Claim, refund, creator withdrawal and budget-close values come from chain/policy rather than user-entered decimal amounts. Those paths and their accounting are unchanged. Demo contribution `parseFloat` and demo creation numeric arithmetic belong to local simulated economics and do not construct onchain calldata; they were inspected and left unchanged. Timestamp/period Number conversions and display-only formatting do not construct token amounts.

**Transaction regression:** For accepted inputs, raw amounts equal the old exact `parseUnits` result. Encoded approve, contribute, stake and requestWithdraw calldata compare byte-for-byte with legacy construction. The Create UI test compares the complete valid `createProject` payload using legacy parsed goal/allocations. The canonical Project D one-milestone fixture still produces its original goal, allocation, criteria hash and metadata hash. Existing gateway, lifecycle, staking and settlement regression tests remain green. Target/function/value semantics and contract ABIs are unchanged.

Evidence: [precision-matrix.json](evidence/final-qa-remediation-2026-10-08/precision-matrix.json), [precision-calldata-tests.txt](evidence/final-qa-remediation-2026-10-08/precision-calldata-tests.txt), [frontend-tests.txt](evidence/final-qa-remediation-2026-10-08/frontend-tests.txt).

## P2 DRAFT

**Root cause:** Create fields and wizard step existed only in React component state; hard refresh discarded them.

**Persistence:** Same-tab `sessionStorage`, key `trustlaunch:create-draft:v1`, schema version 1. The whitelist includes slug, title, description, reviewer, raw goal string, funding deadline, review/retry periods, metadata URI, Phase 3 choice, step and milestone allocation/deadline/criteria strings. It includes configured chain and Registry, and an owner account once a submission attempt has verified the account/network. Anonymous planning drafts are explicitly labeled as unbound to a wallet.

**Recovery:** Compatible anonymous drafts restore immediately. Account-bound drafts restore only when existing passive wallet diagnostics identify the same account on the configured chain. Wrong account, chain or Registry leaves the stored draft quarantined rather than displaying or overwriting it as a new owner's draft. Current submission independently rechecks actual account and chain. Switching back and manually refreshing passive diagnostics can restore the correct draft. Explicit discard resets fields and removes storage; failed removal reports a storage error instead of claiming success.

Schema validation limits record size, field lengths, milestone count, step range, supported chain IDs and address shape. Restored values are rebuilt from a whitelist; unknown properties are dropped. Corrupt/outdated drafts show a recovery notice and are ignored. Unavailable storage is handled without crashing. Invalid decimal strings are preserved with active amount errors. Expired/malformed deadlines show field warnings; authoritative current-chain deadline ordering, total-allocation, reviewer, metadata and protocol validation still runs before creation.

**Success semantics:** A draft clears after the gateway returns a verified project, and only when the submitted fields still match the current draft. Edits made while verification is pending are retained. Opening/rejecting a wallet dialog, failed RPC, pending/unknown confirmation and wizard navigation do not clear it. Failure to remove storage after success is explicitly reported.

**Security:** No keys, seed phrases, signatures, credentials, Pinata tokens, provider objects, transaction hashes, signed payloads, allowances, balances or cached protocol/accounting snapshots are persisted. Restoration initiates no permission prompt, signature or transaction. Existing `eth_accounts`/`eth_chainId` diagnostics remain passive. Draft restoration does not restore transaction execution state or automatically retry a pending transaction; the user must check any earlier transaction's chain status before intentionally trying again. Session storage is ordinary browser storage, not encrypted secret storage or cross-tab synchronization.

**Tests:** All five steps survive remount and browser hard refresh with precise raw goal/allocation strings, reviewer, milestones, description and metadata intact. Tests cover missing storage, corrupt JSON, old schema, invalid types, wrong identity/Registry/network, account changes, return to correct network, invalid restored decimals, expired deadlines, storage quota/removal failures, rejection/RPC/pending retention, explicit discard, verified success and concurrent unsent edits. No actual project creation transaction was used.

## GLOBAL VALIDATION

| Check | Result | Evidence |
| --- | --- | --- |
| Frontend | 612 tests PASS, 58 files | [frontend-tests.txt](evidence/final-qa-remediation-2026-10-08/frontend-tests.txt) |
| Indexer | 7 tests PASS, 2 files | [indexer-tests.txt](evidence/final-qa-remediation-2026-10-08/indexer-tests.txt) |
| Typecheck | PASS | [typecheck.txt](evidence/final-qa-remediation-2026-10-08/typecheck.txt) |
| Lint | PASS (`lint` is repository `tsc --noEmit`; no separate ESLint task) | [lint.txt](evidence/final-qa-remediation-2026-10-08/lint.txt) |
| Production build | PASS | [build.txt](evidence/final-qa-remediation-2026-10-08/build.txt) |
| Public runtime/hosting assets | PASS | [public-runtime.txt](evidence/final-qa-remediation-2026-10-08/public-runtime.txt) |
| Browser | 934 passing checks, scope below | [browser-summary.json](evidence/final-qa-remediation-2026-10-08/browser-summary.json) |

Commands ran from `frontend`: `bun run test`, `bun run test:indexer`, `bunx tsc --noEmit`, `bun run lint`, `bun run build`, `bun run check:public-runtime`. The exact conversion evidence script ran with `bun docs/evidence/final-qa-remediation-2026-10-08/precision-matrix.ts` from the repository root. Reusable browser scripts and execution logs are retained in the new evidence directory.

Fresh development (loopback 3140) and newly built production preview (3141) were checked at **375, 430, 768, 1024 and 1440 px**. Each environment passed 200 integration checks plus 80 remediation checks. Additional checks: routing/deep link/refresh/Back/Forward 44; simulated EIP-6963 wallet coordination 13; Business Intelligence 221; financial source inputs/ratios and six-demo reset/reload 53; role/transaction-preview fixtures 35; recorded D2 reconciliation 8. Browser QA used Chromium. All matrix/remediation/BI/fixture external writes were blocked; wallet responses were simulated. Screenshots include the restored five-stage wizard at mobile and desktop widths.

Preserved integration includes Guided/Advanced mode persistence, onboarding, Glass Blue workspace, Dark Navy sidebar, Chrome Violet accent, three research pages, six economic-analysis demos, wallet coordinator behavior, role-based guidance, preview focus/Escape handling, and current-state reconciliation. Production bundle checks confirm canonical stack addresses and the pinned historical snapshot, with no local API/Anvil endpoints, server pinning bindings/secrets or unexpected worker. Cloudflare configuration was unchanged; no hosting publish command ran.

**D2 checkpoint scope:** The optional fresh live-browser attempt timed out waiting for RPC-backed UI and is retained in [d2-live-attempt.json](evidence/final-qa-remediation-2026-10-08/d2-live-attempt.json). It does not provide a fresh live-chain attestation. Deterministic reconciliation passes against the prior read-only block **11867303**, hash `0xc3f47f07f4718bf1c14adc2ced966d766ba0241bdff006aa78f1dc3d0b7346dd`, using the captured RPC transcript plus explicitly labeled enrollment, transient zero-account and empty event-history fixtures. [browser-recorded-d2.json](evidence/final-qa-remediation-2026-10-08/browser-recorded-d2.json) verifies Completed/Released across refresh, mode changes, navigation and wallet disconnect. The copied checkpoint records creator credit 1 mUSDC, reviewer reward 10 mUSDC, budget available 10 mUSDC and stake available 100 mUSDC. These are checkpoint values, not claimed fresh observations. No withdrawal, reward claim or budget close occurred.

## FILES CHANGED

Only these application/test files changed in this remediation, relative to the task-start inventory:

| File | Purpose |
| --- | --- |
| `frontend/src/blockchain/tokenAmount.ts` (new) | Exact parser, precision/range errors |
| `frontend/src/blockchain/tokenAmount.test.ts` (new) | Raw-unit/range/calldata equivalence tests |
| `frontend/src/blockchain/reviewerModel.ts` | Reuse exact converter while retaining staking grammar |
| `frontend/src/features/reviewer/ReviewerStakingCards.tsx` | Field invalid attributes and final raw-input guards |
| `frontend/src/features/reviewer/ReviewerStakingCards.precision.test.tsx` (new) | Invalid staking/withdrawal handler prevention |
| `frontend/src/pages/SepoliaCreateProjectPage/createDraft.ts` (new) | Versioned whitelist session storage |
| `frontend/src/pages/SepoliaCreateProjectPage/createDraft.test.ts` (new) | Schema, raw strings, whitelist, storage failures |
| `frontend/src/pages/SepoliaCreateProjectPage/SepoliaCreateProjectPage.tsx` | Exact Create guards, totals, draft recovery and clear semantics |
| `frontend/src/pages/SepoliaCreateProjectPage/SepoliaCreateProjectPage.test.tsx` | Precision, identity, five steps, retention and success fixtures |
| `frontend/src/pages/SepoliaEscrowPage/SepoliaEscrowPage.tsx` | Exact approval/contribution field and confirmation guards |
| `frontend/src/pages/SepoliaEscrowPage/SepoliaEscrowPage.lifecycle.test.tsx` | Contribution precision/confirmation regression |

This report and its new evidence directory were added. Earlier uncommitted work and prior audit evidence remain intact. [safety-preservation.json](evidence/final-qa-remediation-2026-10-08/safety-preservation.json) compares task-start hashes, rather than attributing the entire dirty worktree to this remediation.

## REMAINING ISSUES / RELEASE READINESS

P1 and P2 have no unresolved remediation blocker. The existing approximately 674 kB main-bundle warning remains. Optional fresh live D2 browser verification was limited by RPC availability; recorded reconciliation is expressly fixture evidence. Browser QA does not claim a real extension/Coc Coc or live production deployment test.

**READY FOR RE-AUDIT.** A separate independent final integration audit remains the release gate.

## SAFETY

Branch `main`; HEAD remains `a5e7f7c043323d7757306da52d6c8a6842125706`. No protected contract/config/ABI/policy/wallet-coordinator files changed relative to the task-start snapshot. Reviewer/escrow economic logic and settlement behavior are unchanged; staking edits are frontend amount guards only.

CONTRACT CHANGES: NONE  
PROTOCOL CHANGES: NONE  
STATE-CHANGING TX: 0  
WALLET SIGNATURES: 0  
CREATOR WITHDRAW: NOT EXECUTED  
REVIEWER REWARD CLAIM: NOT EXECUTED  
REVIEWER BUDGET CLOSE: NOT EXECUTED  
COMMITS: 0  
PUSHES: 0  
DEPLOYMENTS: 0

Local QA servers on ports 3140 and 3141 were stopped after validation.

STOP. DO NOT DEPLOY. DO NOT COMMIT. DO NOT PUSH. DO NOT SEND TRANSACTIONS.
