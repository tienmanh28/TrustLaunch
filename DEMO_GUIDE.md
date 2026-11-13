# Recruiter demo guide

Allow about ten minutes. Open **https://trustlaunch.pages.dev** in any browser. No wallet, ETH, token or transaction is required, and the website never asks you to sign anything. The current deployment and source revision are recorded in [RELEASE_NOTES.md](./RELEASE_NOTES.md); see also [current status](./PROJECT_STATUS.md).

## Website walkthrough

The whole site is one interface: a sidebar grouped into **Interactive Demo**, **Sepolia Read-only**, **Research Labs** and **Tìm hiểu TrustLaunch**, a header that shows the current mode, and a notice on every page naming its data source. Old `/owner/...` links still work and open the same pages.

Every feature carries one exact label: **DEMO / SIMULATION** (browser-local; MockUSDC Demo has no value and Demo balances are not on-chain balances), **SEPOLIA READ-ONLY** (live or integrity-pinned Sepolia data, clearly marked when historical), **RESTRICTED** (implemented but locked on the website). **LIVE ON-CHAIN** is not assigned to any website feature: the contracts and transactions exist on Sepolia, but real transactions are only sent from the local Full DApp by the Owner.

| Step | Open | Label | What to check |
|---|---|---|---|
| 1 | `/` | — | **Khám phá và thử các tính năng**: feature cards with icons and labels, the classification legend and the RESTRICTED list. |
| 2 | `/about` | — | What TrustLaunch solves: milestone funding, evidence, reviewers, escrow, refunds and what the blockchain contributes. |
| 3 | `/explore` → open a project; `/create` | DEMO / SIMULATION | Create a project, fund it, submit proof in Founder Portal, terminate and claim the refund in `/dashboard`. State survives refresh. Amounts and hashes are simulated. |
| 4 | `/dashboard`, `/activity` | DEMO / SIMULATION | Investor portfolio, votes, refunds and the Demo activity log. |
| 5 | `/vesting`, `/governance` | DEMO / SIMULATION | Fixture data and unsigned previews of claim, propose, vote, queue and execute. Nothing is signed or sent. |
| 6 | `/challenges` | DEMO / SIMULATION | Phase 4 offline workbench. Phase 4 stays PARTIAL; this is not live acceptance. |
| 7 | `/sepolia/projects`, a project, `/sepolia/reviewer`, `/sepolia/dashboard` | SEPOLIA READ-ONLY | Live Registry/escrow/reviewer reads, or a pinned snapshot labelled historical when RPC fails. Write buttons are locked. The dashboard reads an account only if you choose Connect. |
| 8 | `/credentials` | SEPOLIA READ-ONLY | Verify the D2 credential on NFT `0xF4AC81A27e1112130D11d332b80D065742deC9a5`: owner = creator, locked, inline metadata, one finalized block. Invalid input or RPC failure never shows "verified". |
| 9 | `/demo/journey`, `/phase5` | SEPOLIA READ-ONLY (historical) | Project B's real lifecycle with receipts; the accepted Phase 5 run (17 verified transactions + 1 Owner-approved skip). Dated evidence, not current state. |
| 10 | `/lab` and its tabs; `/research` | DEMO / SIMULATION | Six labs (Hash, Merkle, EIP-712, EVM, PoW, PoS) and cited research cases. |
| 11 | `/docs` | — | Contract architecture with Sepolia addresses, the website's security boundary and known limitations. |
| 12 | `/sepolia/create` | RESTRICTED | Explains that on-chain project creation is locked and links to the Demo form. |

RESTRICTED (not on the website): real funding/refund/withdrawal, reviewer staking and review writes, vesting/governance writes, CredentialNFT mint, Phase 4 LIVE scenarios, deploy/pinning/indexer tools.

### Research Labs — `/lab`

Change text or select a local file to compare Keccak-256 and SHA-256, inspect the one-bit avalanche example, and recompute the recorded D2 project ID and credential token ID. The expected values are dated public records with explorer links; the lab does not query the chain or access a wallet. The other five labs — Merkle (`?tool=merkle`), Signature/EIP-712 (`?tool=signature`), EVM Transaction (`?tool=evm`), PoW (`?tool=pow`) and PoS (`?tool=pos`) — are tabs in the same page and are published since 2026-11-13 (PR #16/#17). All are client-side simulations: no wallet, no RPC, no transaction. Their MVP criteria remain [PROPOSED](./docs/PHASE6_ACCEPTANCE_MATRIX.vi.md).

### Historical walkthrough — `/demo/journey`

Follow Project B through funding, evidence, review, finalization and Creator withdrawal. Expand receipt details and inspect explorer links. Approval, finalization and withdrawal are separate transitions. The journey is dated history, not current balances. Its refund example is explicitly hypothetical and did not occur in Project B. Released amounts are excluded from the refund pool; a full refund is not guaranteed.

### Inspect legacy Project B without a wallet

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

The legacy view is limited to the exact Project B identity and `registry=legacy`.

## Technical review

Use [EVIDENCE_INDEX.md](./EVIDENCE_INDEX.md) for the retained release evidence and [current reconciliation](./docs/STATUS_RECONCILIATION_2026-11-12.vi.md) for later outcomes. Fixture tests are not actual Owner-wallet acceptance; one receipt does not establish all scenarios. Phase 1–2 have historical acceptance. Phase 3 revised scope is DONE with documented deviation; original scope is PARTIAL with G1/G7 BLOCKED. Phase 4 remains PARTIAL and its LIVE/recovery work is Owner-deferred. Phase 5 sandbox has 17 verified transactions and one Owner-approved skip. CredentialNFT is already deployed/minted; its mint UI belongs to the separate Full DApp/local workflow, not this public walkthrough.

## Safety

You do not need a wallet. If you connect one anyway, the website can read only the chain ID and account: signing, sending, permission requests and minting are refused in the wallet transport and in the transaction runner. An already-authorized wallet is never contacted until you click Connect. **PROD-REPUTATION-001 remains OPEN:** a reported MetaMask warning for this domain has no verified resolution. Do not disable wallet protection.

Full DApp remains a separate local regression artifact and is not published. Source access follows existing repository permissions; visibility is unchanged. A successful prior deployment does not establish current hosted availability or a fresh live-chain observation.

Automated equivalents (from `frontend/`): `TRUSTLAUNCH_PUBLICATION_URL=https://trustlaunch.pages.dev bun run test:publication-browser` and `bun run verify:deeplinks-live https://trustlaunch.pages.dev`.
