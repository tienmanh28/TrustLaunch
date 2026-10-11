# D2-M ATTEMPT #1 EVIDENCE GATE

> **Current final result: READY.** The manual-Pinata resolution and exact-byte public verification appended below supersede the historical BLOCKED gate. Step 1 was not performed and requires separate authorization.

**Overall: BLOCKED.** Local integrity and prepared-CID consistency PASS. Public pinning and exact-byte public readback are unverified, so no setup transaction is authorized by this gate. No submitEvidence call was made or prepared for signing.

Checked on 2026-10-09 at 05:56–05:57 UTC+7. Machine results: [initial verification](evidence/phase3-d2m-attempt1-evidence-gate-2026-10-09/verification.json), [additional gateway checks](evidence/phase3-d2m-attempt1-evidence-gate-2026-10-09/additional-gateways.json). Reproducible read-only scripts are retained in that evidence directory.

## Exact local bytes and prepared CID

Original file: [fixture-evidence-attempt1.md](evidence/phase3-d2m-preparation-2026-10-09/fixture-evidence-attempt1.md). Read as a binary buffer, without decoding, newline normalization or rewriting.

- Size: **278 bytes**.
- Keccak-256: `0x13c7525506a5d16023f2ac345ea13d913aaeb054ebdba836c0c12cb1c3b0ee84`, exactly the expected hash.
- SHA-256: `d532d24c40f8f12f7cd0d3da7c1f0143baf59b5aa79053ec855d69f1ec8d76fa`.
- Prepared URI: `ipfs://bafkreigvgljeyqhy6exxzugt3j6b6akdxl2zwwvhsbj6zbk5nhy6zdlw7i`.

Independent base32 decoding gives CID version 1, raw codec `0x55`, SHA-256 multihash code `0x12`, 32-byte digest. The embedded digest equals SHA-256 of the original file exactly. Therefore the prepared CID already addresses these exact bytes; this computation does **not** prove upload, pin retention or public availability. No replacement CID is needed to correct content addressing, and no new CID was obtained.

## Existing publication path

Inspected the [pinning handler](../frontend/src/pinning/handler.ts), [worker](../frontend/src/pinning/worker.ts), [deployment configuration](../frontend/cloudflare/pinning/wrangler.toml), [public metadata client](../frontend/src/blockchain/publicPinning.ts), [evidence byte loader](../frontend/src/blockchain/evidenceFile.ts) and [escrow UI](../frontend/src/pages/SepoliaEscrowPage/SepoliaEscrowPage.tsx).

The existing TrustLaunch Pinata worker's sole route `/v1/pins` requires project-metadata JSON and validates its schema before uploading. It cannot accept this Markdown. **No request was sent to that endpoint**, and the file was not wrapped, relabeled, embedded in JSON or otherwise transformed.

The evidence UI reads an original file, computes its hash, and requires a separately supplied publication URI. No dedicated evidence pinning endpoint or uploader was found in the project. The existing provider is Pinata, but its JWT is a deployed Worker secret, not an available local provider credential. Configuration-name inspection found only the upload-access token locally; that token authorizes the JSON-only worker and is not a Pinata credential. No secret values were printed, and no wallet key was read. No IPFS CLI is installed. Consequently no compatible, authenticated Markdown pinning mechanism was available in this session. No upload, repin, provider-account mutation or deployment occurred; pin status remains unknown.

## Public readback

Initial sandbox DNS failures were followed by permitted direct network checks. The recorded HTTP results below are actual external responses, not sandbox DNS failures.

| Public route | Result |
| --- | --- |
| Configured `lime-active-goose-564.mypinata.cloud` | HTTP 403 |
| `gateway.pinata.cloud`, ordinary and `?download=true` routes | 20s / 25s timeouts |
| `ipfs.io` | HTTP 429 |
| `dweb.link`, path and CID subdomain routes | HTTP 429 |
| `w3s.link`, path and CID subdomain routes | Redirect to dweb.link; HTTP 429 |
| `gateway.lighthouse.storage` | HTTP 402 |
| `ipfs.filebase.io` | 25s timeout |
| `ipfs.4everland.io` | 25s timeout |
| `cloudflare-ipfs.com` | DNS ENOTFOUND |

No HTTP 200 evidence body was retrieved. Error bodies do not equal the local file and were not treated as evidence content. These responses do not establish that the CID is absent or incorrectly addressed. They establish that public availability and byte equality could not be verified through the tested routes. Public pin/readback/integrity are FAIL for this gate because their required proof is missing, not because a successful evidence response was found corrupt.

## Preservation and next dependency

The original file was re-read and its exact bytes checked again after the gateway checks. Prepared evidence content, hash, URI, preparation plans, D2 and D2-M fixture artifacts remain unchanged. Only this report and a new audit-evidence directory were created. No RPC or wallet operation was performed.

To reopen this gate, the original 278 bytes must be available through a compatible raw-file pinning path and returned by at least one public gateway with exact byte equality and the expected Keccak-256. Preserve the prepared CID when possible. Any different provider-generated CID must be recorded and verified against the same bytes before further authorization. Do not authorize Step 1 or proceed to submitEvidence from this BLOCKED result.

## Required final summary

D2-M ATTEMPT #1 EVIDENCE GATE

Local hash: PASS  
Public pin: FAIL  
Public readback: FAIL  
Byte-for-byte integrity: FAIL (public comparison not established)

Final evidence URI: `ipfs://bafkreigvgljeyqhy6exxzugt3j6b6akdxl2zwwvhsbj6zbk5nhy6zdlw7i` (prepared; publication unverified)

Hash: `0x13c7525506a5d16023f2ac345ea13d913aaeb054ebdba836c0c12cb1c3b0ee84`

Overall: **BLOCKED**

USER ACTION REQUIRED NOW: **NONE**

Transactions: 0  
Signatures: 0  
Deployments: 0  
Implementation changes: 0

NEXT STEP IF READY: Authorize Step 1 — approve reviewer budget. **Not available while this gate is BLOCKED.**


## Final manual-Pinata resolution — 2026-10-09

**Overall: READY.** Historical failure notes and original machine outputs above are preserved. The user confirms manual upload of the original Markdown to Pinata PUBLIC files and reports the exact prepared CID returned by Pinata. This pin confirmation is user-provided; public availability and content integrity were independently verified below.

Verification started at **2026-10-09 06:05:19 UTC+7** (`2026-10-08T23:05:19.596Z`). [Final verification JSON](evidence/phase3-d2m-attempt1-evidence-gate-2026-10-09/final-verification.json) records the original bytes in hexadecimal, hashes, CID decoding, all gateway statuses and raw-response filenames. [Read-only verification script](evidence/phase3-d2m-attempt1-evidence-gate-2026-10-09/final-readback.mjs) reproduces the checks. The initial restricted-network DNS failures are separately preserved in [sandbox network attempt](evidence/phase3-d2m-attempt1-evidence-gate-2026-10-09/final-sandbox-network-attempt.json); the results below came from permitted direct network retrieval without authentication.

| Gateway (`/ipfs/<prepared CID>`) | HTTP | Bytes | Exact local-byte equality |
| --- | --- | --- | --- |
| `lime-active-goose-564.mypinata.cloud` | 200 | 278 | PASS |
| `gateway.pinata.cloud` | 200 | 278 | PASS |
| `ipfs.io` | 429 | 188 | Error response; excluded |
| `dweb.link` | 429 | 188 | Error response; excluded |
| `w3s.link` | 429 | 188 | Error response; excluded |
| `gateway.lighthouse.storage` | 402 | 17 | Error response; excluded |

The configured gateway and `gateway.pinata.cloud` both returned **278 bytes**, byte-for-byte identical to the original local file. Raw bodies are retained as `final-gateway-1-response.bin` and `final-gateway-2-response.bin` in the evidence directory. Independent gateway error bodies are also retained for audit and were not accepted as evidence. No normalization, Markdown transformation, JSON wrapping or UTF-8 rewriting was used.

- Local file exists, length **278 bytes**, local keccak256 **PASS**.
- Local and both successful public-body keccak256: `0x13c7525506a5d16023f2ac345ea13d913aaeb054ebdba836c0c12cb1c3b0ee84` (**PASS**, equals expected).
- Original SHA-256 and raw CID multihash digest: `d532d24c40f8f12f7cd0d3da7c1f0143baf59b5aa79053ec855d69f1ec8d76fa` (**PASS**). CID version 1, raw codec `0x55`, SHA-256 multihash `0x12`, digest length 32.
- CID remains `bafkreigvgljeyqhy6exxzugt3j6b6akdxl2zwwvhsbj6zbk5nhy6zdlw7i`.
- URI remains `ipfs://bafkreigvgljeyqhy6exxzugt3j6b6akdxl2zwwvhsbj6zbk5nhy6zdlw7i`.
- Original local bytes re-read after retrieval: unchanged. Saved successful response files also independently compared with original bytes after writing: PASS.

Fixture: `0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840`. No changes were made to the prepared evidence, CID, completed D2, fixture, contracts, frontend or indexer. Documentation and audit artifacts only were written. Blockchain transactions **0**, wallet signatures **0**, deployments **0**, implementation source changes **0**. USER ACTION REQUIRED NOW: **NONE**.

Next task, requiring separate authorization: **STEP 1 — Creator approves ReviewCoordinator `0x7526bDd1F33f98fb30FA60eaeA404A2023713555` for 20 mUSDC.** This verification task stops here; no setup transaction or signing request was performed.
