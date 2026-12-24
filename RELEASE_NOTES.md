# TrustLaunch v2.0.0 — release notes

**Released 2026-12-25** ([website](https://trustlaunch.pages.dev), PR [#25](https://github.com/tienmanh28/TrustLaunch/pull/25)). Testnet and test tokens only; no independent audit.

**For users**

- **Beginner mode is now the default.** Pick a role, follow one card at a time, see what the wallet will show before it opens, and see where the money is after every step. "Chuyên gia" (expert) keeps the previous screens and terms.
- **Try it without a wallet.** The public website plays the same three flows as a labelled simulation, including rejection and refund. It replaces the older browser-only demo; old links still open. Every form in the simulation that asks for typed text has a button that fills in an example, and amounts have one-tap buttons, so the whole story, including rejection and refund, can be played with clicks alone. The version with real signatures does not have that button.
- **The v2 demo project is Completed on Sepolia** and can be opened with links to its 15 main transactions. A pinned snapshot is shown, and labelled, when public RPCs fail.
- **Also new since v1.0.0, on the website since November 2026:** the Phase 5 token, vesting and governance sandbox, the `CredentialNFT` creator badge and six lab pages. This is the first numbered release that contains them.

**Contracts (v2, deployed on Sepolia 2026-12-24)**

- Fixes G2-H1 (HIGH): a funded but unenrolled project could lock its funds.
- Fixes M1 (MEDIUM): milestone deadlines could be too close together.
- Adds limits on funding, milestone and review periods. Remaining limits are in [KNOWN_LIMITATIONS §11](./docs/KNOWN_LIMITATIONS.md#11-independent-review-2026-12-23-findings-f1f8).
- v1 contracts cannot be changed and keep their defects. The website marks them as superseded and blocks contributions there.
- Addresses: [`v2.json`](./contracts/deployments/11155111/v2.json). Source: verified on Etherscan and, as `exact_match`, on Sourcify, for the five contracts, the demo escrow and seven v1 contracts ([links](./docs/evidence/v2-deploy-20261223/README.md#4-verify-source)).

**Fixes in the web app**

- Coming back to the page from another window no longer locks fields, clears typed text or closes a confirmation. Data is re-read in the background and checked again before signing.
- A successful receipt is no longer enough. An action counts only when the event of the TrustLaunch contract is present, which covers wallets that wrap calls (EIP-7702).
- The reviewer's reason can be loaded from a file, so its hash cannot differ by a trailing line break.
- Broken IPFS gateways removed. Demo wallets are labelled "Ví demo" everywhere.
- Each main page has its own title and description, and shared links show a preview image.

**Security and repository**

- The website is sent with a Content-Security-Policy that allows scripts from its own origin only (no inline script, no `eval`), names each RPC provider and IPFS gateway, and forbids framing. It also sends `X-Content-Type-Options`, `Referrer-Policy` and `Permissions-Policy`.
- Dependencies patched: `bun audit` went from 24 findings (1 critical, 10 high) to 2 high. Both are in the DOM library that only the unit tests use; see [KNOWN_LIMITATIONS §15](./docs/KNOWN_LIMITATIONS.md#15-dependencies-and-security-headers-2026-12-24).
- Added an MIT [LICENSE](./LICENSE) and a [SECURITY.md](./SECURITY.md).

**Tests (local run, 2026-12-24):** 393 Foundry tests (35 suites), 3,893 frontend unit tests, 199 indexer tests and 170 Playwright browser tests in the suites that CI runs. Also run, locally only: the six beginner-flow scenarios on a fork of Sepolia, once with plain wallets and once with MetaMask smart-account (EIP-7702) wallets.

**Known gaps:** Phase 4 is PARTIAL and the source of its appeal contracts is not in this repository; no usability study with real first-time users; the three v2 demo wallets belong to one person; the rejection and refund paths of v2 ran on a fork and in tests, not on Sepolia.

**Rollback:** revert the merge commit of PR #25 on `main`, or promote the previous deployment in Cloudflare Pages. The contracts are not affected by either.

---

# TrustLaunch — final release notes (2026-11-13)

> Historical. These notes describe the releases before v2.0.0 and keep their original wording.

TrustLaunch is an educational/portfolio milestone-escrow DApp on Sepolia. It uses test tokens only, has **no independent security audit**, and makes no mainnet claim. This file records the final publication release. Per-phase acceptance stays in [docs/STATUS_REGISTER.md](./docs/STATUS_REGISTER.md); nothing here upgrades a Phase 3/4 residual.

## Unified website release (2026-11-13)

**What changed:** the website is one application with one design. The Owner chose the interactive Demo interface (previously at `/owner/`) as the official design; `/` is now its feature discovery page (**Khám phá và thử các tính năng**), the former homepage content lives at `/about`, and `/docs` summarises architecture, security and limitations. The Portfolio Public build and the second `/owner/` copy are retired; old `/owner/...` links open the same pages at the root path. Smart contracts, Sepolia deployments and Phase 1–6 acceptance labels are unchanged. Details: [docs/UNIFIED_WEBSITE.vi.md](./docs/UNIFIED_WEBSITE.vi.md).

| Item | Value |
|---|---|
| PR | #20 (merge commit subject `[CF-Pages-Skip] Merge unified TrustLaunch website`) |
| Production source SHA | The merge commit of that PR on `main`; production is built from exactly that SHA (no later docs commit), and both values are recorded in the Owner handoff report |
| Production deployment ID | Recorded in the Owner handoff report (manual `wrangler pages deploy`, branch `main`) |
| Rollback | Previous production `daf71f6c-df99-4a89-a6f6-2c79e55eb29c` (source `32723fef`, two-app layout); see [Deploy and rollback](#deploy-and-rollback) |
| Artifact | `bun run build:publication`: one app in `dist`, 127 files, 29 routes, no `_redirects`/`404.html` (Pages SPA fallback) |
| Wallet / transactions | No wallet contact before an explicit Connect; identity reads only; signing/sending/minting refused in transport and transaction runner |

The sections below record the previous (two-app) publication release and remain accurate as history.

## Release identity

| Item | Value |
|---|---|
| Production URL | https://trustlaunch.pages.dev (owner review experience at `/owner/`) |
| Production source SHA (deployed) | `32723fef519099549e7e1230de139e25c90aadab` |
| Production deployment ID | `daf71f6c-df99-4a89-a6f6-2c79e55eb29c` (Cloudflare Pages project `trustlaunch`, manual deploy, branch `main`) |
| Previous production (before PR #18) | `3d0d8109-6d15-4b79-9993-8596dfb876b6` |
| Rollback baseline (before PR #17) | `9429be7d-2682-457d-a979-df1ba7eafef8` (main `909882489c55b9c92339f17a859a7472a5198ebf`) |
| Artifact fingerprint | `bun run build:publication` from `32723fef`: 157 files, 28 explicit routes; file-list SHA-256 `b6b3e6af89855c5ddf27940246d2bed8fbbf4fca3b5a6d11fb493ae3e4276c2f` |
| Final repository SHA | The merge commit of the final documentation/test PR is recorded in the Owner handoff report. It differs from the deployed SHA because that PR changes only a browser test and documents; see [Deployed versus repository revision](#deployed-versus-repository-revision). |

## What was released, and how

| PR | Merge commit | Content |
|---|---|---|
| #16 | `909882489c55b9c92339f17a859a7472a5198ebf` | Phase 6: five offline learning labs (Merkle, Signature/EIP-712, EVM Transaction, PoW, PoS) and creator CredentialNFT badge. |
| #17 | `60fb86669f722033a9e9920f0b340fd34008913f` | Publication of existing features: public `/features`, read-only Sepolia and interactive Demo under `/owner/`, CredentialNFT read-only verification, vesting/governance previews. |
| #18 | `32723fef519099549e7e1230de139e25c90aadab` | Hotfix: Pages `_redirects` now rewrite owner deep links to `/owner/ 200`. A rewrite to `/owner/index.html` made Pages answer `308 -> /owner/`, dropping the deep link. Adds `verify:deeplinks-live`. |
| final | see handoff | PoS Lab browser test synchronisation fix and this documentation. No runtime change. |

All four use merge commits (no squash/rebase). At this release the production artifact was **not** deployed by Git pushes: Cloudflare automatic production deployment was disabled (`production_deployments_enabled: false`, verified through the Cloudflare API on 2026-11-13), and production was updated only by a manual `wrangler pages deploy`. *(2026-12-17: automatic production deployment re-enabled; see [Deploy and rollback](#deploy-and-rollback).)*

## Feature inventory

Labels (never merged or relabelled):

- **LIVE ON-CHAIN** — exists on Sepolia as deployed contracts/transactions; the website does not create or change it.
- **SEPOLIA READ-ONLY** — the site reads live or pinned Sepolia data; it cannot sign or send.
- **DEMO / SIMULATION** — browser-local state or pure client computation; no chain write, hashes/balances are simulated.
- **RESTRICTED** — implemented but deliberately not exposed on the public site.

| Area | Routes | Label |
|---|---|---|
| Escrow, registry, reviewer staking/coordinator contracts; Phase 5 sandbox (17 verified tx + 1 Owner-approved skip); CredentialNFT with D2 credential | — | LIVE ON-CHAIN |
| Escrow/registry/project detail/reviewer/dashboard views | `/owner/sepolia`, `/owner/sepolia/projects[/:projectId]`, `/owner/sepolia/dashboard`, `/owner/sepolia/reviewer`, legacy Project B view | SEPOLIA READ-ONLY |
| CredentialNFT verification (two RPCs, finalized block, bytecode/immutable proof) | `/owner/credentials` | SEPOLIA READ-ONLY |
| Phase 5 historical evidence | `/owner/phase5` | SEPOLIA READ-ONLY (historical, dated; not current state) |
| Create/fund/proof/vote/release/terminate/refund; investor and founder dashboards; activity | `/owner/create`, `/owner/explore`, `/owner/projects/:projectId`, `/owner/dashboard`, `/owner/founder/projects/:projectId`, `/owner/activity` | DEMO / SIMULATION |
| Historical Project B walkthrough | `/demo/journey`, `/owner/demo/journey` | DEMO (dated record, not live balances) |
| Vesting and governance previews (unsigned payloads, fixtures) | `/owner/vesting`, `/owner/governance[/proposals]` | DEMO / SIMULATION |
| Challenges workbench and reputation (offline projection) | `/owner/challenges` | DEMO / SIMULATION |
| Research Labs: Hash, Merkle, Signature/EIP-712, EVM Transaction, PoW, PoS | `/lab`, `/lab?tool=…`, `/owner/lab` | DEMO / SIMULATION (pure client, no wallet/RPC) |
| Research cases and DemoEconomics | `/research`, `/research/:caseId` | DEMO / SIMULATION (cited, assumption-labelled) |
| Real funding/claims/withdrawals, reviewer staking writes, vesting/governance writes, CredentialNFT mint, Phase 4 LIVE scenarios, deploy/pinning/indexer tooling | — | RESTRICTED |

The full per-feature classification is [FEATURE_PUBLICATION_MATRIX.vi.md](./FEATURE_PUBLICATION_MATRIX.vi.md).

## Test and CI results

Run `43405419639` on `main` @ `32723fef`: **SUCCESS** (rerun of the failed `frontend` job; see the known issue below).

| Suite | Result |
|---|---|
| Foundry | 329 passed, 0 failed (26 suites) |
| Vitest | 3,330 passed (163 files) |
| Playwright — Portfolio public + 5 labs | 61 passed |
| Playwright — Full DApp | 32 passed |
| Playwright — publication (owner site) | 9 passed |
| Playwright — vesting / governance / credential / phase5-readiness / final-ux | 8 / 7 / 4 / 10 / 5 passed |
| evidence-tools job | success |

Hosted acceptance against production (2026-11-13, deployment `daf71f6c`): deep links 31 routes / 91 raw requests / desktop+mobile / reload preserved **PASS**; publication browser suite **9/9 PASS**; CredentialNFT live read-only **PASS** with zero wallet/signing requests; Research Labs: 55/56 PASS on the first full hosted run (the single failure was the PoS test race below), then the fixed `pos-lab` spec passed 16/16 on production (plus 6/6 repeats of the Pause test). The other 40 Lab tests were not re-run after the fix because it changes only that spec. Evidence: [EVIDENCE_INDEX.md](./EVIDENCE_INDEX.md).

### Known issue found and fixed: PoS Lab test race

`browser/pos-lab.browser.ts` "Pause/Resume keep one quiet native Worker…" failed once on `main` CI and 6/6 on production, while passing 4/4 locally. Cause (test synchronisation, not product): after Start the state is `RUNNING` but the Pause button stays disabled until the Worker acknowledges start (`pending` cleared in `usePosSimulation.ts`; `PosLabPage.tsx` enables Pause only when `state === 'RUNNING' && !pending`). The test pressed Enter on the still-disabled button, which is ignored, and on a higher-latency origin the 1,024-round run completed first. Fix: wait for `toBeEnabled()` on Pause before pressing it (condition-based, no sleep). No assertion removed; PoS logic untouched. After the fix: local 16/16 (and 6/6 repeat) and production 16/16 (and 6/6 repeat).

## Deployed versus repository revision

The deployed production artifact is built from `32723fef`. The final PR touches only `frontend/browser/pos-lab.browser.ts` and documentation. A rebuild of `build:publication` from the final repository SHA is compared against the deployed file-list checksum above (see the handoff report); production is **not** redeployed for a tests/docs-only change.

## Operational notes and deviations (recorded, not hidden)

1. **PR #18 merge commit lacks `[CF-Pages-Skip]`.** Its title is `Merge pull request #18: fix(publication): owner deep links rewrite target`; the PR title/head carried the tag but the merge subject was set without it. Cloudflare automatic production deployment was disabled, so no automatic production build resulted; a Preview build on the merge commit was not checked. Final PR merge subject carries the tag.
2. **Automatic production deployment was off at this release** (`production_branch: main`, `production_deployments_enabled: false`, preview setting `custom`); merging did not publish. *Re-enabled by the Owner on 2026-12-17: a merge to `main` now publishes unless the merge-commit title starts with `[CF-Pages-Skip]`.*
3. **PROD-REPUTATION-001 remains OPEN** (MetaMask domain warning unverified). The public site asks for no wallet; do not bypass wallet protections.

## Setup

```bash
# contracts/  (Forge 1.8.4, solc 0.8.30)
forge build && forge test
# frontend/  (Node 24.19.0, Bun 1.4.2) — run `forge build` first; many tests read contracts/out
bun install --frozen-lockfile
bun run lint && bun run test --maxWorkers=2
bun run build:publication        # public + owner artifacts into dist (exact release artifact)
node scripts/serve-publication.mjs   # local server on 127.0.0.1:4328 emulating the Pages rewrites
bun run dev:portfolio            # public UI dev
```

See [README.md](./README.md#run-it) for the full local setup.

## Deploy and rollback

**Since 2026-12-17 (current):** automatic production deployment for `main` is on again (timeline: 2026-11-10 PR #15's merge `d09e0d12` auto-deployed; 2026-11-13 the API read `production_deployments_enabled: false`; 2026-12-17 the Owner re-enabled it). A merge to `main` deploys production through the Cloudflare Pages Git integration. To merge without deploying, start the merge-commit title with `[CF-Pages-Skip]` (GitHub's default merge title does not carry the PR title's tag). Releases do not use deploy hooks. After each merge, confirm the "Cloudflare Pages" check-run on the merge commit and the live bundle on both `trustlaunch.pages.dev` and the deployment URL.

Manual deploy (historical procedure used while automatic deployment was off; requires Cloudflare access; project/domain/secrets are not changed):

```bash
cd frontend && bun run build:publication
npx wrangler pages deploy dist --project-name trustlaunch --branch main --commit-hash <SHA> --commit-message "<message>"
LD_LIBRARY_PATH=<browser libs on WSL> bun run verify:deeplinks-live https://trustlaunch.pages.dev ../.verification/deeplinks-live
```

Rollback options (documented; **no rollback was performed or tested** in this release):

1. Cloudflare dashboard -> Pages -> `trustlaunch` -> Deployments -> select a previous production deployment -> *Rollback to this deployment*. Candidates: `3d0d8109-6d15-4b79-9993-8596dfb876b6` (before PR #18; owner deep links answer 308 and lose their path) or `9429be7d-2682-457d-a979-df1ba7eafef8` (before PR #17; no `/owner/` experience). Whether the dashboard offers rollback while automatic production deployments are disabled was not verified.
2. Rebuild a known SHA in a clean worktree and re-run the manual deploy command above with that SHA; verify with `verify:deeplinks-live` and `test:publication-browser` (`TRUSTLAUNCH_PUBLICATION_URL=https://trustlaunch.pages.dev`).

## Owner website walkthrough

See [DEMO_GUIDE.md](./DEMO_GUIDE.md#the-rest-of-the-site) (rewritten for the unified website).

## Historical residuals and limits (unchanged)

- **Phase 3:** original scope PARTIAL; G1/G7 BLOCKED (need third-party independent RPC acquisition); revised scope DONE / PASS WITH DOCUMENTED DEVIATION.
- **Phase 4:** PARTIAL — 1 of 6 live scenarios done, five Owner-deferred; advanced recovery stopped at seal 94 (33 finalized transactions); four historical policy deviations retained.
- **Phase 5:** DONE for the Owner-accepted Sepolia sandbox (17 VERIFIED + 1 OWNER-APPROVED SKIP); production token/treasury policy deferred.
- **Phase 6:** technical deliverables published read-only/Demo as above; the Phase 6 matrix criteria were PROPOSED and this release is **not** a recorded Owner acceptance of them unless the status register says so.
- **M1 deadline spacing:** contract fix lives on `v2/m1-deadline-regression`, not merged or deployed; mitigated by a UI guard (see [docs/KNOWN_LIMITATIONS.md](./docs/KNOWN_LIMITATIONS.md)). Deployed contracts still accept too-close deadlines.
- **No independent security audit** of any contract; Sepolia test tokens only; production token economics out of scope; RPC availability and pinned-snapshot freshness are external limits.

This release does **not** claim that Phases 1–6 all reached strict closure, production-readiness, an audit, or mainnet suitability.
