# PHASE 3 — D2-M FIXTURE GATE 1B — 2026-10-09

## 1. Root cause of Gate 1 block

**Overall READY for metadata-only fixture-creation preparation. Fixture creation is not executed or authorized for signing by this report.** Canonical metadata publication, configured public gateway byte readback, independent raw-CID/hash consistency and fresh Sepolia createProject preflight all PASS. One metadata object was published; no Markdown was published. Blockchain transactions, wallet signatures, deployments and implementation changes: **0**.

[Gate 1](PHASE3_D2M_FIXTURE_GATE1_2026-10-09.md) blocked because the two original Markdown artifacts were treated as mandatory inputs to the project-metadata JSON pinning worker. Local handler responses 400 Invalid metadata and 415 JSON required proved that incompatibility only; no production request occurred in Gate 1. They did not prove invalid canonical metadata, broken worker infrastructure, broken Registry or an invalid fixture design.

The user's corrected scope makes those artifacts future milestone evidence, while only canonical project metadata is published now. No worker/schema/contract change or metadata embedding was needed. Previous reports and prepared artifacts remain intact; this report records the new scoped outcome without rewriting their historical status.

Current chain snapshot: Sepolia **11155111**, block **11873016**, hash `0xf91460ca81afab0eab5ef186e055f7023e6e8d438d70bfc03c514cc32a4cc430`, timestamp **1791496824** = **2026-10-09T05:00:24+07:00**. RPC checks/simulation completed at **2026-10-08T22:00:39.370Z**. The block hash was rechecked after reads/simulation. [Preflight evidence](evidence/phase3-d2m-fixture-gate1b-2026-10-09/preflight.json).

## 2. Worker contract / schema

Inspected current [handler](../frontend/src/pinning/handler.ts), [adapter](../frontend/src/pinning/worker.ts), [handler tests](../frontend/src/pinning/handler.test.ts), [adapter tests](../frontend/src/pinning/worker.test.ts), [public upload client](../frontend/src/blockchain/publicPinning.ts), [create-page upload component](../frontend/src/pages/SepoliaCreateProjectPage/PublicMetadataUpload.tsx) and [production D2 usage](../frontend/scripts/d2-metadata-v2.ts). The production Registry configuration uses [phase3Deployment.json](../frontend/src/blockchain/phase3Deployment.json) through [config.ts](../frontend/src/blockchain/config.ts).

Exact request contract:

- POST `https://trustlaunch-pinning.tienmanh1728.workers.dev/v1/pins`; Origin exactly `https://trustlaunch.pages.dev`; existing Bearer upload-access authentication. Content-Type base media type must be `application/json`; raw request body carries canonical metadata bytes. No wallet or RPC is required by the service.
- Nonempty body, at most **65536 bytes**; bounded streaming reader also enforces the limit. Route, origin, method, authorization and content type are checked before provider upload; rate limit is 10 attempts per 60 seconds per handler instance. OPTIONS with the permitted origin returns CORS preflight 204.
- `verifyProjectMetadata(bytes,keccak256(bytes))` first checks hash, decodes fatal UTF-8 and parses JSON. Required shape: non-null object, `version === 1`, string `title`, string `description`, nonempty `milestones` array, each item with string `criteria`. Additional fields are allowed. Worker validation does not require nonblank strings or reject unknown fields. The frontend `prepareProjectMetadata` additionally requires trimmed nonempty title/description/criteria; the D2-M payload passes both functions unchanged.
- The worker sends those exact bytes as a single public JSON file through its existing Pinata backend. It verifies returned CID syntax, a nonempty file id, exact size and `number_of_files === 1`. Success response is **201**, `{uri,hash,size,fileId}`. CID is the suffix of `uri: ipfs://<CID>`, not a separate response `cid` field. Safe public fileId is captured. No secret is returned.
- No automatic provider/upload retry: an ambiguous outcome can hide a successful pin. Hash-based bounded in-memory deduplication is existing behavior. This gate persisted upload intent before the one production POST and will refuse another upload attempt with that same evidence directory.

Current boundary tests: **27 PASS, 3 files**, covering handler, adapter and publicPinning. [Test output](evidence/phase3-d2m-fixture-gate1b-2026-10-09/pinning-tests.txt). No broad implementation regression rerun was needed for a documentation/publication-only task. The existing handler also accepted the exact D2-M bytes in an isolated synthetic-provider check and forwarded them without transformation; that local 201 is explicitly distinguished from the actual production 201.

The existing UI verifies published metadata bytes/hash/size through public gateways. This gate specifically used the requested configured gateway and independently recomputed its raw CID; it did not change the UI's gateway list or worker configuration.

## 3. Markdown artifact classification

Both files are **B — future milestone evidence artifacts**, currently retained as local audit/planning files. Neither is C, a required creation metadata dependency.

| File | Bytes | Original Keccak256 | Intended later use |
|---|---|---|---|
| [Attempt 1](evidence/phase3-d2m-preparation-2026-10-09/fixture-evidence-attempt1.md) | 278 | `0x13c7525506a5d16023f2ac345ea13d913aaeb054ebdba836c0c12cb1c3b0ee84` | Future TX7, submitEvidence for milestone0/attempt1 |
| [Attempt 2](evidence/phase3-d2m-preparation-2026-10-09/fixture-evidence-attempt2.md) | 278 | `0x9a5e3bf15b32d3208cc34b3a6b738457eb033d289c3041af9c6150519c4e9d97` | Future TX13, retry submitEvidence for milestone0/attempt2 |

Evidence for B: the original [transaction plan](evidence/phase3-d2m-preparation-2026-10-09/transaction-plan.json) uses their H1/H2 and URI candidates in those later calls. [ProjectRegistry.createProject](../contracts/src/ProjectRegistry.sol) requires metadata hash/URI, role/funding/timing terms and milestone allocation/deadline/criteriaHash; its input has no evidence-file/hash/URI field. [MilestoneEscrow.submitEvidence](../contracts/src/MilestoneEscrow.sol) later commits evidenceHash/evidenceURI while Active/InProgress or eligible Rejected retry. The current [evidence-file helper](../frontend/src/blockchain/evidenceFile.ts) hashes original UTF-8 file bytes; the escrow UI accepts an independently published URI.

Their pending public publication/readback is retained as a **future submitEvidence prerequisite**, not a fixture-creation blocker. No Markdown was converted to JSON, embedded in metadata, uploaded, or modified. Their local raw-CID candidates remain unpublished and must not be represented as usable public evidence before verification.

## 4. Canonical metadata verification

Source of truth: [preparation report](PHASE3_D2M_TIMEOUT_SLASH_PREP_2026-10-09.md), [fixture plan](evidence/phase3-d2m-preparation-2026-10-09/fixture-plan.json), and the original [canonical metadata bytes](evidence/phase3-d2m-preparation-2026-10-09/fixture-metadata.json). Direct upload body was read from that file, not from a newly formatted JSON string.

**PASS:** 878 UTF-8 bytes; original compact JSON.stringify insertion order; no BOM/no trailing newline; valid JSON and version1 shape; exact reserialization using prepareProjectMetadata; original hash/criteria hashes and fixture business fields match. [Canonical verification](evidence/phase3-d2m-fixture-gate1b-2026-10-09/canonical-metadata-check.json).

| Identity/integrity field | Exact value |
|---|---|
| Metadata Keccak256 | `0xfdf15277e366fc7ba5ee1f14f102876fdff94bead862dc465080da65f4a823cd` |
| Metadata SHA-256 | `a427776d31c0992b8bf423aaeba268c840a8ab926a73635506348298ce52e860` |
| CIDv1 raw/SHA-256 | `bafkreifee53w2moatevyx5bdvlv2e2giicukxetkonrvkbruqkmm4uxima` |
| Title | TrustLaunch D2-M isolated timeout acceptance |
| Criteria hash | `0x83e8f613851e9d8369172454128ac7a4b9cf7edb096abdfe47d7a57feaa3a09f` |
| Schema fields | version=1, title, description, milestones=[{criteria}] |

**Original description:** Dedicated Sepolia mock-token acceptance fixture: one milestone, goal/allocation 0.000001 mUSDC (1 raw), reviewer budget 20 mUSDC, fixed 48-hour review/retry, two accepted inactivity timeouts, each slash 10 mUSDC to Creator credit. No research delivery or reviewer decision is intended. Completed D2 remains historical evidence. Creator 0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce; Coordinator 0x7526bDd1F33f98fb30FA60eaeA404A2023713555; Registry 0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547; Reviewer 0x87Dd4D01056B295dEAe4396d8A7603175361A270.

**Original milestone criterion:** Observe the isolated two-attempt inactivity path and preserve exact receipts, review identities, collateral, compensation and independent escrow/budget refund accounting. This is an explicit mock-token acceptance fixture.

The description explicitly identifies the isolated mock-token acceptance fixture and prepared Creator, reviewer, Registry/Coordinator, one milestone, 1-raw allocation, 20 mUSDC budget, real 48h review/retry and two accepted inactivity timeouts. All original fields remain unchanged. Slug, actual deadline values and allocation integers are also retained explicitly in the ABI input below; no new metadata field was invented to carry local Markdown.

## 5. Metadata-only pin result

**PASS.** Exactly one production POST, metadata only, through the existing authenticated worker.

| Result | Value |
|---|---|
| Worker HTTP status | **201** |
| Observation time | **2026-10-08T21:59:37.117Z** (2026-10-09 04:59:37 UTC+7) |
| Returned metadata URI | `ipfs://bafkreifee53w2moatevyx5bdvlv2e2giicukxetkonrvkbruqkmm4uxima` |
| Returned CID | `bafkreifee53w2moatevyx5bdvlv2e2giicukxetkonrvkbruqkmm4uxima` |
| Returned hash / size | `0xfdf15277e366fc7ba5ee1f14f102876fdff94bead862dc465080da65f4a823cd` / **878** |
| Public file identifier | `01a11d87-6ed9-7b10-9c08-915cdd549f9e` |
| Public read URL | [Configured IPFS gateway](https://lime-active-goose-564.mypinata.cloud/ipfs/bafkreifee53w2moatevyx5bdvlv2e2giicukxetkonrvkbruqkmm4uxima) |
| Markdown uploads | **0** |

[Publication intent](evidence/phase3-d2m-fixture-gate1b-2026-10-09/publication-attempt.json), [actual safe worker response](evidence/phase3-d2m-fixture-gate1b-2026-10-09/pin-response.json), [publication check](evidence/phase3-d2m-fixture-gate1b-2026-10-09/publication-check.json). Existing upload access was used privately; its value was never printed, persisted in evidence or rotated. PINATA_JWT and Cloudflare/wallet credentials were not required locally or exposed. No worker/config/deployment change was made.

## 6. IPFS readback / integrity

**PASS**, configured public gateway HTTP **200**, at **2026-10-08T21:59:38.778Z**. Anonymous GET used no upload token, cookies or wallet; metadata is publicly readable.

[Readback checks](evidence/phase3-d2m-fixture-gate1b-2026-10-09/readback-check.json) and [saved exact public bytes](evidence/phase3-d2m-fixture-gate1b-2026-10-09/metadata-public-readback.json) prove:

- Actual body length **878** equals canonical/upload size.
- Full byte-for-byte comparison against the original file succeeds; no newline/order/text transformation occurred.
- JSON parses and current metadata schema validates; Keccak256 and SHA-256 match the original values in section4.
- Returned CID exactly equals independent CIDv1/raw construction: base32 of version1 (`0x01`), raw codec (`0x55`), SHA-256 multihash prefix (`0x12 0x20`) and the digest of those 878 bytes. The gateway bytes regenerate that same CID.

The actual CID equals the prepared raw-CID candidate; consequently even the prepared metadataURI did not change. No alternative gateway or republishing was needed. Pinning success alone was not substituted for public deterministic readback.

## 7. Create input

[Exact future input](evidence/phase3-d2m-fixture-gate1b-2026-10-09/create-input.json) and [unsigned calldata/interface check](evidence/phase3-d2m-fixture-gate1b-2026-10-09/unsigned-create-check.json). **Every input field equals the original plan**, including both deadlines; the verified publication returned the same URI. Calldata matches both frontend and compiled Registry ABI and round-trips through decode/encode.

Creator/msg.sender: `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce`. Assigned reviewer EOA for later proposal: `0x87Dd4D01056B295dEAe4396d8A7603175361A270`. Inner creation target: `0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547`. Inner native value: **0 wei**. ChainId: **11155111**. Function: **createProject(ProjectInput)**; selector `0x21571704`. Title/description belong to pinned metadata and are not extra ABI arguments.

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

| Business/config term | Exact prepared value |
|---|---|
| Goal / sole allocation | 1 / 1 raw = 0.000001 mUSDC; sum allocations=goal |
| Milestone count / index | 1 / 0 |
| Funding deadline | 1791581604 = 2026-10-10 04:33:24 UTC+7 |
| Initial submission deadline | 1791668004 = 2026-10-11 04:33:24 UTC+7 |
| ReviewPeriod / retryPeriod | 172800 / 172800 seconds = 48h / 48h |
| Escrow constructor reviewer | Coordinator `0x7526bDd1F33f98fb30FA60eaeA404A2023713555` |
| Later reviewer assignment | EOA `0x87Dd4D01056B295dEAe4396d8A7603175361A270` |
| Later registration budget | 20000000 raw = 20 mUSDC, 2×1 milestone×10 reward |
| Minimum stake / locked bond | 100000000 raw / 100000000 raw |
| Timeout slash / success reward on timeout | 10000000 raw / 0 raw |
| Total compensation after two accepted timeouts | 20000000 raw |
| Top-up before second acceptance | 10000000 raw, restoring principal90→100 |

Budget/stake/slash/assigned reviewer are later enrollment/review state, not extra creation ABI fields. Evidence files are future submissions. Creator/assigned reviewer/Coordinator roles remain distinct as required; no legacy reviewer or completed D2 was substituted. This gate does not execute any of the 18 core or two optional future transactions.

## 8. Live contract verification

Fresh [live contract check](evidence/phase3-d2m-fixture-gate1b-2026-10-09/live-contract-check.json) and [RPC transcript](evidence/phase3-d2m-fixture-gate1b-2026-10-09/rpc-transcript.json), pinned to block **11873016**.

| Contract | Configured live address | Code/runtime result |
|---|---|---|
| ProjectRegistry | `0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547` | Code exists; compiled runtime match PASS |
| ReviewCoordinator | `0x7526bDd1F33f98fb30FA60eaeA404A2023713555` | Code exists; compiled runtime match PASS |
| ReviewerStaking | `0xC13eE7952FcbBFf56B2538FF51e3c2fF2Df5B318` | Code exists; compiled runtime match PASS |
| MockUSDC | `0xB6e887c91aEE5bF543545ccdF2Df717844ECd609` | Code exists; compiled runtime match PASS |
| MilestoneEscrow | `0xbAbc80760486Bd170580Cedb21E36883d338ee43` | Code exists; compiled runtime match PASS |

MilestoneEscrow above is the existing D2 escrow used as a deployed implementation reference; the future fixture has not been created. Runtime comparison masks only compiler-listed immutableReferences; all other runtime bytes match. No broad bytecode stripping was used. Immutable/config binding getters separately verify Registry fundingToken, Coordinator registry/token/staking, and Staking token/coordinator. The deployed Registry runtime matches the compiled createProject implementation; unsigned ABI encoding independently matches the compiled artifact.

Policy hash: `0x32d45fdcb494c383545091d3033e080e43784da4d665edf7310dff2db4b3f6ac`. Live review/retry=172800, acceptance timeout/minimum remaining=86400, reward=10000000, minimum stake/bond=100000000, slash=10000000, withdrawal delay=172800, concurrency cap=4; token decimals=6. Creator token balance1890000000 and native2149895876925334068 wei; reviewer wallet10000000, native1059902466245044943 wei, principal/available100000000, locked/pending/active0, eligibletrue. Current effective remainingCapacity=1 (one available100 bond), distinct from configured cap4. Creator slash credit/reviewer reward credit0. Coordinator custody/liabilities0; Staking custody100000000 backs principal100000000 and slash credit0.

Registry projectCount remains **1**, completed D2 only. getProject(new P) reverted **UnknownProject**, proving the prepared Creator/slug namespace is unused at this block; new P differs from D2. [D2 preservation](evidence/phase3-d2m-fixture-gate1b-2026-10-09/d2-preservation.json) compares all observed D2 budget/milestone/project/credit fields and escrow token balance to the preparation: exact match; Completed3/Released5, budgetclosed available/reserved/refundable0, Creator credit0, escrow balance0.

[RPC safety](evidence/phase3-d2m-fixture-gate1b-2026-10-09/rpc-safety.json): only eth_chainId, getBlockByNumber, getCode, getBalance, eth_call and one eth_estimateGas. No wallet client, signing RPC, broadcast or state override. All chain effects of eth_call are ephemeral. Source preservation covers 335 implementation baseline files and all prior preparation/Gate1 files: **369 protected paths unchanged**. No implementation, worker configuration or prior audit evidence was edited.

## 9. Create simulation

**PASS**, exact published/readback-verified input, Creator account, configured Registry, native value0, pinned block **11873016**. [Simulation result and unsigned data](evidence/phase3-d2m-fixture-gate1b-2026-10-09/preflight.json); [run summary](evidence/phase3-d2m-fixture-gate1b-2026-10-09/preflight-run.txt).

- Direct Registry gas estimate: **14806061 units**. It is an estimate at this snapshot, not a fixed future fee or delegation-wrapper estimate.
- Returned projectId: `0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840`, matching the existing frontend helper's `keccak256(abi.encode(Creator,keccak256(UTF8(slug))))`.
- Returned prospective escrow: `0xebc61474A89301946C830dC016c228a406515bD9`. This is **conditional on Registry creation order**, allocated only during the ephemeral eth_call. Bind the actual address from a later successful receipt and Registry readback before any contribution approval.
- Slug unused; canonical metadata/criteria commitments valid; one allocation1 equals goal1; Coordinator constructor reviewer and later EOA roles correct; review/retry match enrollment policy. Funding deadline remains future at timestamp1791496824; submission deadline is strictly greater than funding deadline. Both prepared deadlines are unchanged.
- All 17 aggregate readiness checks PASS, including role funds/stake, zero old credits, backing, D2 preservation, current runtime/bindings, exact prepared input and canonical block hash.

Expected future Registry event: `ProjectCreated(bytes32 indexed projectId,address indexed creator,address indexed escrow,bytes32 slugHash,bytes32 metadataHash,string metadataURI)`, emitted by `0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547`. Expected projectId/Creator/metadata values are above; slugHash is `0xf5220454db35a3dc6a6d532f5482737872e8d01b4fe266c2900cb4061434e104`; escrow comes from the actual receipt. Creation establishes Funding/Pending with no enrollment/funding/evidence/review or token Transfer required. No event was actually emitted persistently here.

## 10. Future evidence-pinning timing

Retain the original attempt documents and hashes. Before future TX7 (after creation, registration, contribution and activation), publish the exact original attempt1 bytes through a separately established, authorized **file/evidence publication path**, then anonymously read back and compare bytes/hash/CID. Before retry TX13, do the same for attempt2. Do not claim a computed local CID is pinned. If actual publication returns a different valid codec CID, use its verified public URI; preserve the original byte hash and document the URI change explicitly.

The implemented escrow UI loads a UTF-8 original file, computes its Keccak256 with prepareEvidenceFile, and accepts a manually entered public evidence URI. The contract records nonzero hash and 1–256-byte URI; it does not fetch off-chain content. Existing Phase2 evidence verification similarly compares publicly served Markdown bytes to originals. There is **no generic evidence-file upload method exposed by the inspected project-metadata worker**. This gate neither invents that method nor selects/authorizes a different publisher; resolving actual public evidence availability belongs to the later submission gate and must precede a submitEvidence signature. It is not a dependency of the current creation input.

For both attempts, clock starts at evidence submission inclusion **S_i**, not acceptance: deadline **D_i=S_i+172800**. Record submission and acceptance receipts/block hashes/timestamps, EvidenceSubmitted and ReviewAccepted deadlines, Coordinator.getReview.snapshot.deadline and escrow.getMilestone.reviewDeadline; all must agree. Acceptance does not reset D_i. Earliest admissible timeout timestamp is **D_i+1**; use included chain timestamp strictly>D_i, never browser time. Accept promptly, within acceptBy and with at least24h remaining.

Timeout1 at Q1 creates retryDeadline=Q1+172800; submit attempt2 no later than that window while restoring reviewer principal to100 before its acceptance. Retry is a resubmission window, not another48h mandatory idle period. Two accepted timeouts require at least **96h+2s from S1**, plus transaction/operator/block latency, with 10 mUSDC slash/Creator credit each, total20, zero success reward and second-timeout Refundable. No submission, acceptance, deadline anchor or automated schedule was created in this gate.

## 11. Signing-gate checklist

Prepared only; do not capture or sign now. Proceed to a future creation signing gate only after separate fixture-creation authorization and fresh live preconditions.

- **PRE-TX:** production Creator `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce`, Sepolia11155111, exact slug/title/projectId; verified CID/URI/hash and 878 canonical bytes; goal/allocation1 raw, one milestone; funding/submission deadlines unchanged and still future/ordered; reviewPeriod/retryPeriod172800; Coordinator constructor reviewer and assigned EOA `0x87Dd4D01056B295dEAe4396d8A7603175361A270`; later budget20/stake100; current Registry/bindings/runtime, unused slug, gas/funds and exact unsigned calldata. Do not add registration/funding/evidence calls to the creation envelope.
- **METAMASK:** selected Creator, Sepolia, exact inner Registry target/function/args and native value0. Record actual outer transaction target as well. Prior accepted D2-L transactions used DelegationManager `0xdb9b1e94b5b69df7e401ddbede43491141047db3` redeemDelegations; if this future transaction uses that wrapper, verify authorization/delegator/delegate scope, execution count and decoded inner Registry call/value/calldata. Do not falsely require outer tx.to=Registry or accept extra executions. Refresh gas for the actual signing envelope. Never capture wallet secrets/unlock/password screens.
- **POST-TX:** future actual hash, successful canonical receipt/block/hash/timestamp; Registry-emitted ProjectCreated fields; expected projectId/Creator/metadata commitments; actual escrow; getProject/projectIdByEscrow, deployed escrow code and constructor getters. An unknown, pending or failed outcome stops dependent actions and requires reconciliation rather than blind retry.
- **POST-RELOAD:** project visible and metadata resolves to the same bytes/hash; all fields/roles/milestones/periods/deadlines persist; Funding/Pending and still unenrolled/unfunded/unsubmitted; no D2 escrow/review/budget mutation. Record independent chain evidence as well as user-visible screenshots.

Current deadline buffer is finite: creation must remain before **2026-10-10 04:33:24 UTC+7** and initial submission must satisfy its prepared deadline. If authorization arrives after the preparation is stale/expired, stop and explicitly reconcile parameters; do not silently extend them. The simulation address remains conditional until a real creation receipt. READY here is a preparation result, not execution authority or a guarantee of future state.

## 12. Final READY / BLOCKED decision

**READY — metadata-only Gate 1B.** Canonical bytes/schema/hash PASS; actual worker publication201 PASS; configured public gateway200 exact readback PASS; CID/hash integrity PASS; current code/bindings/policy and slug checks PASS; exact future creation simulation/gas PASS. Future milestone evidence remains category B, local and unpublished, with its later publication/readback obligation explicitly retained.

[Gate decision](evidence/phase3-d2m-fixture-gate1b-2026-10-09/gate-decision.json) lists **23 new documentation/evidence files**: this report plus 22 files under `docs/evidence/phase3-d2m-fixture-gate1b-2026-10-09/`. [Source preservation](evidence/phase3-d2m-fixture-gate1b-2026-10-09/source-preservation.json): original preparation/Gate1 and335 implementation baseline files unchanged. No commit/push, production deployment/configuration change, blockchain transaction, signature, completed-D2 mutation or start of the48h review clock.

**USER ACTION REQUIRED NOW: NONE.** Next step if READY is **separate authorization for D2-M fixture creation only**, followed by refreshed live signing checks. No permission or signature is requested in this task.

```text
PHASE 3 — D2-M FIXTURE GATE 1B

Previous blocker: Markdown future evidence was incorrectly required through a project-metadata-only endpoint.
Canonical metadata: PASS
Canonical bytes: 878
Canonical hash: 0xfdf15277e366fc7ba5ee1f14f102876fdff94bead862dc465080da65f4a823cd
Markdown evidence: FUTURE EVIDENCE — category B; local/unpublished, not required for creation.
Metadata pinning: PASS
CID: bafkreifee53w2moatevyx5bdvlv2e2giicukxetkonrvkbruqkmm4uxima
Public readback: PASS
Integrity: PASS
Slug available: YES (Sepolia block 11873016)
Create simulation: PASS
Expected gas: 14806061 units (direct Registry call)
Expected projectId: 0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840
Expected escrow: 0xebc61474A89301946C830dC016c228a406515bD9 (conditional on Registry creation order; ephemeral simulation only)
Overall: READY
USER ACTION REQUIRED NOW: NONE
Blockchain transactions: 0
Signatures: 0
Deployments: 0
Implementation changes: 0
Documentation/evidence changes: 23
NEXT STEP IF READY: Separate authorization for D2-M fixture creation.
Report: docs/PHASE3_D2M_FIXTURE_GATE1B_2026-10-09.md
```
