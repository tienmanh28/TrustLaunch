# TrustLaunch

**Milestone escrow for crowdfunding, on Ethereum's Sepolia testnet.** Backers' money sits in a contract, not with the project. It is paid out one milestone at a time, only after a staked reviewer has accepted public evidence. If the project fails, the backers take back what was not released.

**Try it now, no wallet needed: [trustlaunch.pages.dev](https://trustlaunch.pages.dev/?lang=en)** · [Status](./PROJECT_STATUS.md) · [Architecture](./docs/ARCHITECTURE.md) · [Evidence](./EVIDENCE_INDEX.md) · [Known limitations](./docs/KNOWN_LIMITATIONS.md) · [Tiếng Việt](./README.vi.md)

> Learning and portfolio project. Testnet only, test tokens with no value, **not audited**. The site is in English and Vietnamese.

![First screen: "What would you like to do today?" with three choices: create a project, back a project, review a project](./docs/images/en/home-desktop.png)

## The problem

In ordinary crowdfunding the creator receives everything on day one, and backers can only hope. TrustLaunch changes three things:

| Question | Answer in the contracts |
|---|---|
| Who holds the money? | One `MilestoneEscrow` per project. Nobody, including the author of this code, has an admin key. |
| When is it paid? | After the creator submits evidence (its hash goes on chain) and a reviewer with 100 test tokens at stake approves it. |
| What if it goes wrong? | Goal missed, deadline missed, or evidence rejected twice: the unreleased money becomes refundable to backers in proportion. |

## Try it in two minutes

1. Open [the start page](https://trustlaunch.pages.dev/?lang=en) and pick a role. The site plays a **simulation** in your browser, clearly labelled, with the same rules as the contracts.
2. Each step is one card with one button: what to do, why, what your wallet would show, and where the money is. Switch between the three roles on the same project, or choose to reject the evidence and see the refund path.
3. Open the [real v2 project](https://trustlaunch.pages.dev/sepolia/projects/0x9db2e7f89aab7a2f43534c1b2685fc4ac3888231c2ce987cfd8d3c1c27326a96?lang=en): completed on Sepolia, with explorer links for its 15 main transactions.

<p>
<img src="./docs/images/en/creator-phone.png" width="240" alt="Creator flow on a phone: one task card with one button">
<img src="./docs/images/en/backer-phone.png" width="240" alt="Backer flow on a phone">
<img src="./docs/images/en/reviewer-phone.png" width="240" alt="Reviewer flow on a phone">
</p>

The public website can never sign or send a transaction. The same interface with real wallet actions is the **Full DApp**, which runs locally (see [Run it](#run-it)).

## Architecture

```mermaid
flowchart LR
    Sim[In-browser simulation] --> UI[React + viem]
    UI -->|read| RPC[Two or more public RPCs]
    UI -->|Full DApp only| Wallet[MetaMask]
    Wallet --> Registry[ProjectRegistry]
    Wallet --> Escrow
    Wallet --> Coordinator[ReviewCoordinator]
    Registry -->|creates one per project| Escrow[MilestoneEscrow]
    Coordinator -->|decision| Escrow
    Coordinator <-->|lock, release, slash| Staking[ReviewerStaking]
    Escrow -->|project completed| NFT[CredentialNFT, soulbound]
    UI --> IPFS[IPFS evidence, checked against its hash]
```

- **Contracts:** Solidity 0.8.30, Foundry. No proxy, no owner, no upgrade path.
- **Two builds from one codebase:** a read-only public site and the local Full DApp. The public build refuses every transaction at runtime, and a build check fails if a page that can sign (create project, vesting, governance, live beginner flow) is bundled.
- **One source for "what next":** the beginner cards read the current step from chain state, so a reload or another device shows the same step. The simulation is compared with the real contracts by a differential test.

**Stack:** Solidity, Foundry/Anvil, Halmos (escrow time windows only), React 19, TypeScript, Vite, Tailwind CSS, viem, Bun/SQLite, Playwright, IPFS, Cloudflare Pages.

## v2 on Sepolia (chain 11155111)

| Contract | Address |
|---|---|
| ProjectRegistry | [`0xA85edaA3a1D3D6f2Dac3EaAAE58992D2b55C4619`](https://sepolia.etherscan.io/address/0xA85edaA3a1D3D6f2Dac3EaAAE58992D2b55C4619#code) |
| ReviewCoordinator | [`0xb799944E3110574BB2D6A00dCE78B49ada914008`](https://sepolia.etherscan.io/address/0xb799944E3110574BB2D6A00dCE78B49ada914008#code) |
| ReviewerStaking | [`0x1c7691F52e918240c6c60cF42848fa2E2D9ad746`](https://sepolia.etherscan.io/address/0x1c7691F52e918240c6c60cF42848fa2E2D9ad746#code) |
| CredentialNFT | [`0xdaa6a38EC9AAB0b87A4279ED7219d499405eD5AF`](https://sepolia.etherscan.io/address/0xdaa6a38EC9AAB0b87A4279ED7219d499405eD5AF#code) |
| V2CoreDeployment (one-shot deployer) | [`0x5fB25D66298be8F610F0f00Dc638C8357155BFEb`](https://sepolia.etherscan.io/address/0x5fB25D66298be8F610F0f00Dc638C8357155BFEb#code) |
| Demo project escrow | [`0x74bCfA26BCC989bb72f185A16452f2cCBd9968f6`](https://sepolia.etherscan.io/address/0x74bCfA26BCC989bb72f185A16452f2cCBd9968f6#code) |
| MockUSDC (test token) | [`0xB6e887c91aEE5bF543545ccdF2Df717844ECd609`](https://sepolia.etherscan.io/address/0xB6e887c91aEE5bF543545ccdF2Df717844ECd609#code) |

The links open the verified source. These seven, five more from v1 and the Phase 5 governor (13 in total) are verified on Etherscan and, as `exact_match`, on Sourcify ([full list](./docs/evidence/v2-deploy-20261223/README.md#4-verify-source)).

v1 stays on Sepolia unchanged, with its known defects; see [PROJECT_STATUS](./PROJECT_STATUS.md).

## Check it yourself

```bash
# 1. The last 12 wallet transactions of the demo run (steps 9 to 20) and its final state, read from two RPC providers at one finalized block
python3 docs/evidence/v2-deploy-20261223/verify_owner_steps.py

# 2. The deployed code is what this source compiles to (in frontend/, after `bun install` and `forge build` in contracts/)
bun run check:sepolia-bytecode
```

The first command compares signer, target, event values, fees and balances: 202 checks passed on 2026-12-24 ([result](./docs/evidence/v2-deploy-20261223/DOI_CHIEU_BUOC_9_20.vi.md), Vietnamese). It needs `cast` from Foundry and rewrites its two result files with the newest block; `git restore docs/evidence/v2-deploy-20261223` brings the recorded ones back.

## What went wrong, and what I did about it

- **H1, high severity, found in v1.** A project that was fully funded before its creator registered it for review could neither start nor refund. With unusual review terms the money was locked for good. v1 cannot be changed, so the website blocks that path there. v2 refuses contributions before registration, rejects such terms when the project is created, and makes the money refundable if the project is not started within 7 days after the funding deadline.
- **M1, medium severity, found in v1.** Two milestone deadlines could be so close that finishing the first late made the second expire at once. v2 enforces the spacing in the constructor.
- **A wallet that wrapped the call.** At step 8 of the live run MetaMask sent the contribution inside `redeemDelegations` (EIP-7702). The money arrived, but the signing tool had approved a different target and stopped. That exposed a real defect in the website: it trusted the receipt status, and an outer transaction can succeed while the inner call fails. The website now accepts only the event of the TrustLaunch contract as proof ([incident record](./docs/evidence/v2-deploy-20261223/SU_CO_BUOC_8.vi.md), Vietnamese).

Details and what is still open: [KNOWN_LIMITATIONS](./docs/KNOWN_LIMITATIONS.md).

## Tests

Last full local run, 2026-12-26: 393 Foundry tests (35 suites), 4,207 frontend unit tests, 199 indexer tests and 188 Playwright browser tests in the suites that CI runs. Also run, locally only: the six beginner-flow scenarios on a fork of Sepolia, in English, once with plain wallets and once with MetaMask smart-account (EIP-7702) wallets. CI: [GitHub Actions](https://github.com/tienmanh28/TrustLaunch/actions).

## Run it

Node 24.19.0, Bun 1.4.2, Forge 1.8.4.

```bash
git clone https://github.com/tienmanh28/TrustLaunch.git
cd TrustLaunch/contracts && forge build && forge test
cd ../frontend && bun install --frozen-lockfile
bun run dev:portfolio     # public website, read-only
bun run dev               # Full DApp on http://localhost:3000, real wallet actions on Sepolia
```

`bun run build` writes the public site to `dist`; `bun run build:full` writes the Full DApp to `dist-full`, which is never published. More: [DEVELOPMENT](./docs/DEVELOPMENT.md).

## Honest limits

- Testnet and test tokens only. No external audit, and no claim that this is ready for real money.
- The three wallets of the v2 demo (creator, backer, reviewer) belong to **one person**. The run shows that the contracts work, not that independent people trusted them.
- The creator picks the reviewer. Reviewers lose stake for not answering, not for a wrong answer. A hash proves that a file did not change, not that it is true.
- Phase 3 is accepted in a revised scope with documented deviations. Phase 4 (challenges and appeals) is **partial**: one of six live scenarios was completed, and the source of its appeal contracts is in [`contracts/phase4`](./contracts/phase4/README.md) as a trial, not as v3.
- MetaMask once showed an unsafe-site warning for the demo domain. On 2026-12-24 the domain was not on MetaMask's public phishing lists, but the cause of that warning was never found, so the item [stays open](./docs/KNOWN_LIMITATIONS.md#4-prod-reputation-001--hosted-domain-warning). The demo needs no wallet.

## Repository map

```text
contracts/          Solidity sources, tests, deployment manifests
frontend/src/       React app, chain access, simulation, local indexer
frontend/browser/   Playwright tests
docs/               Living documents, deployment evidence, release notes
```

## Documents

| Read this | To find out |
|---|---|
| [PROJECT_STATUS](./PROJECT_STATUS.md) | What is done, partial and open |
| [ARCHITECTURE](./docs/ARCHITECTURE.md) | The contracts, how money moves, the life of a project |
| [SECURITY_MODEL](./docs/SECURITY_MODEL.md) | Who can do what, and what the design does not protect against |
| [KNOWN_LIMITATIONS](./docs/KNOWN_LIMITATIONS.md) | Defects, limits and accepted risks |
| [DEVELOPMENT](./docs/DEVELOPMENT.md) | Setup, tests, release and rollback |
| [EVIDENCE_INDEX](./EVIDENCE_INDEX.md) | Where each claim can be checked |
| [V2_SPEC](./docs/V2_SPEC.vi.md) (Vietnamese) | Every rule of the v2 contracts, with its reason |
| [ARCHIVE](./docs/ARCHIVE.md) | Older reports, each linked at a fixed commit |

License: [MIT](./LICENSE). Reporting a security problem: [SECURITY.md](./SECURITY.md).
