# IPFS evidence retrieval root cause — 2026-10-10

Worktree: `/home/tienm/blockchain/TrustLaunch-worktrees/ui-recovery`; branch: `recovery/ui-rc-20261010`; baseline: `95a89f3`. Read-only investigation and local frontend changes. No production deployment.

## 1. Authoritative evidence identity

The user explicitly superseded the manually transcribed URI. All final network and browser acceptance checks use the value read directly from the specified canonical D2 project. D2-M is a separate project and is not used as the final acceptance source.

- Project: `0x5f738245f07113f5646582c9f56386390176bb6a7512b70395c5e0a05810be38`.
- Recorded URI, byte-for-byte: `ipfs://bafkreifrjgirh7rkoqbctsxb3i7ulriryg2kmlugydthjh2hixq72uak2a`.
- Parsed CID, byte-for-byte: `bafkreifrjgirh7rkoqbctsxb3i7ulriryg2kmlugydthjh2hixq72uak2a`.
- Source: Sepolia registry `0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547`, `getProject(projectId)` → escrow `0xbAbc80760486Bd170580Cedb21E36883d338ee43`, then escrow `getMilestone(0)`, both pinned to block **11883784** using `https://ethereum-sepolia-rpc.publicnode.com`.
- Read time: `2026-10-10T09:58:17.766Z`; chain ID `11155111`; milestone state `5`.
- Recorded evidence hash: `0xc988b14672cd380f07f0c853bfbff24ef7a9f1f3d66f68f56ff11f463ba28b94`.
- CID validity: **canonical/valid**. Base32 round-trip equals the recorded string exactly. Decoded framing `[1,85,18,32]` means CIDv1, raw codec, sha2-256, 32-byte digest. Digest `b1499113fe2a740229cae1da3f45c511c1b4a62e86c0e6749f4745e1fd500ad0` matches SHA-256 of the retrieved 867 bytes. Their Keccak-256 independently matches the recorded evidence hash.

The chain record and reproducible read-only collector are in [canonical-d2-chain-record.json](ipfs-evidence-retrieval-2026-10-10/canonical-d2-chain-record.json) and [read-canonical-d2.cjs](ipfs-evidence-retrieval-2026-10-10/read-canonical-d2.cjs). No CID was guessed, repaired, or written back.

## 2. Original ipfs.io failure

The same canonical CID fails at `https://ipfs.io/ipfs/<CID>`: curl exits 7 before any HTTP response; Node reports `fetch failed`; Chromium reports failed fetch/connection refusal. This is gateway connectivity from this environment. It is not evidence absence or hash mismatch. No claim is made about worldwide ipfs.io availability.

## 3. Root cause

The old shared resource-link converter and reviewer converter hard-coded ipfs.io. Evidence Viewer consumed that same single URL, so an unreachable host broke both preview and raw navigation with no alternative transport. The manually copied URI also differed from the recorded source; it has been superseded and is not the basis of this diagnosis. The recorded CID itself is valid and retrievable.

## 4–5. Browser versus CLI and gateway availability

| Gateway | curl | Node | Browser | Interpretation |
|---|---|---|---|---|
| Pinata | 200 | 200, 867 bytes, matching hashes | 200, 867 bytes | Successful primary |
| Filebase | Initially 504; subsequent 200 | Initially 504 | Initially 504; subsequent 200, real preview and raw tab | Transient gateway availability; successful secondary after warming |
| 4everland | Timeout, no response in 12–15 seconds | Timeout | Timeout | Configurable best-effort public fallback, not guaranteed available |
| ipfs.io | TCP connection failure, exit 7 | Fetch failure | Fetch/connection failure | Last candidate only |
| dweb.link / w3s.link | 429 service-worker migration response; w3s redirects | Not selected | Not selected | Recognized legacy addresses, not default fallback |
| Lighthouse | 402 Payment required | Not selected | Not selected | Not a suitable default public fallback here |

Saved [canonical probes](ipfs-evidence-retrieval-2026-10-10/canonical-gateway-probes.json) record the initial results, including Filebase's 504. [Subsequent probes](ipfs-evidence-retrieval-2026-10-10/alternative-gateway-probes.json) and browser acceptance record later Filebase success. HTTP status bodies are diagnostics, never treated as evidence. No authentication, challenge cookies, or secrets are stored in these artifacts.

## 6–9. Resolver, priority, timeout and fallback

`frontend/src/utils/ipfs.ts` centralizes identity parsing, CID framing validation, known gateway normalization, safe path handling, candidate ordering and bounded successful transport hints. Both preview and raw actions use it. Original metadata and expected evidence hashes remain unchanged.

Default order: **Pinata → Filebase → 4everland → ipfs.io**. Public read-only overrides are documented in `.env.example`: `VITE_IPFS_PRIMARY_GATEWAY`, `VITE_IPFS_SECONDARY_GATEWAY`, `VITE_IPFS_FALLBACK_GATEWAY`, `VITE_IPFS_TIMEOUT_MS`. No upload credentials are introduced. Gateways must be public HTTPS `/ipfs/` bases without credentials or query/fragment.

Each attempt receives its own AbortController and 8-second timeout, including body reading; configuration is clamped to 1–30 seconds. Four default attempts have a 32-second maximum sequence budget, aside from event-loop scheduling. A timed-out controller is never reused. HTTP failures, connection failures, timeouts and mismatched redirect identities advance deterministically to the next candidate. All failures produce a readable error and fresh retry. Route changes, retries and unmount cancel stale work and prevent stale results.

Successful gateway selection is a bounded 64-entry session hint containing transport URLs only. Retry always fetches fresh bytes from primary; there is no evidence byte cache. Diagnostics retain candidate URL, status, duration and failure kind; detailed UI diagnostics are development-only. A fetch TypeError is classified as network, without pretending the browser can reliably distinguish CORS from connectivity.

## 10–12. CORS, same-origin decision and SSRF

No browser-only CORS failure is proven for this canonical CID: Pinata and subsequently Filebase succeed in actual Chromium fetches from localhost, as well as CLI retrieval. ipfs.io fails before HTTP in curl as well. Therefore a same-origin Worker/proxy is **not required by the observed failure**, and none is added or deployed.

No server endpoint accepts arbitrary URLs, so SSRF/open-proxy exposure is not applicable. Browser requests omit credentials, send no authorization headers, and use no-referrer. Configured gateway bases reject private IP literals/local hosts, credentials and unsafe protocols. IPFS input rejects malformed/noncanonical CID encoding, traversal, encoded separators, query/fragment injection and overlong paths. Gateway redirects must preserve the exact CID/path on recognized hosts. Ordinary existing credential-free HTTPS evidence remains supported by the browser-only viewer.

These checks do not claim to sandbox DNS for arbitrary administrator-configured gateway domains; no server-side URL fetch exists.

## 13–14. Size, types, bytes and raw action

Preview permits `text/plain`, `text/markdown`, `application/json`, valid UTF-8, and at most **1,000,000 bytes**. Both announced and streamed size are checked. HTML and unsupported binaries are never rendered as active content. JSON validation does not reformat source. BOM, CRLF and all bytes are retained for Keccak hashing. Hash mismatches remain visibly unverified and do not alter the reference hash.

Unsupported/oversized content retains the responding gateway for explicit raw navigation. The raw source is a native external anchor with noopener/noreferrer. A normal cold click opens a tab during the user gesture, probes the same bounded candidates, and navigates to the selected gateway with the same CID/path. A known successful selection navigates directly. Modifier clicks retain native behavior; popup-blocked clicks retain the anchor. Exhausted cold retrieval closes the provisional tab and displays an error; unmount cancels pending work. No silent unrelated redirect occurs.

## 15. Acceptance and regression

Real Chromium checks use the exact recorded D2 CID, real remote evidence bytes and the recorded hash at **375 / 768 / 1440**. Network routing deliberately blocks primary for fallback testing; secondary content is not mocked. Acceptance verifies natural primary success, retry after controlled network failure, real secondary fallback, raw link physical clicks/new-tab content, exact URI/hash preservation, readable error state, no horizontal overflow and no viewer page errors. A separate cold raw click is performed before the preview establishes a transport hint and opens the real Filebase source successfully.

Files: [browser acceptance](ipfs-evidence-retrieval-2026-10-10/browser-acceptance.json), [cold raw acceptance](ipfs-evidence-retrieval-2026-10-10/browser-cold-raw.json), reproducible scripts and three screenshots in the same directory. Earlier transient Filebase failures are retained in probe results; passing acceptance was rerun after a real 200 was observed.

Focused tests: **62 passed**. Full frontend tests: **662 passed across 67 files**. TypeScript/lint (`tsc --noEmit`): PASS. Production build: PASS. `git diff --check`: PASS.

The focused matrix covers primary success, secondary/third fallback, 404/429/500, timeout, network failure, all failures, retry, cancellation/stale work, malformed CID/URI, exact CID/path preservation and gateway normalization, plain/markdown/JSON, unsupported MIME, announced/streamed oversize, UTF-8 and original bytes/hash, raw URL generation, cold/warm external action, injection rejection, no credentials, redirect identity, canonical D2 identity and unsafe configuration. Worker tests: NOT APPLICABLE.

## 16. External limits and safety boundary

Public gateways can be rate-limited, fail while locating blocks, or become unreachable; deterministic fallback cannot guarantee content availability when all configured transports fail. Filebase demonstrated this explicitly. 4everland timed out here; ipfs.io remains unreachable here. Gateway choice is configurable without changing canonical evidence identity. Browser CORS remains a possible future failure, but is not diagnosed from a generic fetch error.

Contracts, indexer semantics, submission semantics, reviewer decisions, wallet/session behavior, project/milestone state machines, financial calculations and D2-M are unchanged. This task made **0 transactions, 0 wallet signatures, 0 pushes, 0 deployments**. Only reviewer link presentation delegates to the shared resolver. Environment example changes document public frontend read transport only.

References: IPFS [gateway concepts](https://docs.ipfs.tech/concepts/ipfs-gateway/) and [web addressing](https://docs.ipfs.tech/how-to/address-ipfs-on-web/). Availability conclusions above come from the saved direct measurements, not documentation promises.

## Final matrix

| Check | Result |
|---|---|
| Exact failing evidence | Canonical D2 URI above; PASS |
| Canonical CID valid | PASS; independently decoded and digest checked |
| Successful gateway | Pinata; Filebase subsequently |
| ipfs.io | Unreachable from this environment |
| Browser / CLI fetch | PASS / PASS |
| CORS issue | NO proven browser-only failure |
| Same-origin required | NO, based on measured successful browser fetches |
| Centralized resolver / fallback / timeout / retry | PASS / PASS / PASS / PASS |
| Raw source / same CID | PASS / PASS |
| Unsupported type / size safety | PASS / PASS |
| SSRF/open proxy | NOT APPLICABLE; no server proxy |
| Focused / full tests | 62 PASS / 662 PASS |
| Worker/server tests | NOT APPLICABLE |
| TypeScript / lint / build | PASS / PASS / PASS |
| 375 / 768 / 1440 | PASS / PASS / PASS |
| Contracts / indexer / evidence / wallet semantics changed | NO / NO / NO / NO |
| D2-M mutated | NO |
| Transactions / signatures / pushes / deployments | 0 / 0 / 0 / 0 |
| Commit | One local commit; see git log for this report's commit |
