# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

TrustLaunch is an educational/portfolio milestone-escrow DApp on Sepolia (test tokens only; not audited, no mainnet claims). Start with `PROJECT_STATUS.md` for what is done, partial, deferred or out of scope. Use those labels exactly; never describe the project as "production-ready", "audited" or a phase as complete when that page says otherwise.

Documentation map: `docs/ARCHITECTURE.md` (contracts, money flow, project lifecycle), `docs/SECURITY_MODEL.md`, `docs/KNOWN_LIMITATIONS.md`, `docs/DEVELOPMENT.md` (setup, tests, release and rollback), `docs/V2_SPEC.vi.md`, `EVIDENCE_INDEX.md`. Older reports and evidence were removed from `main` in v2.1.0; `docs/ARCHIVE.md` links every one of them at a fixed commit. Keep the repository at 25 Markdown files or fewer: extend a living document instead of adding a dated report.

## Toolchain (match CI)

Node 24.19.0, Bun 1.4.2, Forge **1.8.4**, Solidity 0.8.30 (`evm_version = prague`, optimizer 200 runs). Forge versions differ in behaviour (invariant test counting; under 1.8.4 a `vm.expectRevert` before `new X()` ends the test after the first revert, so multi-case constructor-revert tests use try/catch + `TestBase.assertRevertReason`). If `forge --version` on PATH is not 1.8.4, call the versioned binary, e.g. `~/.foundry/versions/foundry-rs/foundry/v1.8.4/forge` (installed by `foundryup --install 1.8.4`).

## Commands

```bash
# contracts/
forge fmt --check
forge build
forge test
forge test --match-contract CredentialNFTTest      # one suite
forge test --match-test test_issue                 # one test (substring/regex, no ^$ anchors)
python3 scripts/verify_vendor_pins.py              # from repo root; vendored OpenZeppelin pins
python3 scripts/check_markdown_links.py            # from repo root; every internal and permanent Markdown link

# frontend/
bun install --frozen-lockfile
bun run lint                      # = tsc --noEmit (no ESLint)
bun run test --maxWorkers=2       # Vitest (excludes indexer store tests)
npx vitest run src/features/lab   # one directory or file
bun run test:indexer              # bun test, SQLite indexer
bun run build                     # public website: --mode owner -> dist (also runs check:portfolio-build)
bun run check:public-runtime && bun run check:public-assets
bun run build:full                # Full DApp -> dist-full (never published)
bun run check:full-runtime
bun run test:portfolio-browser    # Playwright against the public build (website-public + lab suites)
bun run test:browser              # Playwright against the Full DApp build
bun run test:vesting-browser && bun run test:governance-browser   # Phase 5 suites (local Anvil, random port)
npx playwright test --config playwright.credential.config.ts      # Phase 6 credential suite
bun run dev:portfolio             # public website dev (--mode owner);  bun run dev = Full DApp dev (port 3000)
```

Many frontend tests read Foundry artifacts from `contracts/out`; run `forge build` first in a fresh checkout or worktree, or ~8 test files fail with ENOENT. CI (`.github/workflows/ci.yml`) runs `contracts`, `evidence-tools` and five frontend jobs side by side (`frontend-checks`, `frontend-governance-indexer`, `frontend-website`, `frontend-dapp`, `frontend-local-chain`); `frontend` is the gate that needs all of them.

## Architecture

**Contracts (`contracts/src`)**
- `ProjectRegistry` creates one `MilestoneEscrow` per project (`new MilestoneEscrow(...)`); `projectId = keccak256(abi.encode(creator, keccak256(bytes(slug))))`.
- `ReviewCoordinator` + `ReviewerStaking` drive milestone review, timeouts, retries and reviewer stake.
- Phase 5 sandbox: `ProjectToken`, `ProjectVestingVault`, `ProtocolGovernor`, `TimelockedProtocolGovernor`. `SandboxGovernanceBootstrap` atomically creates only `TimelockController`, `SandboxGovernanceConfig` and `TimelockedProtocolGovernor`; the governor controls only `SandboxGovernanceConfig`.
- `contracts/phase4` is a separate Foundry project with the frozen Phase 4 trial source. Do not edit its `src/` or `deps/`.
- Phase 6: `CredentialNFT` (ERC-721 + ERC-5192 soulbound, permissionless `issue(bytes32)`, no admin/revocation); `tokenId = uint256(keccak256(abi.encode(chainid, registry, projectId)))`.
- OpenZeppelin is vendored with a `SOURCE.json` pin.

**Source must keep matching deployed bytecode.** Tests such as `frontend/src/preflight/credentialDeploy.test.ts` (initcode keccak guard) and the binding checks (`check:vesting-bindings`, `check:governance-bindings`) pin compiled artifacts to what is live on Sepolia. Because solc's metadata hash covers imported files, editing `MilestoneEscrow.sol` also changes `ProjectRegistry` and `CredentialNFT` bytecode. Do not change deployed contract sources without an explicit redeploy decision.

`main` holds the v2 contract source; v1 stays on Sepolia with H1 and M1 unfixed. v2 was deployed on 2026-12-24 (manifest `contracts/deployments/11155111/v2.json`, bytecode pins `contracts/deployments/v2-bytecode.json`); do not change its source either. `contracts/test/RegressionH1M1.t.sol` asserts the fixed behaviour. The v1 source and its `KnownIssues.t.sol`, which asserts the buggy behaviour, are kept at tag `v1-sepolia-final`, not on `main`; `bun run check:sepolia-bytecode` rebuilds v1 from that tag. The UI guard for G2-H1 on v1 projects is `frontend/src/blockchain/contributionGuard.ts` (fail-closed); see `docs/KNOWN_LIMITATIONS.md` §1 and §9.

**Frontend (`frontend/src`) has two build targets from one codebase** (`frontend/presentation.targets.json` binds mode to output)
- **Public website** (`--mode owner`, presentation `owner-review` → `dist`): the only published artifact. The former two-app "Portfolio Public" build was retired on 2026-11-13; names such as `dev:portfolio`, `check-portfolio-build.ts`, `playwright.portfolio.config.ts` and `PORTFOLIO_LEGACY_PATH` are kept but now build or check this website. It is read-only: nothing contacts a wallet until the visitor clicks Connect, and then only `eth_chainId`/`eth_accounts`/`eth_requestAccounts` are allowed (`app/ownerWalletPolicy.ts`); `isOwnerReview()` disables every transaction. Routes come from `app/ownerRoutes.tsx` (aliased as `@presentation/routes` in `vite.config.ts`). The menu has six sections; `features/publication/featureCatalog.ts` assigns every feature to one, and `SectionTabs.tsx` shows the tabs inside a section. Adding a public route means touching `ownerRoutes.tsx`, `featureCatalog.ts`, `app/pageMeta.json`, `publication.paths.json`, `app/presentation.test.tsx`, and the route lists in `browser/website-public.e2e.ts` (which asserts zero wallet requests on every route) and `browser/publication.browser.ts`.
- **Full DApp** (`--mode full` → `dist-full`): wallet flows, routes in `app/fullRoutes.tsx`. Local regression only.
- **Two languages.** No user-visible text in components: it goes into `src/i18n/messages/<bundle>/*.vi.ts(x)` and `*.en.ts(x)` (read with `messages.<bundle>.<file>`), whole sentences only. A route lists its bundles in `lazyPage([...])`. Hashes, evidence files, calldata and saved project data must never depend on the language. Browser suites run with `locale: 'vi-VN'` except `browser/english-*.e2e.ts`. Rules, including how amounts are read: `docs/DEVELOPMENT.md`, "Text and languages".
- `scripts/check-*.ts` enforce that the public bundle contains no Full DApp chunks, local API/Anvil RPC or secrets.
- `blockchain/` holds viem chain helpers (`registry.ts`, `evidenceFile.ts`); `features/*` are per-domain modules; `indexer/` is a local Bun/SQLite indexer; `preflight/` contains guarded Sepolia deploy/acceptance tooling.

Before touching anything compiled or deployed, use the `w3-07-dong-bang-bytecode` skill if it is installed.

## Deployment and commit conventions

- Cloudflare Pages is connected through its GitHub App with production branch `main`, and every other pushed branch gets a public preview build. Automatic production deployment history: 2026-11-10 PR #15's merge `d09e0d12` built production automatically (deployment `b9b12227`); 2026-11-13 the Cloudflare API read `production_deployments_enabled: false` (merges were then published only by a manual deploy, last `b4d7f072` of `bc2735af`); 2026-12-17 the Owner re-enabled automatic production deployments for `main` (dashboard: Settings → Builds → Branch control). **From 2026-12-17 a merge or push to `main` deploys production automatically.** To merge without deploying, start the merge-commit title (the head commit of the push) with `[CF-Pages-Skip]`; GitHub's default merge title does not carry the PR title's tag, so edit it by hand. The tag skips both preview and production builds, and Cloudflare matches it (and `[CI Skip]`, `[CI-Skip]`, `[Skip CI]`, `[Skip-CI]`) **anywhere in the full commit message, body included**: PR #18–#20 heads and `c6eaa1b6` (PR #23) got no preview because of it, while heads without it (`13d66295`, `046a0607`) did. Write a skip string into a commit message only when you really mean to skip the build. When a commit documents the skip convention itself, describe it in other words in the commit message (e.g. "the Cloudflare skip tag"); the literal string belongs only in files. Do not use a deploy hook to release. **Cloudflare Build command (dashboard; root `frontend`, output `dist`): since 2026-12-17 it is `bun install --frozen-lockfile && bun run build:publication`.** Before, it was `bun install --frozen-lockfile && bun run build && bun run check:public-runtime` (old preparation note, linked from `docs/ARCHIVE.md`). Reason for the change: that command never ran `scripts/package-publication.ts` or `check:publication`, so the deployed site had no `publication.json` (Pages answered `/publication.json` with the SPA's `index.html`, HTTP 200 `text/html`) and the publication guard ran only locally. `build:publication` runs `build`, `check:public-runtime`, packaging and `check:publication`; it was checked from a clean clone with no `contracts/out` and an empty Bun cache. Editing the `build:publication` script in `frontend/package.json` changes what Cloudflare runs. After a merge, confirm with the "Cloudflare Pages" check-run on the merge commit (`gh api repos/<owner>/<repo>/commits/<sha>/check-runs`) and the live bundle (see `docs/KNOWN_LIMITATIONS.md` §7).
- Merge PRs with merge commits (docs cite specific branch commit hashes that squashing would orphan).
- Never sign, broadcast or deploy to Sepolia, push, or force-push unless the Owner's current instruction explicitly authorizes that specific action. Owner signing happens in MetaMask via local pages, not via `cast send --browser` (it bundles a different wallet).
- Operational records live in gitignored dirs (`.verification/`, `.phase*`); do not commit or delete them.
- Final reports to the Owner are written in Vietnamese.
- The main checkout usually has uncommitted work from other branches. Do branch work in a worktree under `.worktrees/`; never switch branches or stash in the main checkout.
- Versioning: SemVer for the whole repo; the rules are at the top of `CHANGELOG.md` and match LiqSentry and GovVote. Record changes under `Unreleased`. When the Owner asks for a release, move them under the new number, update `version` in `frontend/package.json`, and add `docs/releases/vX.Y.Z.md`. Only the Owner creates tags and GitHub Releases; never edit a published version.

## graphify

A local checkout may have a graphify knowledge graph at graphify-out/ (god nodes, community structure, cross-file relationships). It is not committed on `main`; the rules below apply only where it exists.

Rules:
- When graphify-out/graph.json exists, run `graphify query "<question>"` before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. Read raw files only for lines the graph or an earlier read already located. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.
