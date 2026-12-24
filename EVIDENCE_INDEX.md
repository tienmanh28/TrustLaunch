# TrustLaunch — evidence index

This index separates exact-commit CI, local candidate checks, historical chain evidence and acceptance gaps. Raw Owner/operator recovery records, credentials and wallet sessions are not copied into public documentation.

## v2 on Sepolia (2026-12-24)

| Item | Evidence |
|---|---|
| Deployed contracts | [`v2.json`](./contracts/deployments/11155111/v2.json); reviewed bytecode [`v2-bytecode.json`](./contracts/deployments/v2-bytecode.json); `bun run check:sepolia-bytecode` compares both with the chain |
| Demo run, steps 9–20 | [Result](./docs/evidence/v2-deploy-20261223/DOI_CHIEU_BUOC_9_20.vi.md) (Vietnamese), [JSON](./docs/evidence/v2-deploy-20261223/owner-steps-onchain.json), [read-only verifier](./docs/evidence/v2-deploy-20261223/verify_owner_steps.py): 202 checks passed, 0 failed, two RPC providers, finalized block 12401701 |
| Step 8 incident | [Record](./docs/evidence/v2-deploy-20261223/SU_CO_BUOC_8.vi.md) (Vietnamese) |
| Source verification | [Etherscan and Sourcify links](./docs/evidence/v2-deploy-20261223/README.md#4-verify-source): five v2 contracts, the demo escrow and seven v1 contracts are verified on Etherscan (run by the Owner on 2026-12-24, 13 of 13) and `exact_match` on Sourcify |
| H1 and M1 regression tests | [`RegressionH1M1.t.sol`](./contracts/test/RegressionH1M1.t.sol) |
| Tests | Local run 2026-12-24: 393 Foundry tests (35 suites), 3,877 frontend unit tests, 199 indexer tests and 162 Playwright browser tests in the suites that CI runs. Also run, locally only: the six beginner-flow scenarios on a fork of Sepolia, once with plain wallets and once with MetaMask smart-account (EIP-7702) wallets. CI: runs on PR [#25](https://github.com/tienmanh28/TrustLaunch/pull/25) |

Not claimed: independent audit, use by independent people (one person held all three wallets), v2 rejection or refund paths on Sepolia (fork and tests only), source availability for the Phase 4 appeal contracts.

## Final publication release (2026-11-13) — replaced by v2.0.0 on 2026-12-25

Everything in the sections after this one is the earlier Portfolio v1.0 candidate record and is kept unchanged as history. For the release of 2026-11-13, use this section. For the current one, use the v2 section above and [RELEASE_NOTES.md](./RELEASE_NOTES.md).

| Item | Evidence |
|---|---|
| Deployed source / production | `main` @ `32723fef519099549e7e1230de139e25c90aadab`; Cloudflare deployment `daf71f6c-df99-4a89-a6f6-2c79e55eb29c` (canonical deployment confirmed through the Cloudflare API on 2026-11-13; `production_deployments_enabled: false` at that read). *2026-12-17: superseded by the manual deploy `b4d7f072` of `bc2735af`, which the live site serves; see KNOWN_LIMITATIONS §7.* |
| PR history | #16 `909882489c55` (Phase 6 labs), #17 `60fb86669f72` (publication), #18 `32723fef519099549e7e1230de139e25c90aadab` (deep-link hotfix); final tests/docs PR recorded in the handoff report |
| CI | Run [43405419639](https://github.com/tienmanh28/TrustLaunch/actions/runs/43405419639) on `32723fef`: contracts, evidence-tools, frontend SUCCESS (the first `frontend` attempt failed on the PoS Pause test race; the rerun passed). PR #18 runs [43403050619](https://github.com/tienmanh28/TrustLaunch/actions/runs/43403050619) and [43403040926](https://github.com/tienmanh28/TrustLaunch/actions/runs/43403040926) SUCCESS |
| Test totals | Foundry 329; Vitest 3,330 (163 files); Playwright 61 portfolio+labs, 32 Full, 9 publication, 8 vesting, 7 governance, 4 credential, 10 phase5-readiness, 5 final-ux |
| Hosted acceptance (production) | `verify:deeplinks-live`: PASS, 31 routes, 91 raw requests, desktop+mobile, reload preserved. `test:publication-browser` against production: 9/9. `verify-publication-live`: CredentialNFT read-only PASS, zero wallet/signing requests. Research Labs: 55/56 then the fixed PoS spec 16/16 (6/6 Pause repeats) |
| Artifact | `build:publication`: 157 files, 28 explicit routes; file-list SHA-256 `b6b3e6af89855c5ddf27940246d2bed8fbbf4fca3b5a6d11fb493ae3e4276c2f`; 42 root files of production byte-identical to the local `dist` |
| PoS race | Diagnosis: Pause button disabled while `pending==='start'` (`PosLabPage.tsx`, `usePosSimulation.ts`); production original 6/6 fail, local 4/4 pass, synchronised variant 3/3 pass, official fixed spec local 16/16 and production 16/16 |
| Raw verification JSON and the release package | Outside git (operational): `~/trustlaunch-evidence/final-20261113*/` — `deeplinks-live.json`, `publication-browser-hosted.json`, `labs-*.json`, checksums, source and evidence archives, handoff report |

Not claimed: independent audit, mainnet readiness, Owner acceptance of the Phase 6 PROPOSED matrix, closure of Phase 3 G1/G7 or Phase 4 LIVE scenarios.

## Portfolio v1.0 candidate — source and CI (historical)

- Base [`bf411598b12934fd6295c7bca38bd9e87e878f9f`](https://github.com/tienmanh28/TrustLaunch/commit/bf411598b12934fd6295c7bca38bd9e87e878f9f) has parents `7181e0cb8d57c9ad209c196461141dc8835a6900` and `4b3025aeeefc2ccb922592df5e572333af987a74`.
- Base and previous release HEAD share tree `9d23d58e4588a67ecc1d36118a06245b2c1f36eb`.
- [Base CI run 41467570530](https://github.com/tienmanh28/TrustLaunch/actions/runs/41467570530): contracts, frontend and evidence-tools SUCCESS; rechecked during preparation.
- [Workflow](./.github/workflows/ci.yml): pinned tools/actions, frozen-lockfile install, contract/frontend/indexer/backend/browser checks and evidence fixtures.

*(Written while the repository was private; it is public now.)* The CI run certifies the base, not the uncommitted candidate docs.

## Candidate validation — Task 03

The final candidate changes the frontend presentation boundary in addition to the four release documents. It does not change contracts or financial permissions. Existing Full DApp code and tests remain available in their explicit separate build. The base CI above applies to its original commit, not this uncommitted candidate.

Targeted checks ran before final regressions on 2026-11-04/05 ICT. On resume, all final reports were recovered complete; no runtime/test/config source had changed since the public build, so completed suites were reused rather than rerun. Fixtures remain synthetic and are never reported as live chain acceptance.

| Final candidate validation | Result and scope |
|---|---|
| Presentation policy/provider unit tests | **44 PASS**, included in the full unit total below |
| Portfolio Public compiled browser | **5 PASS**: approved routes, excluded direct URLs, deep links/refresh, mobile/desktop and absent/authorized mock provider; zero provider calls/writes |
| Fail-closed builds | **3 expected rejections**: missing mode, unknown mode, conflicting presentation override; public artifact retained |
| Full DApp unit regression | **1,541 PASS / 117 files** |
| Full DApp compiled browser regression | **32 Chromium + 5 final-UX PASS** on `dist-full` |
| Foundry | fmt/build PASS; **172 tests / 14 suites PASS**, zero failed/skipped, seed `0x20261104` |
| Indexer / backend | **198 indexer tests / 7 files**, API checks and **45 backend fixture cases PASS** |
| Typechecks/tooling | lint, deployment/Phase 2/pinning/history script checks, **9 evidence-tool tests** and actionlint PASS |
| Artifacts | public/full builds and runtime checks PASS; frozen offline install PASS; public-assets scan PASS |

The public artifact contains no Full DApp page chunks. Its hosting configuration selects `./dist`, not `dist-full`; no validation records, `node_modules` directory or sensitive artifact paths are shipped in that output, and the public-assets scan detected no credential signatures. Bundled application dependencies remain necessary. Full route declarations match the original route declarations, while contracts and the financial gateway implementations remain unchanged. This establishes tested compatibility, not a new real-wallet or hosted acceptance.

Live verification completed at **2026-11-05 00:11:37 ICT**. The public preview and independent Publicnode/Tenderly reads agree at block **12063819**, hash `0x7fc65fa75b229055f85f7ec502c438fdbb9d71e7f213b21228e3c562ae1c2242`: Project B **Completed**, contributed/Creator withdrawn **1,000 / 1,000 mUSDC**, escrow balance **0**. Whole-page checks found no wallet controls, financial forms or internal navigation outside the allowlist. The preview issued **13 read-only RPC objects** and attempted no write. No wallet was injected in this live observation; authorized-provider behavior is covered separately by compiled fixture tests.

Earlier targeted failures and the live proof's initial missing-mode/rate-limit attempts remain in ignored diagnostics. The successful independent RPC proof used the same endpoints with paced read requests; no application guard, chain identity or result was relaxed. This is common-block read evidence, not a new transaction or finality acceptance.

```bash
# frontend/; Node 24.19.0, Bun 1.4.2
bun install --frozen-lockfile --offline
bunx --no-install vitest run src/app/presentation.test.tsx --maxWorkers=2
bun run lint
bun run build
bun run check:portfolio-build
bun run check:public-runtime
bun run check:public-assets
bun run test:portfolio-browser

# Separate Full DApp regression artifact, never public output
bun run test --maxWorkers=2
bun run test:indexer
bun run test:indexer-api
bun run test:reviewer-backend
bun run build:full
bun run check:full-runtime
bun run test:browser
bunx --no-install playwright test --config final-ux.browser.config.ts

# Existing contract and evidence checks
# contracts/: Forge 1.8.4 / solc 0.8.30
forge fmt --check
forge build
forge test --offline --fuzz-seed 0x20261104
# repository root
python3 -m unittest discover -s scripts/tests -p test_phase3_evidence.py -v
```

This inventory distinguishes publishable source/docs from local tooling. Four release documents were prepared in Task 01; its ignored `readonly-smoke.mjs` helper, JSON observations, logs and generated dependencies/output were also created locally. They are not part of the four-document commit scope. Task 03 adds presentation source, build/CI configuration and tests; its ignored probes/logs/hashes remain separate. No raw recovery approvals or wallet-session records are exported.

The Task 01 observation at 2026-11-04 23:25:45 ICT used block 12063591. It checked the legacy content subtree, not the old shared header/navigation, so it did not establish the new whole-page public boundary. Its failure and corrected probe are preserved locally. Task 03 independently tests the entire shell and records a new chain observation separately; no prior LIVE acceptance is inferred.

## Contracts and chain evidence

| Reference | Supported scope |
|---|---|
| [Contracts](./contracts/README.md), [Foundry config](./contracts/foundry.toml) | Authorization/lifecycle/accounting tests, fuzzing and invariants |
| [Phase 1 acceptance](./docs/PHASE1_ACCEPTANCE_2026-09-27.vi.md) | Dated success/refund receipts and source/runtime comparison |
| [Phase 2 closure](./docs/PHASE2_FINAL_SUMMARY_2026-10-05.vi.md) | Registry/isolation, Project B lifecycle and Project C acceptance with limits |
| [Legacy manifest](./contracts/deployments/sepolia/registry-manifest.json) | Registry/token/deployment identities for the read-only view |
| [Phase 3 identities](./frontend/src/blockchain/phase3Deployment.json) | Separate active stack, not legacy Project B or Phase 4 |
| [Journey references](./frontend/src/pages/DemoJourneyPage/journey.ts) | Public transaction hashes/blocks/events for funding through Creator withdrawal |
| [D2-L financial acceptance](./docs/PHASE3_D2L_FINANCIAL_ACCEPTANCE_2026-10-09.md) | Specific Creator/reviewer payouts and budget refund; documented wrapper/accounting limits |

The journey's refund illustration is hypothetical. D2-L reviewer-budget refund is distinct from contributor escrow refund. Historical receipts are not new execution by this candidate.

## Read-only and presentation boundaries

- [Build policy](./frontend/presentation.config.ts) and [targets](./frontend/presentation.targets.json) require an explicit, consistent target. [Public hosting config](./frontend/wrangler.portfolio.json) selects `dist`; Full regression output is `dist-full`.
- Public route graph (`frontend/src/app/portfolioRoutes.tsx`; removed by the 2026-11-13 website unification, last present at `7806edda`) does not import Full DApp page modules. The [route allowlist](./frontend/src/app/portfolioPolicy.ts) binds the approved legacy ID/Registry and evidence URI/hash. Excluded direct URLs render a blocked page before page mounting.
- Presentation shell (`frontend/src/app/PortfolioPresentation.tsx`; removed by the 2026-11-13 website unification, last present at `7806edda`), Header/Sidebar/Footer, supporting Demo pages and error recovery remove transaction invitations. [Wallet boundary](./frontend/src/blockchain/walletProvider.ts) rejects discovery and dispatch outside explicit Full mode.
- [LegacyRegistryView](./frontend/src/pages/SepoliaProjectPage/LegacyRegistryView.tsx) preserves common-block Registry/escrow reads and live/historical labels. [RegistryGateway](./frontend/src/blockchain/registryGateway.ts) retains its legacy-create rejection before provider access.
- [RPC transport](./frontend/src/blockchain/rpcTransport.ts) and [batch adapter](./frontend/src/blockchain/rpcBatch.ts) retain their read-only method policy. [Snapshot validator](./frontend/src/blockchain/historicalSnapshot.ts) checks integrity/identity/cutoff; it does not establish independent-source completeness.
- [Public unit tests](./frontend/src/app/presentation.test.tsx) and compiled browser tests (`frontend/browser/portfolio-public.e2e.ts`; removed by the 2026-11-13 website unification, last present at `7806edda`) cover public boundaries, authorized providers and Full behavior preservation. They are not live-wallet acceptance.

## Acceptance and security

[Phase 3 closure](./docs/PHASE3_CLOSURE_2026-11-02.vi.md) and [status](./docs/PHASE3_ACCEPTANCE_STATUS.json) retain original PARTIAL/G1/G7 BLOCKED and exact revised-scope acceptance with deviations. [Offline Phase 4 limits](./docs/PHASE4_OFFLINE_RELEASE_CANDIDATE_2026-11-02.vi.md) do not establish LIVE acceptance. Older operational snapshots remain dated history.

Current local recovery checkpoint is seal 94/33 finalized. Recovery is stopped; A/B/C-r2 and raw operational evidence stay preserved outside the recruiter documentation. [Security model](./docs/SECURITY_MODEL.vi.md) retains **PROD-REPUTATION-001 OPEN**. No wallet-protection bypass or external-wallet readiness is claimed.
