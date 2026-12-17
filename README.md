# TrustLaunch

TrustLaunch is an educational EVM DApp for funding projects through reviewed milestones. It makes escrow custody, evidence commitments, decisions, payouts and refunds inspectable. It does not establish project quality or reviewer competence.

**Scope:** one public website at [trustlaunch.pages.dev](https://trustlaunch.pages.dev): interactive Demo, Sepolia read-only inspection, research labs and technical documentation, in a single shared interface (unified 2026-11-13; see [docs/UNIFIED_WEBSITE.vi.md](./docs/UNIFIED_WEBSITE.vi.md)). The website never signs or sends transactions. **Status:** first released as Portfolio Public v1.0.0 (2026-11-04). Phase 1–2 retain their dated acceptance; Phase 3 passed its Owner-approved revised scope; Phase 4 remains **PARTIAL**; the Phase 5 Sepolia sandbox was Owner-accepted on 2026-11-09. **Start with [PROJECT_STATUS.md](./PROJECT_STATUS.md).**

[Project status](./PROJECT_STATUS.md) · [Status register](./docs/STATUS_REGISTER.md) · [Recruiter demo guide](./DEMO_GUIDE.md) · [Release notes](./RELEASE_NOTES.md) · [Evidence index](./EVIDENCE_INDEX.md) · [Engineering docs](./docs/README.md) · [Historical Vietnamese overview](./README.vi.md)

## Try the portfolio

Open `/` (feature discovery), `/about` (what TrustLaunch solves) and `/explore` without a wallet. Every feature is labelled DEMO / SIMULATION, SEPOLIA READ-ONLY or RESTRICTED. Demo dashboards are simulations; the Project B journey (`/demo/journey`) identifies historical Sepolia receipts and labels its refund example as hypothetical.

For chain data, follow the journey's **“Xem dự án Sepolia · chỉ đọc”** link. Its `?registry=legacy` detail uses a dedicated display tree with no financial controls. Registry identity and escrow state are read at a common block. A pinned historical snapshot is labeled historical when live reads fail. See the [exact route](./DEMO_GUIDE.md#inspect-legacy-project-b-without-a-wallet).

The website never discovers an injected wallet on its own, including an already-authorized provider. A wallet is contacted only after an explicit Connect click, and then only for chain/account reads; signing, sending and minting are refused in the wallet transport and the transaction runner. Existing financial logic and wallet workflows remain in the separate **Full DApp** build; that artifact is not the public deployment output.

The hosted site is built from `main` by Cloudflare Pages: automatic production deployment was re-enabled on 2026-12-17, so a merge to `main` publishes unless its merge-commit title starts with `[CF-Pages-Skip]` (history in [docs/KNOWN_LIMITATIONS.md](./docs/KNOWN_LIMITATIONS.md) §7). The deployed revision and deployment ID, setup, deploy/rollback and limits are in [RELEASE_NOTES.md](./RELEASE_NOTES.md); the walkthrough is in [DEMO_GUIDE.md](./DEMO_GUIDE.md#website-walkthrough). Recovery is not required for this walkthrough.

## Features

| Capability | Implementation and evidence |
|---|---|
| Discovery | Registry identity, one escrow per project, metadata commitments and historical events |
| Funding | ERC-20 contributions, allocation tracking and isolated escrow custody |
| Milestones | Creator evidence, review/timeout rules, bounded retry and settlement |
| Payouts/refunds | Separate Creator credits, contributor refunds and reviewer reward/budget accounting |
| Wallet integration | viem, EIP-1193/EIP-6963, network/account checks, simulation and receipt tracking; outside this walkthrough |
| Token, vesting and governance (Phase 5 sandbox) | `ProjectToken`, `ProjectVestingVault` (immutable beneficiary, cliff/linear schedule), voting-only `ProtocolGovernor`, and `TimelockedProtocolGovernor` + `TimelockController` deployed atomically by `SandboxGovernanceBootstrap`, controlling only `SandboxGovernanceConfig`; test-only voting token, no treasury or escrow authority |
| Presentation | Simulated catalog/dashboards and a receipt-backed historical journey |
| Engineering | Foundry unit/fuzz/invariant tests, frontend/indexer tests, Playwright and GitHub Actions |

These are source capabilities with dated evidence, not fresh real-wallet acceptance of every feature on this candidate.

## Architecture

```mermaid
flowchart LR
    Demo[No-wallet simulated Demo] --> UI[React frontend]
    UI --> ReadView[Legacy Sepolia read-only view]
    ReadView --> RPC[Chain-checked public RPC]
    RPC --> Registry[ProjectRegistry]
    Registry --> Escrow[MilestoneEscrow]
    UI --> Snapshot[Pinned historical snapshot]
    UI --> Evidence[Evidence hashes and explorer links]
    Wallet[Separate Full DApp artifact] --> Coordinator[ReviewCoordinator]
    Coordinator --> Staking[ReviewerStaking]
    Coordinator --> Escrow
```

Live RPC determines current chain state. Snapshots and the local SQLite indexer support historical discovery and do not grant financial rights. The public build needs no continuously hosted indexer or private RPC key.

**Stack:** Solidity 0.8.30, Foundry/Anvil, React 19, TypeScript, Vite, Tailwind CSS, viem, Bun/SQLite, Playwright and IPFS. Hosting tooling targets Cloudflare Pages; this preparation does not deploy.

## Local setup

Use Node **24.19.0**, Bun **1.4.2**, Forge **1.8.4** and Solidity **0.8.30** to match CI.

```bash
cd frontend
bun install --frozen-lockfile
bun run build
bun run preview -- --host 127.0.0.1 --port 4312 --strictPort
```

The `build` script explicitly selects `--mode portfolio`, validates the artifact and writes only `frontend/dist`. [Presentation targets](./frontend/presentation.targets.json) bind the mode/output; [public hosting configuration](./frontend/wrangler.portfolio.json) selects `./dist`. Missing/unknown modes, malformed targets and conflicting presentation overrides fail before building. Missing/invalid client configuration stops rendering. URL/storage values cannot switch modes.

Open `http://127.0.0.1:4312`. The production preview uses checked-in Sepolia identities and public RPC; no wallet, environment file or secret is needed. Demo routes work without RPC. Live Sepolia reads require network availability.

For public UI development, use `bun run dev:portfolio`. For preserved Full DApp development, `bun run dev` explicitly selects Full mode on port 3000. Development chain overrides differ from production; see [frontend configuration](./frontend/README.md). Do not use Anvil data as Sepolia evidence.

For local Full DApp regression only: `bun run build:full` writes **dist-full**, and `bun run preview:full` serves that separate output. Do not publish it. The default build/preview remain Portfolio Public; Full DApp browser regressions are explicitly configured for the separate artifact.

```bash
# frontend/
bun run lint
bun run test --maxWorkers=2
bun run test:indexer
bun run build
bun run check:public-runtime
bun run check:public-assets
bunx --no-install playwright install --with-deps chromium
bun run test:portfolio-browser
bun run build:full
bun run test:browser
bunx --no-install playwright test --config final-ux.browser.config.ts

# contracts/
forge fmt --check
forge build
forge test
```

Current local counts (2026-11-09, branch `feature/phase5-sepolia-preflight`): **2,001 frontend unit tests in 134 files** (`bun run test --maxWorkers=2`) and **307 Foundry tests in 23 suites** (`forge test`), all passing. Counts recorded in older dated evidence describe their own candidates.

The complete candidate check list and evidence boundaries are in [EVIDENCE_INDEX.md](./EVIDENCE_INDEX.md). Browser fixtures are not actual Owner-wallet acceptance.

## Security and acceptance limits

- Sepolia uses mock tokens. No mainnet readiness or external security audit is claimed.
- **PROD-REPUTATION-001:** a MetaMask unsafe-site warning was reported for the hosted domain. On 2026-11-09 the domain was confirmed **not** on MetaMask's public phishing list; any remaining warning depends on third-party heuristics outside project control. Do not bypass wallet protections or invite external wallet connections.
- Original Phase 3 G1/G7 remain blocked and are labelled out of portfolio scope: they need a third-party-operated independent RPC source, not code changes. Previously approved revised-scope acceptance applies only to its exact archived V2 artifact and disclosed deviations, not automatically to this candidate.
- Phase 4 remains PARTIAL. The five remaining live scenarios are deferred by Owner decision; recovery is stopped and operational seal 94 and its evidence are preserved separately.
- **Phase 5 Sepolia sandbox acceptance (P5-10B, Option B)** was completed on 2026-11-09. All 18 steps are evidenced: 17 Owner-signed transactions verified on two independent RPCs, plus step 13 (the Against vote) skipped under explicit Owner approval after its 20-block voting window closed. The timed proposal therefore passed uncontested (0/600/0).
  - The canonical acceptance checks are complete for candidate `387b5ff0` and manifest `7ef8f78d…`, and the Owner's acceptance is recorded. Contract addresses and all transaction hashes: [public evidence](./docs/PHASE5_SEPOLIA_ACCEPTANCE_EVIDENCE.md).
  - The code never self-declares a Phase 5 PASS, and this is not a mainnet or production claim.
  - CI passes (frontend, contracts, evidence-tools) on `07aa8c3e`, which includes that candidate. The work lives on Draft PR #8 and is not merged or deployed.
- Hashes prove byte integrity, not truth, permanent availability or reviewer independence. Historical snapshots have cutoffs.
- Private keys, seed phrases and privileged tokens must never enter browser configuration. Raw Owner/operator recovery records are not exported into these docs.

See the [security model](./docs/SECURITY_MODEL.vi.md), [Phase 3 closure](./docs/PHASE3_CLOSURE_2026-11-02.vi.md) and [release notes](./RELEASE_NOTES.md). Repository visibility is unchanged; recruiter source access requires the Owner's chosen sharing arrangement.

## Repository map

```text
contracts/              Solidity, Foundry tests and deployment manifests
frontend/src/           React, chain/wallet integration and indexer code
frontend/browser/       Compiled-app Playwright tests
frontend/public/        Assets and pinned historical snapshots
docs/                   Architecture and dated acceptance evidence
.github/workflows/      Required CI checks
```
