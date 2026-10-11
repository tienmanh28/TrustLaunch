# TRUSTLAUNCH — D2-M ATTEMPT #2 EVIDENCE

Overall: **PASS — evidence2 published, exact-byte verified, submitted and independently verified**. The completed checkpoint below supersedes the preserved initial publication-gate failure.

Source: [original canonical attempt2 Markdown](evidence/phase3-d2m-preparation-2026-10-09/fixture-evidence-attempt2.md), explicitly selected by the existing attempt2 preparation document. Preserved original binary bytes, UTF-8/LF/final newline; length **278**. MIME **text/markdown; charset=utf-8**. Exact bytes retained as hex in [readback evidence](evidence/phase3-d2m-attempt2-evidence-2026-10-11/readback.json).

Protocol Keccak-256: `0x9a5e3bf15b32d3208cc34b3a6b738457eb033d289c3041af9c6150519c4e9d97`.

SHA-256: `f031a1e65aec0e21475c53e2351ab8caa9010ee625f5139dda7208fc307bc84e`.

Prepared CID: `bafkreihqggq6mwxmbyquoxct4i2rvogkveaq5zrf6ujz3wtsbd6da66ijy`. Intended URI: `ipfs://bafkreihqggq6mwxmbyquoxct4i2rvogkveaq5zrf6ujz3wtsbd6da66ijy`. Independent decoding verifies CIDv1/raw/SHA256 header and embedded digest equal local SHA256. This validates content addressing, not publication or pin retention. Original re-read after gateway retrieval matched; bytes and hash differ from attempt1.

## Publication and readback

Existing TrustLaunch Cloudflare `/v1/pins` handler accepts application/json, then verifies project-metadata schema. It cannot accept this canonical Markdown. No upload was sent to the incompatible endpoint, no transformation was applied and no worker change or deployment was made. Prior accepted evidence1 publication used manual Pinata PUBLIC file upload; the user was asked to use that same workflow for unchanged evidence2 and return its CID. No publication receipt or returned CID has yet been received. No secret was accessed or exposed in this task.

Checks completed at 2026-10-11 06:59:51.914 +07:

| Gateway | Actual outcome | Exact source-byte match |
| --- | --- | --- |
| `https://lime-active-goose-564.mypinata.cloud/ipfs/bafkreihqggq6mwxmbyquoxct4i2rvogkveaq5zrf6ujz3wtsbd6da66ijy` | HTTP403;161-byte error response | NO; error body excluded |
| `https://gateway.pinata.cloud/ipfs/bafkreihqggq6mwxmbyquoxct4i2rvogkveaq5zrf6ujz3wtsbd6da66ijy` | 20-second timeout | Not established |

Pin: **FAIL / unverified**. Public readback: **FAIL**. Public byte-for-byte match: **FAIL / not established**. These observations do not prove the CID absent or incorrectly addressed. They fail the required evidence gate because no successful public body matching source was retrieved.

## Fresh accepted chain checkpoint

Fresh independent top-up verification remains PASS: chain11155111, principal/available100 mUSDC, wallet0, allowance0, locked0, active0, Creator compensation10, reviewer reward0, milestoneRejected/count1, projectActive, attempt1TimedOut, no open proposal/review. Staking custody110 backs principal100 +slash credit10. Retry eligibleYES; current **retry submission window** ends1791847764 =2026-10-13 06:29:24 +07 inclusive. Full fresh block/hash/time and state are in [current checkpoint](evidence/phase3-d2m-attempt2-evidence-2026-10-11/current-checkpoint.json).

Creator verified from live Coordinator project: `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce`. Project `0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840`, escrow `0xebc61474A89301946C830dC016c228a406515bD9`, milestone0.

Submission simulation/gas estimate: **NOT RUN**, because the required publication/readback gate is incomplete. Future exact call: Creator→escrow `submitEvidence(0,H2,verifiedURI2)`, zero native value. Use actual uploader CID after byte verification; do not assume it must use the raw codec.

Evidence2 tx: **NONE**. Receipt/events/block/inclusion timestamp: **NOT RUN**. Authoritative attempt2 review deadline: **NOT CREATED**. Contract semantics assign reviewDeadline = successful evidence2 inclusion timestamp +reviewPeriod172800; retryDeadline resets0. The current retry submission window deadline above is distinct from that future review deadline. After submission read the stored reviewDeadline and EvidenceSubmitted attempt2 event, rather than reporting the old retry window as timeout2 deadline.

Post-submission invariants: **NOT VERIFIED**, because evidence2 has not been submitted. Current state remains the accepted top-up checkpoint. No payout, refund, additional slash/reward, review2 assignment/lock or project terminalization was caused by this task. Historical assignment for settled attempt1 remains stored; no attempt2 reviewer is assigned.

Transactions submitted **0**. Contracts/frontend/indexer changed **NO**. No evidence bytes changed. No proposal, acceptance, collateral lock or timeout2 performed.

Required next dependency: upload the linked unchanged Markdown through Pinata PUBLIC files and return CID. Require configured-gateway HTTP success, exact278-byte equality, hashes and CID validation before Creator simulation or submission. Then execute exactly one authorized evidence2 transaction, verify receipt and stored deadline, and stop before Reviewer B proposal.

Evidence: [byte identity and gateway results](evidence/phase3-d2m-attempt2-evidence-2026-10-11/readback.json), [reproducible read-only checker](evidence/phase3-d2m-attempt2-evidence-2026-10-11/readback.mjs). **STOP pending publication/readback.**


## Completed publication and submission — final PASS

User returned Pinata CID `bafkreihqggq6mwxmbyquoxct4i2rvogkveaq5zrf6ujz3wtsbd6da66ijy`, matching the prepared raw CID. Publication is user-confirmed; no automated upload was claimed. Independent retrieval at2026-10-11 07:00:43.970 +07 verified both configured `lime-active-goose-564.mypinata.cloud` and `gateway.pinata.cloud` HTTP200, exactly278 bytes, binary equality to original source, expected Keccak and unchanged local bytes. Configured gateway content type text/markdown. CID header and SHA256 digest independently validated. Pin/publicationPASS; public readbackPASS; byte matchPASS. Source is distinct from attempt1.

Submission preflight block11887988, timestamp1791676884 =2026-10-11 07:01:24 +07. Live Creator and escrow/Coordinator/token/Registry bindings verified; escrow runtime matched artifact outside compiler-declared immutable positions. Retry was valid, projectActive, milestoneRejected/count1, principal100/unlocked/active0, compensation10, no open proposal/review. Creator local signer address matched the immutable Creator; no signing secret printed or saved. Chain11155111 and nonce checked, simulationPASS, gas estimate **106136**; fees/funds checked. Volatile state refreshed immediately before signing.

Exact call: Creator `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce` → escrow `0xebc61474A89301946C830dC016c228a406515bD9`, `submitEvidence(0,0x9a5e3bf15b32d3208cc34b3a6b738457eb033d289c3041af9c6150519c4e9d97,"ipfs://bafkreihqggq6mwxmbyquoxct4i2rvogkveaq5zrf6ujz3wtsbd6da66ijy")`, native value0.

Transaction **`0xabad8c33d22fd8f2b13db271686348956e9dd239dfcd0e4a11c3fd9530e163ac`**. One signing/broadcast attempt; successful receipt after2 confirmations. Inclusion block **11887989**, timestamp **1791676896 =2026-10-11 07:01:36 +07**, gas **105136**. Mined sender, target, exact input, value and chainId verified; canonical inclusion and fresh state block hashes rechecked.

Only receipt event: escrow `EvidenceSubmitted`, milestone0, **attempt2**, canonical H2/URI2, reviewDeadline **1791849696**. Stored milestone reviewDeadline matches this event and actual inclusion timestamp+172800.

**Authoritative attempt2 review/timeout deadline: 2026-10-13 07:01:36 +07 (2026-10-13 00:01:36 UTC),1791849696.** This is the new reviewDeadline, not the old retry submission window. The old retryDeadline is now0. A future accepted timeout2 requires chain timestamp strictly greater than1791849696; no timeout or review acceptance occurred here.

Fresh post-state: milestoneSubmitted (2), rejectionCount1, projectActive (1), evidenceH2/URI2 stored, reviewer principal/available100 mUSDC, wallet0, locked0, active reviews0, Creator compensation10, reviewer reward0, open proposal/review0 and proposalNonce unchanged. Creator release/payout/refund counters0; all token balances unchanged from pre-inclusion state.

All invariant checks PASS: distinct evidence, one evidence submission event, rejection count unchanged, project nonterminal, no reviewer2 assignment, collateral lock, reward, payout, refund or extra slash. Protocol getter `reviewer` on escrow remains the fixed Coordinator binding and must not be confused with an assigned Reviewer B. The historical settled attempt1 reviewer remains stored; no attempt2 assignment exists.

Transactions **1**, D2-M mutation **ONLY EXPECTED EVIDENCE #2 SUBMISSION**. Contracts/indexer/frontend changedNO. No proposal2, acceptance2, lock or timeout2 was performed.

Evidence: [public byte verification](evidence/phase3-d2m-attempt2-evidence-2026-10-11/readback.json), [submission preflight](evidence/phase3-d2m-attempt2-evidence-2026-10-11/submission-preflight.json), [receipt](evidence/phase3-d2m-attempt2-evidence-2026-10-11/receipt.json), [mined transaction](evidence/phase3-d2m-attempt2-evidence-2026-10-11/transaction.json), [decoded event](evidence/phase3-d2m-attempt2-evidence-2026-10-11/events.json), [before/after/fresh chain state](evidence/phase3-d2m-attempt2-evidence-2026-10-11/post-state.json), [invariant verification](evidence/phase3-d2m-attempt2-evidence-2026-10-11/verification.json), [guarded submission/verification script](evidence/phase3-d2m-attempt2-evidence-2026-10-11/submit.mjs).

**NEXT IF PASS: Propose Reviewer B for attempt2, then stop before acceptReview. STOP.**
