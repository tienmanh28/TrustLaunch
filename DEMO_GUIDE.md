# Demo guide

Two minutes are enough for the main idea, ten for everything. Open **https://trustlaunch.pages.dev** in any browser. You need no wallet, ETH or token, and the website never asks you to sign anything. The interface is in Vietnamese. See also [current status](./PROJECT_STATUS.md) and [release notes](./RELEASE_NOTES.md).

## Two-minute walkthrough

1. **Pick a role.** The first screen asks "Hôm nay bạn muốn làm gì?" (What do you want to do today?). Choose **Tạo dự án** (create a project), **Góp vốn** (back a project) or **Thẩm định dự án** (review a project).
2. **Follow the card.** Each step shows one task, the reason, how many signatures a real wallet would ask for, the deadline, the risk, and one main button. The box "Tiền đang ở đâu?" shows where the money is after every step.
   Where a step asks for text, **Điền sẵn ví dụ** (fill in an example) writes it for you, and you can still edit it. The whole story can be played with clicks alone.
3. **Change roles.** The same simulated project continues from the other side: create it, fund it, then review its evidence.
4. **Try the unhappy path.** As the reviewer, reject the evidence twice, or let a deadline pass. The project fails and the backer takes the unreleased money back.
5. **Compare with the real one.** Open the [v2 project on Sepolia](https://trustlaunch.pages.dev/sepolia/projects/0x9db2e7f89aab7a2f43534c1b2685fc4ac3888231c2ce987cfd8d3c1c27326a96): it is Completed, and each of the 15 main steps links to its transaction.

Everything in steps 1–4 is a **simulation in your browser** and is labelled MÔ PHỎNG on the screen. Its rules are compared with the compiled contracts by an automated test.

## The rest of the site

Every page carries one label: **DEMO / SIMULATION** (runs in your browser, no value), **SEPOLIA READ-ONLY** (live data, or a pinned snapshot that says so), or **RESTRICTED** (exists in the code, locked on the website). Old `/owner/...`, `/explore`, `/create`, `/dashboard` and `/activity` links still open and lead to the matching page.

| Open | Label | What to check |
|---|---|---|
| `/` and `/bat-dau/…` | DEMO / SIMULATION | The three role flows described above. |
| `/features`, `/about` | — | All features with their labels, and what TrustLaunch is for. |
| `/sepolia/projects`, a project, `/sepolia/reviewer`, `/sepolia/dashboard` | SEPOLIA READ-ONLY | Live registry, escrow and reviewer data, or a pinned snapshot when the RPC fails. Write buttons are locked. The dashboard reads an account only if you choose Connect. |
| `/demo/journey` | SEPOLIA READ-ONLY (historical) | The dated lifecycle of an older real project (Project B, v1) with its receipts. |
| `/credentials` | SEPOLIA READ-ONLY | Checks a non-transferable credential at one finalized block. Invalid input or an RPC failure never shows "verified". |
| `/phase5` | SEPOLIA READ-ONLY (historical) | The accepted Phase 5 run: 17 verified transactions and 1 Owner-approved skip. |
| `/vesting`, `/governance` | DEMO / SIMULATION | Fixture data and unsigned previews. |
| `/challenges` | DEMO / SIMULATION | Phase 4 offline workbench. Phase 4 is PARTIAL, and the source of its on-chain appeal contracts is [not in this repository](./docs/KNOWN_LIMITATIONS.md#13-phase-4-appeal-contracts-source-not-in-the-repository). |
| `/lab`, `/research` | DEMO / SIMULATION | Six labs (Hash, Merkle, EIP-712, EVM, PoW, PoS) and cited research cases. |
| `/docs` | — | Architecture, addresses, security boundary, known limitations. |
| `/sepolia/create` | RESTRICTED | Explains why on-chain creation is locked here and links to the simulation. |

### Phòng thí nghiệm (Research Labs) — `/lab`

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

You do not need a wallet. If you connect one anyway, the website can read only the chain ID and account: signing, sending, permission requests and minting are refused in the wallet transport and in the transaction runner. An already-authorized wallet is never contacted until you click Connect. **PROD-REPUTATION-001 remains OPEN:** MetaMask once warned about this domain and the cause was never found, although the domain was not on MetaMask's public phishing lists on 2026-12-24. Do not disable wallet protection.

Full DApp remains a separate local regression artifact and is not published. The source repository is public. A successful prior deployment does not establish current hosted availability or a fresh live-chain observation.

Automated equivalents (from `frontend/`): `TRUSTLAUNCH_PUBLICATION_URL=https://trustlaunch.pages.dev bun run test:publication-browser` and `bun run verify:deeplinks-live https://trustlaunch.pages.dev`.
