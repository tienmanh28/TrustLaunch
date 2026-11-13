# Recruiter demo guide

Allow about five minutes. Use the [public Portfolio demo](https://trustlaunch.pages.dev) or the local production preview in [README.md](./README.md#local-setup). The current production deployment (`daf71f6c-df99-4a89-a6f6-2c79e55eb29c`) is a manual deploy of `main` @ `32723fef` on 2026-11-13; see [current status](./PROJECT_STATUS.md) and [RELEASE_NOTES.md](./RELEASE_NOTES.md). No wallet, ETH, token or transaction is required.

## 1. Overview — `/`

Read the milestone-funding explanation, use navigation and switch themes. Demo Mode's simulated address/balance is not a real wallet connection or on-chain balance.

## 2. Browse — `/explore`

Open a simulated project and inspect its read-only description, illustrative amounts and milestones. Public Demo detail has no funding/voting/wallet controls. Catalog data and localStorage are simulations, not blockchain execution.

## Hash Commitment Lab — `/lab`

Change text or select a local file to compare Keccak-256 and SHA-256, inspect the one-bit avalanche example, and recompute the recorded D2 project ID and credential token ID. The expected values are dated public records with explorer links; the lab does not query the chain or access a wallet. The other five labs — Merkle (`?tool=merkle`), Signature/EIP-712 (`?tool=signature`), EVM Transaction (`?tool=evm`), PoW (`?tool=pow`) and PoS (`?tool=pos`) — are tabs in the same page and are published since 2026-11-13 (PR #16/#17). All are client-side simulations: no wallet, no RPC, no transaction. Their MVP criteria remain [PROPOSED](./docs/PHASE6_ACCEPTANCE_MATRIX.vi.md).

## 3. Historical walkthrough — `/demo/journey`

Follow Project B through funding, evidence, review, finalization and Creator withdrawal. Expand receipt details and inspect explorer links. Approval, finalization and withdrawal are separate transitions.

The journey is dated history, not current balances. Its refund example is explicitly hypothetical and did not occur in Project B. Released amounts are excluded from the refund pool; a full refund is not guaranteed.

## Inspect Sepolia without a wallet

Choose **“Xem dự án Sepolia · chỉ đọc”** from the journey, or open:

```text
/sepolia/projects/0xb99ca97d29de9f6bcff8096d4022536d88f58c47b9e503f5c1bd862e28977435?registry=legacy
```

| Identity | Expected value |
|---|---|
| Network | Ethereum Sepolia, chain ID 11155111 |
| Registry | `0xD41e0f22C003F6df0F6ff6A69b279A6d29dc2c3e` |
| Project B escrow | `0x4358D56F29aEDb5Ddb630669D830594E16d54F51` |
| Token | MockUSDC, 6 decimals; no monetary value |

This dedicated legacy view has no funding, review, payout or refund forms. It reads Registry identity and escrow getters through the public read-only transport at a common block. Its notice must identify a **live block** before describing the shown state as live. Expand **“Thông tin kỹ thuật”** to see full addresses, then compare identities with the [Registry manifest](./contracts/deployments/sepolia/registry-manifest.json) and the journey's explorer links.

If RPC fails, the view may show an integrity-pinned **historical snapshot** or an unavailable notice. Neither is current-state proof. Retry later; do not fabricate data, connect a wallet or transact to make the demo succeed.

Portfolio Public has no wallet connection controls or transaction navigation. Header, Sidebar, Footer, breadcrumbs and error recovery stay within its allowlist. Direct URLs to create/reviewer/dashboard/funding/claim pages render a blocked-page message without mounting the Full DApp page. The legacy view is limited to the exact Project B identity and `registry=legacy`; missing, active or duplicate Registry selectors are blocked.

Allowed routes: `/`, `/explore`, `/demo/journey`, `/lab`, read-only Demo information at `/projects/:projectId`, `/research`, `/research/:caseId`, the exact legacy Project B link above, and the Project B evidence viewer with its approved URI/hash. Other routes are blocked. Changing URL parameters or localStorage cannot activate Full DApp mode.

An already-authorized wallet does not change the presentation or trigger provider reads/prompts. The separate Full DApp artifact retains the original workflows for local regression, not this public walkthrough.

## 4. Technical review

Use [EVIDENCE_INDEX.md](./EVIDENCE_INDEX.md) for the retained release evidence and [current reconciliation](./docs/STATUS_RECONCILIATION_2026-11-12.vi.md) for later outcomes. Fixture tests are not actual Owner-wallet acceptance; one receipt does not establish all scenarios. Phase 1–2 have historical acceptance. Phase 3 revised scope is DONE with documented deviation; original scope is PARTIAL with G1/G7 BLOCKED. Phase 4 remains PARTIAL and its LIVE/recovery work is Owner-deferred. Phase 5 sandbox has 17 verified transactions and one Owner-approved skip. CredentialNFT is already deployed/minted; its mint UI belongs to the separate Full DApp/local workflow, not this public walkthrough.

## Safety

Do not connect a wallet, approve allowances, sign or broadcast during this demo. **PROD-REPUTATION-001 remains OPEN:** the reported MetaMask domain warning has no verified resolution. Do not disable wallet protection; this no-wallet walkthrough does not resolve it.

The recorded published scope is Portfolio Public. Full DApp remains a separate local regression artifact. Source access follows existing repository permissions; visibility is unchanged. A successful prior deployment does not establish current hosted availability or a fresh live-chain observation.

## Owner website walkthrough (`/owner/`)

Open **https://trustlaunch.pages.dev/owner/** (also reachable from `/features`). This is the read-only review experience: you may connect a wallet **only if you choose to** (Connect), but it can read the chain/account and nothing else — signing, sending and minting are refused by the transaction runner and the wallet transport. You do not need a wallet for anything below. Do not approve, sign or send anything; **PROD-REPUTATION-001 stays OPEN** and wallet protections must not be bypassed.

Every label below is exact: **LIVE ON-CHAIN** (exists on Sepolia, not changed by the site), **SEPOLIA READ-ONLY** (live or pinned Sepolia data), **DEMO / SIMULATION** (browser-local, simulated hashes/balances), **RESTRICTED** (implemented but not exposed).

| Step | Open | Label | What to check |
|---|---|---|---|
| 1 | `/owner/features` | — | Feature index; each link reaches the reviewed route and the reload keeps the same path. |
| 2 | `/owner/explore` → open a project | DEMO / SIMULATION | Create a project (`/owner/create`), fund it, submit proof, terminate/refund; state survives direct navigation and refresh. Amounts/hashes are simulated. |
| 3 | `/owner/dashboard`, `/owner/founder/projects/demo-1`, `/owner/activity` | DEMO / SIMULATION | Investor/founder views of the Demo state. |
| 4 | `/owner/sepolia`, `/owner/sepolia/projects`, `/owner/sepolia/projects/:projectId`, `/owner/sepolia/reviewer`, `/owner/sepolia/dashboard` | SEPOLIA READ-ONLY | Live Registry/escrow/reviewer reads (or an integrity-pinned snapshot clearly labelled historical when RPC fails). Write buttons are locked. |
| 5 | `/owner/credentials` | SEPOLIA READ-ONLY (contract is LIVE ON-CHAIN) | Look up the D2 credential: NFT `0xF4AC81A27e1112130D11d332b80D065742deC9a5`; expect owner = creator, locked, inline metadata, verified at one finalized block. Invalid input or RPC failure never shows "verified". |
| 6 | `/owner/vesting`, `/owner/governance`, `/owner/governance/proposals` | DEMO / SIMULATION | Fixture data and unsigned payload previews (proposal/vote/queue/execute, claim). Nothing is signed or sent. |
| 7 | `/owner/phase5` | SEPOLIA READ-ONLY (historical) | The accepted Phase 5 run: 17 verified transactions + 1 Owner-approved skip; dated evidence, not current state. |
| 8 | `/owner/challenges` | DEMO / SIMULATION | Phase 4 offline workbench. Phase 4 stays PARTIAL; this is not live acceptance. |
| 9 | `/owner/lab`, `/lab?tool=pos` … | DEMO / SIMULATION | Run the six labs (e.g. PoS: Start, Pause once enabled, Resume, Cancel). |
| 10 | `/research`, `/research/demo` | DEMO / SIMULATION | Cited cases and DemoEconomics with stated assumptions. |

RESTRICTED (not on the site): real funding/refund/withdrawal, reviewer staking writes, vesting/governance writes, CredentialNFT mint, Phase 4 LIVE scenarios, deploy/pinning/indexer tools.

Automated equivalents: `TRUSTLAUNCH_PUBLICATION_URL=https://trustlaunch.pages.dev bun run test:publication-browser` and `bun run verify:deeplinks-live https://trustlaunch.pages.dev` (from `frontend/`).
