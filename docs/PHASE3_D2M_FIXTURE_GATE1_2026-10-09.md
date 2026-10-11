# PHASE 3 — D2-M FIXTURE GATE 1 — 2026-10-09

## 1. Executive summary

**BLOCKED.** The prepared evidence package cannot be published unchanged through the prescribed production worker. The existing worker accepts only project-metadata JSON validated with `verifyProjectMetadata`; the two prepared attempt artifacts are Markdown. A local reproduction using the actual handler rejects each artifact with **HTTP 400 `Invalid metadata`** when submitted as `application/json`, and **HTTP 415 `JSON required`** when submitted as `text/markdown`. These are **local handler responses, not observed production HTTP responses**. No upstream request is reached.

The user requires stopping on an incompatible prepared package and prohibits changing its parameters or replacing/configuring the production architecture. Publication was therefore not attempted, including the otherwise valid metadata. Public gateway readback and the subsequent live creation preflight were not run. The gate is not ready for fixture creation. This is an off-chain publication incompatibility; no current on-chain failure is inferred.

Verified at 2026-10-08T21:50:55.138Z: metadata serialization, all three original content hashes/raw-CID candidates, criteria hash and deterministic projectId match the preparation. All 335 implementation baseline files and all protected preparation files remain unchanged (361 protected paths total). Transactions, signatures, deployments, production requests and RPC requests: **0**. No real review window has begun.

Evidence: [local verification](evidence/phase3-d2m-fixture-gate1-2026-10-09/local-verification.json), [reproducible local script](evidence/phase3-d2m-fixture-gate1-2026-10-09/compatibility.ts), [preservation](evidence/phase3-d2m-fixture-gate1-2026-10-09/source-preservation.json). Run `bun docs/evidence/phase3-d2m-fixture-gate1-2026-10-09/compatibility.ts` for the isolated reproduction; it uses synthetic test credentials, prohibits network access, and never reads production secrets.

## 2. Fixture identity

Source of truth: [D2-M preparation](PHASE3_D2M_TIMEOUT_SLASH_PREP_2026-10-09.md) and [fixture plan](evidence/phase3-d2m-preparation-2026-10-09/fixture-plan.json). No value was revised.

| Field | Prepared value |
|---|---|
| Purpose | Isolated Phase 3 timeout/retry/slash/inactivity-compensation acceptance |
| Chain | Ethereum Sepolia, 11155111 |
| Slug | `phase3-d2m-timeout-20261009` |
| Title | TrustLaunch D2-M isolated timeout acceptance |
| Creator / contributor / keeper | `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce` |
| Assigned reviewer EOA | `0x87Dd4D01056B295dEAe4396d8A7603175361A270` |
| Deterministic projectId | `0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840` |
| Milestones | 1; milestone index 0 |
| Funding goal / sole allocation | 1 raw / 1 raw = 0.000001 mUSDC each |
| Review / retry period | 172800 / 172800 seconds = 48 / 48 hours |
| Funding deadline | 1791581604 = 2026-10-10 04:33:24 UTC+7 |
| Initial submission deadline | 1791668004 = 2026-10-11 04:33:24 UTC+7 |
| Reviewer budget | 20000000 raw = 20 mUSDC, funded at later registration |
| Required principal / bond | 100000000 raw = 100 mUSDC |
| Reviewer top-up after first timeout | 10000000 raw = 10 mUSDC |
| Per-timeout slash / Creator credit | 10000000 raw = 10 mUSDC |
| Total compensation / success reward on timeout | 20000000 / 0 raw |
| Attempt model | One retry; two accepted attempts; second timeout makes project Refundable |

The constructor `reviewer` is the Coordinator address, while the reviewer EOA is assigned through later `proposeReview`. These roles are explicit, not ambiguous. The completed D2 remains historical evidence; new P differs from D2. Later acceptance retains the original 18 core transactions and two optional refunds; none was executed.

## 3. Canonical metadata

The existing [canonical metadata file](evidence/phase3-d2m-preparation-2026-10-09/fixture-metadata.json) is reused directly: **878 UTF-8 bytes**, compact `JSON.stringify`, original insertion order, no trailing newline. `prepareProjectMetadata` reproduces identical bytes, `verifyProjectMetadata` parses successfully, and criteria hashing matches. No new schema, wrapper, or metadata file was substituted.

- Keccak256: `0xfdf15277e366fc7ba5ee1f14f102876fdff94bead862dc465080da65f4a823cd`.
- Deterministic CIDv1/raw/SHA-256 candidate: `bafkreifee53w2moatevyx5bdvlv2e2giicukxetkonrvkbruqkmm4uxima`.
- Candidate URI: `ipfs://bafkreifee53w2moatevyx5bdvlv2e2giicukxetkonrvkbruqkmm4uxima`.
- Criteria hash: `0x83e8f613851e9d8369172454128ac7a4b9cf7edb096abdfe47d7a57feaa3a09f`.

Raw CID computation verifies local content-address consistency only. The worker uses Pinata's file upload API without fixing its CID codec; an actual returned CID may differ. No returned CID, pinned object, or public availability is claimed.

All metadata fields, in serialization order: version=1; title as above; description below; one milestone with criteria below. Creator/reviewer/protocol addresses and token/timing economics are in the original description; actual slug, amounts and deadlines remain explicit ABI terms.

**Exact description:** Dedicated Sepolia mock-token acceptance fixture: one milestone, goal/allocation 0.000001 mUSDC (1 raw), reviewer budget 20 mUSDC, fixed 48-hour review/retry, two accepted inactivity timeouts, each slash 10 mUSDC to Creator credit. No research delivery or reviewer decision is intended. Completed D2 remains historical evidence. Creator 0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce; Coordinator 0x7526bDd1F33f98fb30FA60eaeA404A2023713555; Registry 0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547; Reviewer 0x87Dd4D01056B295dEAe4396d8A7603175361A270.

**Exact milestone criteria:** Observe the isolated two-attempt inactivity path and preserve exact receipts, review identities, collateral, compensation and independent escrow/budget refund accounting. This is an explicit mock-token acceptance fixture.

## 4. Evidence artifact

The original deterministic Markdown artifacts are preserved byte-for-byte. No supplementary or reformatted artifact was substituted after discovering the blocker.

| Attempt | Original file | Bytes | Keccak256 | Raw CID candidate |
|---|---|---|---|---|
| 1 | [original attempt 1](evidence/phase3-d2m-preparation-2026-10-09/fixture-evidence-attempt1.md) | 278 | `0x13c7525506a5d16023f2ac345ea13d913aaeb054ebdba836c0c12cb1c3b0ee84` | `bafkreigvgljeyqhy6exxzugt3j6b6akdxl2zwwvhsbj6zbk5nhy6zdlw7i` |
| 2 | [original attempt 2](evidence/phase3-d2m-preparation-2026-10-09/fixture-evidence-attempt2.md) | 278 | `0x9a5e3bf15b32d3208cc34b3a6b738457eb033d289c3041af9c6150519c4e9d97` | `bafkreihqggq6mwxmbyquoxct4i2rvogkveaq5zrf6ujz3wtsbd6da66ijy` |

The originals identify the D2-M acceptance attempt, intentional reviewer inactivity and preservation of D2, but do not explicitly enumerate fixture slug/projectId, the two-attempt total, 10/20 mUSDC amounts, zero success reward or 48-hour periods. Those requirements are documented in the original metadata/preparation, rather than in each original evidence file. This is an additional package-completeness issue for this gate. Expanding either artifact would change its prepared bytes, hash and CID. A manifest would not make the original Markdown publishable through the metadata-only worker.

## 5. Pinning result

Configured production path: `https://trustlaunch-pinning.tienmanh1728.workers.dev/v1/pins`; allowed origin: `https://trustlaunch.pages.dev`; configured read gateway: `https://lime-active-goose-564.mypinata.cloud/ipfs/<returned-CID>`.

**No production upload attempted.** Returned CID, public pin identifier, upload HTTP status and upload timestamp are unavailable. The timestamp in local-verification.json marks the local reproduction only. No real upload credential, PINATA_JWT, Cloudflare credential, private key or wallet secret was read, printed, rotated or persisted. Worker configuration remains unchanged.

Evidence for the blocker: [handler](../frontend/src/pinning/handler.ts) enforces `application/json`, then calls [verifyProjectMetadata](../frontend/src/blockchain/registry.ts), which parses UTF-8 JSON and requires version 1, title, description and a nonempty milestones criteria list. Actual prepared Markdown fails before the Pinata fetch. Changing the Content-Type header alone does not help. An arbitrary JSON evidence object also lacks the required project-metadata schema.

| Local request body | Content-Type | Actual local response | Upstream calls |
|---|---|---|---|
| Original attempt 1 Markdown | application/json | 400, `{"error":"Invalid metadata"}` | 0 |
| Original attempt 1 Markdown | text/markdown | 415, `{"error":"JSON required"}` | 0 |
| Original attempt 2 Markdown | application/json | 400, `{"error":"Invalid metadata"}` | 0 |
| Original attempt 2 Markdown | text/markdown | 415, `{"error":"JSON required"}` | 0 |

## 6. CID / hash / readback verification

Local byte lengths, canonical metadata equality, original Keccak256 values, candidate raw-CID SHA-256 digests and JSON parsing all **PASS**. Public integrity is **unverified**: no upload result, no returned CID, no gateway GET, no response bytes/HTTP success to compare. Local CID recomputation does not satisfy this gate's public deterministic readback requirement.

Pinning, readback and public hash/CID integrity are recorded as FAIL/not completed, not as failed observed gateway requests. No fallback gateway, direct Pinata bypass or repeated upload was attempted.

## 7. Exact createProject input

[Unverified candidate input](evidence/phase3-d2m-fixture-gate1-2026-10-09/create-input-unverified.json) reproduces every prepared ABI field unchanged. It is **not reconstructed from published/readback-verified content and is not signable**. The metadata URI below remains the offline raw-CID candidate.

Actor/msg.sender: `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce`. Chain: 11155111. Inner target: `0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547`. Inner native value: 0. Method: `createProject(ProjectInput)`.

```json
{
  "slug": "phase3-d2m-timeout-20261009",
  "reviewer": "0x7526bDd1F33f98fb30FA60eaeA404A2023713555",
  "fundingGoal": "1",
  "fundingDeadline": "1791581604",
  "reviewPeriod": "172800",
  "retryPeriod": "172800",
  "milestones": [
    {
      "allocation": "1",
      "submissionDeadline": "1791668004",
      "criteriaHash": "0x83e8f613851e9d8369172454128ac7a4b9cf7edb096abdfe47d7a57feaa3a09f"
    }
  ],
  "metadataHash": "0xfdf15277e366fc7ba5ee1f14f102876fdff94bead862dc465080da65f4a823cd",
  "metadataURI": "ipfs://bafkreifee53w2moatevyx5bdvlv2e2giicukxetkonrvkbruqkmm4uxima"
}
```

Title/description/criteria text are metadata fields, rather than additional ABI arguments. Creator is msg.sender. The constructor reviewer is Coordinator `0x7526bDd1F33f98fb30FA60eaeA404A2023713555`; EOA `0x87Dd4D01056B295dEAe4396d8A7603175361A270` is the later proposed reviewer. Budget 20, principal/bond 100, slash 10 and top-up 10 mUSDC are later enrollment/acceptance economics, not hidden extra creation inputs. Evidence hash/URI are future submitEvidence inputs; createProject does not submit evidence.

No deadline refresh was performed. If either prepared setup deadline expires before a resumed gate, stop and explicitly re-plan it rather than silently regenerate values.

## 8. Contract/config verification

| Component | Prepared deployment address |
|---|---|
| ProjectRegistry / escrow factory | `0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547` |
| ReviewCoordinator | `0x7526bDd1F33f98fb30FA60eaeA404A2023713555` |
| ReviewerStaking | `0xC13eE7952FcbBFf56B2538FF51e3c2fF2Df5B318` |
| MockUSDC, six decimals | `0xB6e887c91aEE5bF543545ccdF2Df717844ECd609` |

The local ABI and Registry source agree on the full createProject tuple in section 7 and ProjectCreated in section 10. Historical preparation [preflight](evidence/phase3-d2m-preparation-2026-10-09/preflight.json) at Sepolia block **11872881**, hash `0xeb33aabbe39160f65a72ab76b166240f7618f5d15ff499c679229087239a35c6`, timestamp **1791495204**, verified code presence, five runtime matches outside compiler-listed immutable references, dependent bindings, six decimals and fixed review policy. Policy hash: `0x32d45fdcb494c383545091d3033e080e43784da4d665edf7310dff2db4b3f6ac`.

**No fresh chain/config/runtime confirmation in this gate**, because publication failed the preceding architecture compatibility condition. Historical evidence cannot establish current deployed-state readiness. A resumed successful gate must verify chainId, fresh getCode against current artifacts, immutable getter bindings, Registry fundingToken and Coordinator/Staking policy using a pinned canonical block.

## 9. Creation simulation

**Not run in this gate.** No exact published/readback-verified metadata URI exists. No RPC was called and no current gas estimate, duplicate-slug result, role balance/eligibility check or timing validation is claimed.

Historical preparation simulated the unpublished candidate successfully and estimated **14806061 gas units** for the direct Registry call. That result is conditional/stale and does not prove public metadata availability. It is not a current estimate for a MetaMask delegation wrapper.

The local unchanged plan has one allocation 1 equal to goal 1, review/retry exactly 172800, submission deadline strictly later than funding deadline, and matching metadata/criteria hashes. Identity separation is explicit. Historical preparation found the slug unused, both known actors funded and reviewer stake 100/locked 0/pending 0/active 0. A resumed gate must independently refresh those checks, prove current funding deadline is future, query getProject(P) for UnknownProject, simulate only through eth_call and estimateGas, and recheck block canonicality. Any mismatch, occupied slug or simulation failure stops the gate. No future TX1 approval/signature follows from this report.

## 10. Expected events / projectId / escrow

Offline project identity is deterministic:

`projectId = keccak256(abi.encode(Creator, keccak256(UTF8(slug))))`

Result: `0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840`, verified using the existing frontend helper.

Expected future Registry event:

`ProjectCreated(bytes32 indexed projectId, address indexed creator, address indexed escrow, bytes32 slugHash, bytes32 metadataHash, string metadataURI)`

Emitter must be the configured Registry; values must match actual transaction inputs and Registry getProject/projectIdByEscrow readback. Creation stores the project and deploys its escrow in Funding/Pending; it does not enroll, contribute, submit evidence, accept a review or start a review deadline. No expected creation token Transfer or slash is inferred.

Escrow is **not currently available from a fresh simulation**. Prior ephemeral simulation returned `0xebc61474A89301946C830dC016c228a406515bD9`, conditional on Registry creation order. Do not treat it as deployed or approve it now. Bind actual escrow only from the future canonical creation receipt and Registry state. Prior conditional review IDs also depend on actual escrow and future attempts and are not current live review identities.

## 11. Signing-gate checklist

This is a future checklist only; no screenshot capture or signature is requested now. Do not proceed until publication/readback/preflight are READY and fixture creation has separate authorization.

- **PRE-TX:** selected Creator address; Sepolia 11155111; isolated slug/title/P; verified public metadata CID/URI and exact hash; goal/allocation 1 raw, one milestone; unchanged explicitly approved funding/submission deadlines; review and retry 48h; Coordinator constructor reviewer and distinct assigned reviewer EOA; later budget 20 mUSDC and principal/bond 100; fresh unused slug, role funds, bindings and simulation. Show that only creation is being signed.
- **METAMASK:** Creator and Sepolia; record actual outer destination, inner destination, decoded method/arguments and native value; inner execution must be Registry.createProject with exact verified input and value 0. Existing D2-L used outer DelegationManager `0xdb9b1e94b5b69df7e401ddbede43491141047db3` and redeemDelegations. If a wrapper is used, verify permission/delegator/delegate scope, execution count and packed inner target/value/calldata; do not equate outer tx.to with Registry or authorize extra executions. Obtain a fresh estimate for the actual signing envelope.
- **POST-TX:** actual hash, successful canonical receipt, block/hash/timestamp, Registry-emitted ProjectCreated decoded fields, correct projectId and actual escrow; compare input and getProject/projectIdByEscrow, code and escrow constructor getters. Failure/pending/unknown stops further actions and requires reconciliation of that hash.
- **POST-RELOAD:** project visible after hard reload; metadata resolves to verified exact bytes/hash; Creator/Coordinator roles, milestones, allocations, periods and dates persist; new escrow Funding/Pending; enrollment/funding/evidence/review still absent; no D2 escrow/review/budget mutation. Preserve screenshots and independent RPC evidence without wallet secrets.

## 12. Timing anchor plan

On-chain block timestamps are authoritative. **The 48-hour review clock starts at evidence submission inclusion, not acceptance or project creation.** Acceptance preserves the captured deadline. No acceptance or submission occurred now, and no automated schedule was created.

For each future attempt i=1,2, retain submission receipt/block/hash/timestamp **S_i**, EvidenceSubmitted attempt/hash/URI/deadline, proposal/review identity, acceptance receipt/block/hash/timestamp **A_i**, ReviewAccepted deadline and Coordinator.getReview.snapshot.deadline. Reconcile escrow.getMilestone.reviewDeadline with all these values. Record:

`D_i = S_i + 172800`; `earliest admissible timeout timestamp = D_i + 1`.

At acceptance record A_i and the already established D_i, plus remaining wait D_i−A_i. Require the accepted snapshot to match the evidence/milestone attempt. At timeout inclusion require chain timestamp strictly greater than D_i and an Accepted unsettled review. Equality still reverts DeadlineNotReached. Local time can display an estimate but cannot authorize execution. Acceptance must be within acceptBy and retain at least 86400 seconds of review time.

After timeout1 inclusion **Q1**, reconcile retryDeadline=Q1+172800 and resubmit attempt2 at **S2≤retryDeadline**. The retry period is a resubmission window, not a required extra idle wait. Top up reviewer 10 to restore 100 before its second acceptance. Repeat the full submission/acceptance/deadline evidence for attempt2, with distinct IDs; never derive deadline2 from acceptance2.

With prompt retry: Q1≥S1+172801, S2≥Q1, Q2≥S2+172801. Earliest theoretical elapsed time from S1 is **345602 seconds =96 hours +2 seconds**, plus operator/transaction/block latency. Thus real waiting remains required after future acceptance, while the full 48h originates at submission. No concrete timeout date is asserted without those actual future receipts.

## 13. Risks / blockers

**Blocking incompatibility:** prepared Markdown evidence cannot traverse the prescribed metadata-only worker unchanged. Changing worker validation/configuration, choosing another publisher, directly calling Pinata, wrapping Markdown in metadata JSON or replacing the prepared artifacts would require changing this gate's assumptions. None was done. The original evidence also lacks some newly requested explicit economic/fixture fields; the original package requires a separately reconciled preparation before publication can pass.

This report is a STOP result, not a permission request. USER ACTION REQUIRED NOW: **NONE**. No retry/upload workflow, secret access, architecture bypass or creation is initiated. A later authorized task must resolve the evidence format/package and publication-path incompatibility explicitly, preserve or explicitly revise the prepared hashes/parameters, then rerun Gate 1 including real public byte readback and fresh creation preflight. Only after READY is separate authorization for fixture creation appropriate.

Current slug availability, deadlines, actor balances, code and prospective escrow are unverified after the stop. Prior readiness can become stale; expired prepared deadlines must not be silently changed. D2-L remains PASS WITH LIMITATIONS and D3 remains local; this gate does not expand their acceptance or update production history.

[Source preservation](evidence/phase3-d2m-fixture-gate1-2026-10-09/source-preservation.json): 335 implementation baseline files and 361 total protected paths unchanged. Prior dirty worktree preserved. No commit/push/deployment. Completed D2 received no call; its current live state is not freshly re-observed. Historical completed D2 is P `0x5f738245f07113f5646582c9f56386390176bb6a7512b70395c5e0a05810be38`, escrow `0xbAbc80760486Bd170580Cedb21E36883d338ee43`.

## 14. Final READY / BLOCKED decision

**BLOCKED.** Canonical metadata reconstruction PASS; local original-byte/hash/CID checks PASS; publication-compatible evidence FAIL; pinning/public readback/public integrity/current creation preflight not completed. The local verification script passes because it reproduces the rejection and confirms preservation; that is not a Gate 1 PASS.

Documentation/evidence changes: **8 new files**, listed in [gate decision](evidence/phase3-d2m-fixture-gate1-2026-10-09/gate-decision.json): this report and seven files under `docs/evidence/phase3-d2m-fixture-gate1-2026-10-09/`. Original preparation files were reused, not edited or replaced. No additional unpublished evidence payload was invented.

The terminal format includes UNKNOWN for slug and annotations for unrun checks to avoid claiming a fresh YES/NO or observed HTTP/RPC failure without evidence.

```text
PHASE 3 — D2-M FIXTURE GATE 1

Overall: BLOCKED
Metadata: PASS (local canonical bytes only)
Evidence: FAIL (prepared Markdown incompatible with existing worker)
Pinning: FAIL (not attempted after stop condition)
Readback: FAIL (not run)
Hash/CID integrity: FAIL (public integrity unverified; local consistency PASS)
ProjectRegistry: 0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547
Create simulation: FAIL (not run after stop condition)
Expected gas: unavailable in this gate; prior estimate 14806061 units
Expected projectId: 0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840 (offline deterministic)
Expected escrow: not deterministically available now; prior conditional simulation 0xebc61474A89301946C830dC016c228a406515bD9
Slug available: UNKNOWN (not rechecked; YES at prior block 11872881)
Real waiting after future acceptance: YES (deadline starts at submission, acceptance does not reset it)
Review window: 48 hours
USER ACTION REQUIRED NOW: NONE
Blockchain transactions: 0
Signatures: 0
Deployments: 0
Implementation source changes: 0
Documentation/evidence changes: 8
NEXT STEP IF READY: Separate authorization for fixture creation only. Current gate is BLOCKED; creation is not ready.
Report: docs/PHASE3_D2M_FIXTURE_GATE1_2026-10-09.md
```
