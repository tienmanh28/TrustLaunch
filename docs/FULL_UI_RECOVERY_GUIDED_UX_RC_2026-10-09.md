# TrustLaunch — Full UI recovery + Guided UX combined RC, 2026-10-09

## 1. Root cause recap

The established forensic finding is A + B with a dirty-build identity gap: deployment `9486e8ff-455e-4d76-9832-041ffc9ed339` was built from `a5e7f7c` plus audited uncommitted frontend work. The clean wallet/session RC `a865830190cb9a356870eb09952c429d9812c6f7` intentionally excluded that broader presentation. The visible reversal happened at the wallet/session deployment. The subsequent financial-history RC inherited that narrower presentation. No Cloudflare rollback, browser cache rollback or source loss caused it. This RC recovers presentation while retaining accepted correctness.

## 2. Production base

Accepted production source: `37342be09740e819be7f5ffd1d6ce5a82e370533`; deployment `090ba00a-3655-4c71-9a67-2e622603f337`. Financial history, wallet/session, reviewer discovery, RPC fallback and authorization code remain inherited. Production was not redeployed or modified.

## 3. Guided UX base

Base: `996f7331522af97b342a4a4e98efd021385cb411`, whose parent is the accepted production commit. New worktree: `/tmp/trustlaunch-full-ui-rc`, branch `ux/full-ui-guided-rc-20261009`. Actual HEAD and clean porcelain status were checked immediately after creation, before transferring presentation. Existing `/tmp/trustlaunch-guided-ux-rc` remains unchanged. This is a new combined candidate, not a modification to either prior RC.

## 4. Earlier dirty deployment evidence

Source material includes original `PRODUCTION_RELEASE_ACCEPTANCE_2026-10-08.md`, `FINAL_UX_CLEANUP_REVIEW_2026-10-08.md`, `VISUAL_FIDELITY_REVIEW_2026-10-08.vi.md`, `GUIDED_UX_BEGINNER_MODE_IMPLEMENTATION.md`, wallet isolation and financial-history acceptance reports, and the inherited Guided UX RC report. The preserved wallet-isolation file-hash snapshot independently matches current development Sidebar, ProjectCard, ProjectVisual and HomePage bytes. The larger current visual-fidelity file has later additions; it was selectively integrated.

[Preserved source hashes](evidence/full-ui-recovery/preserved-source-proof.json) distinguish matching historical source from adapted pieces. Historical screenshots copied for local review: [home](evidence/full-ui-recovery/reference-01-home-1440.png), [detail](evidence/full-ui-recovery/reference-10-d2-advanced-1440.png), [discovery](evidence/full-ui-recovery/reference-12-project-discovery-375.png). Historical screenshots are references, not fresh live D2-M observations.

## 5. Recovered UI inventory

A sidebar/navigation; B home/discovery; C project cards; D project detail; E styling; F responsive; G shared presentation; H tests; I minimal required support. Every changed source/support file is classified below and in the [included inventory](evidence/full-ui-recovery/included-inventory.json). Mixed pages were adapted at presentation boundaries rather than copied wholesale. Original worktree source was only read.

## 6. Excluded UI inventory

[Excluded development candidates](evidence/full-ui-recovery/excluded-development-candidates.json) classifies 165 remaining frontend candidates as J unrelated or K uncertain. No J/K implementation is included. Exclusions cover business/research/economics routes, legacy Registry logic, development wallet/gateway/indexer/policy changes, dependency manifests/lockfiles, deployment scripts and broad support chains. Research navigation, unsupported economics card link, legacy project query and outdated roadmap claims were omitted. Existing production routes and demo data are retained.

## 7. Sidebar/navigation recovery

RESTORED: desktop fixed sidebar, mobile toggle/scrim, current route including project deep links, route-close/Escape behavior, and testnet tools. Closed mobile sidebar links are inert and hidden from assistive technology. Escape returns focus to the toggle. The old Header nav and its unused menu state were removed, leaving one primary navigation. Wallet controls use the unchanged production OnchainWalletControl; avatar is decorative. One Guided/Advanced control remains in the shared shell. Route headings update document titles; path scrolling and delayed anchors are covered by tests.

## 8. Home/project discovery recovery

RESTORED: preserved primary/secondary landing panels, protocol illustration/flow, live Registry discovery area, optional verified titles/funding/milestone summaries, explicit demo cards and contextual links. Adaptation uses existing RegistryGateway/discoverProjects/historicalDiscovery and public SepoliaGateway reads. Optional summaries are pinned to the discovery block, bounded to two concurrent projects and three home cards, cancelled on unmount, and never substituted with demo data on failure. Directory pagination remains production behavior. Unknown progress is explicitly unavailable rather than fabricated.

## 9. Project-card recovery

RESTORED: deterministic artwork, state badges, verified metadata when available, exact six-decimal funding display, completed milestone counts, reviewer cue, valid current bytes32 deep links and independent technical/copy controls. State and amounts come from supplied canonical data; artwork does not decide state. Unsafe URI schemes and credentials remain non-clickable. The production IPFS gateway/allowlist was extracted without importing development gateway configuration. Demo cards are marked demo and retain existing demo values. Tests check counts up to 100 cards, full-value copying/failure, unsafe URI rejection and verified summary precision.

## 10. Project-detail recovery

RESTORED: project artwork/title, funding overview, evidence integrity/full hashes, technical disclosures and responsive hierarchy. Existing Guided lifecycle progression is distinct from the single financial funding summary. Canonical project financial history remains primary. Archived project state and indexed activity render only as fallback when the live/canonical presentation is unavailable. Recent raw escrow events remain on the standalone escrow view; the combined page suppresses that second timeline. No canonical history reader, attribution, continuation, deduplication or ordering implementation was replaced. Existing reviewer action/status components remain inherited.

## 11. Visual-fidelity CSS analysis

Relevant preserved rules: palette/tokens, light surfaces, navigation geometry, home primary/secondary panels, decorative art, cards, funding/evidence/reviewer styling, typography and breakpoints. Foundation is index.css; visual-fidelity.css owns presentation geometry; guided-ux.css loads last and owns explanation/data wrapping and the mobile creation connector guard. Local Latin/Vietnamese Space Grotesk and JetBrains Mono files include their licenses; no dependency changes or external font requests are required.

Superseded/duplicate: development Guided journey/wizard blocks were omitted; existing Guided behavior rules remain. Obsolete/unreferenced: business-research CSS and 69 unused selector groups were excluded after checking actual component use. [CSS exclusions](evidence/full-ui-recovery/css-exclusions.json) record that review. Generated Button/caption class names were checked explicitly and their relevant styling retained. No new !important overrides were introduced to resolve conflicts; existing reduced-motion/foundation declarations were retained. The observed 768px demo-toolbar overflow was fixed by wrapping its controls and postponing the side-by-side heading layout until desktop.

## 12. Guided UX preservation

PASS: Creator five-step wizard and draft preservation; Contributor approval vs contribution; Reviewer invitations/decision/stake/reward/budget guidance; shared action explanations and money/signature/next-step previews; tooltips, optional Web3 details, disabled reasons, loading/empty/error/retry distinctions, activity-filter labels and mobile connector fix. All Guided implementation files are byte-identical to the base. Expanded Contributor/invitation previews retain all four explanation questions and close on Escape. Mode switches preserve wizard stage. Expanded evidence hashes and technical card details remain usable without overflow.

## 13. Protocol-safety review

[Safety evidence](evidence/full-ui-recovery/protocol-safety.json): 155 protected files across contracts, blockchain, indexer, wallet, reviewer, Guided core and package/config boundaries are byte-identical to the Guided base. The SepoliaEscrowPage read/session/transaction body is byte-identical; changed props control presentation only. Project-page read effects remain intact. New discovery support only calls existing public read paths; it does not create a wallet client or transaction runner.

Contract addresses/selectors/calldata/amount calculations/decimals/chain ID/authorization/state transitions/timeout/retry/reviewer economics/slashing/rewards are unchanged. Contracts changed: 0. Protocol implementation changed: 0. D2-M was not contacted by browser RPC: every external request and every POST was aborted. D2-M mutated: NO. Live transactions/signatures/deployments/pushes: 0. The supplied active D2-M state/deadline was not refreshed or acted on in this task. Reference fixture: project `0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840`, Reviewer B `0x87Dd4D01056B295dEAe4396d8A7603175361A270`, attempt 1/2, principal 100 mUSDC, available 0, locked 100, active reviews 1. Authoritative supplied timeout deadline is 06:27:24 11/10/2026 UTC+07; timeout requires chain timestamp strictly greater than it. No timeout/retry action was performed.

## 14. Regression

| Gate | Result | Evidence |
|---|---|---|
| Focused recovered UI + Guided/role/wallet/history | 204 PASS, 21 files | [focused log](evidence/full-ui-recovery/focused.txt) |
| Full frontend | 579 PASS, 60 files | [frontend log](evidence/full-ui-recovery/frontend.txt) |
| Applicable indexer | 6 PASS, 2 files | [indexer log](evidence/full-ui-recovery/indexer.txt) |
| TypeScript | PASS | [log](evidence/full-ui-recovery/typescript.txt) |
| Lint (repository tsc command) | PASS | [log](evidence/full-ui-recovery/lint.txt) |
| Build | PASS | [log](evidence/full-ui-recovery/build.txt) |
| Browser | 39 PASS; zero overflow/page errors | [results](evidence/full-ui-recovery/browser-after.json) |

Focused command: `bunx vitest run src/components/layout/Sidebar.test.tsx src/components/layout/RouteScrollReset.test.tsx src/components/layout/RoutePageTitle.test.tsx src/pages/HomePage/HomeProjectDiscovery.test.tsx src/features/registry/RegistryProjectCard.test.tsx src/features/guided src/features/wallet/OnchainWalletControl.session.test.tsx src/features/reviewer src/blockchain/sessionPreflight.test.ts src/blockchain/walletProvider.test.ts src/blockchain/walletReconnect.test.ts src/blockchain/canonicalFinancialHistory.test.ts src/blockchain/reviewerHistory.test.ts src/blockchain/reviewerHistoryGateway.test.ts`.

Full frontend: `bun run test`; indexer: `bun test src/indexer/store.test.ts src/indexer/sync.test.ts`; TypeScript: `bunx tsc --noEmit`; lint/build: `bun run lint`, `bun run build`. Full suite includes readModel/RPC fallback, reviewer auto-discovery and event-history tests. Focused lifecycle tests cover automatic discovery, account/chain change, refresh/watchdog, prepared actions, readback and reload. Canonical history tests cover continuation/deduplication/order/wallet attribution. Counts follow the isolated production base; unrelated development indexer tests were not imported. Build retains the existing large-chunk advisory; it is not a gate failure.

## 15. Responsive QA

Widths: 375, 768, 1440; height 950. Thirteen views × three widths: home, demo discovery, activity, Creator wizard, Contributor fixture, Reviewer decision fixture, Creator active fixture, invitation fixture, canonical history/stake/evidence/card fixture, Registry directory, reviewer dashboard, project detail and creator portfolio. This exceeds the prior 24-view matrix. Built app pages use local preview port 3035; isolated synthetic role fixtures use local Vite port 3034. No external GET/POST or wallet invocation is allowed by the [browser harness](evidence/full-ui-recovery/browser-acceptance.cjs).

Navigation open/Escape and active route, wizard progression/modes, filter labels, expanded transaction previews, canonical seven-event history, full hashes and technical details are asserted. Screenshots cover all 39 combinations plus expanded previews. No horizontal overflow or JavaScript page errors. Actual directory/detail pages exercise disconnected/offline fail-closed presentation; connected roles/current balances/history are synthetic fixtures and mocked regression tests, not fresh live wallet acceptance. No production-connected signing or write acceptance was attempted.

## 16. Visual comparison

| Area | Comparison | Intentional difference |
|---|---|---|
| Sidebar/navigation | RESTORED | One nav; research link omitted; accessible closed mobile state |
| Home/discovery | RESTORED and IMPROVED | Preserved current development split panels and truthful verified/unknown discovery; reference older screenshot had broader full-width hero |
| Project cards | RESTORED | Decorative art and source-derived amounts; unsupported economics/legacy links omitted |
| Detail/funding/evidence | RESTORED and IMPROVED | One funding summary and one canonical history; production history correctness retained |
| Creator wizard | IMPROVED | Earlier visual step geometry plus later Guided explanations, stages and mobile guard |
| Reviewer | RESTORED and IMPROVED | Shared recovered presentation with later Guided previews/canonical financial history |
| Research/BI, duplicate history, obsolete roadmap | INTENTIONALLY NOT RESTORED | Outside supported production architecture or contradictory to coherent merged UX |

Reference screenshots were inspected alongside current home, wizard and synthetic detail/history screenshots. Pixel identity is not claimed: data/network fixtures differ, and safer Guided/canonical systems intentionally replace older presentation. Current [desktop home](evidence/full-ui-recovery/after-home-1440.png), [tablet wizard](evidence/full-ui-recovery/after-creator-768.png), [mobile expanded history/evidence](evidence/full-ui-recovery/after-history-expanded-375.png) and [expanded Contributor preview](evidence/full-ui-recovery/after-contributor-preview-375.png) demonstrate the combined visual identity.

## 17. Release diff

44 frontend source/support files: 26 TypeScript implementation/support files, five stylesheets, five direct regression-test files, one local-only QA entry, one HTML font-link cleanup and six font/license assets. Text additions/deletions are recorded per file below; four font binaries have no line counts. Evidence/report additions are separate audit artifacts. No package/config/deployment/contract/blockchain/indexer/core wallet/reviewer/Guided logic files change. Unrelated implementation: 0.

| File | Class | Lines | Why included |
|---|---|---|---|
| `frontend/index.html` | I | +0/−3 | Remove external font requests; use locally packaged preserved fonts. |
| `frontend/public/assets/fonts/jetbrains-mono-LICENSE.txt` | I | +93/−0 | Locally package preserved Latin/Vietnamese font bytes or their redistribution license; no package/lockfile dependency changes. |
| `frontend/public/assets/fonts/jetbrains-mono-latin-wght-normal.woff2` | I | binary | Locally package preserved Latin/Vietnamese font bytes or their redistribution license; no package/lockfile dependency changes. |
| `frontend/public/assets/fonts/jetbrains-mono-vietnamese-wght-normal.woff2` | I | binary | Locally package preserved Latin/Vietnamese font bytes or their redistribution license; no package/lockfile dependency changes. |
| `frontend/public/assets/fonts/space-grotesk-LICENSE.txt` | I | +93/−0 | Locally package preserved Latin/Vietnamese font bytes or their redistribution license; no package/lockfile dependency changes. |
| `frontend/public/assets/fonts/space-grotesk-latin-wght-normal.woff2` | I | binary | Locally package preserved Latin/Vietnamese font bytes or their redistribution license; no package/lockfile dependency changes. |
| `frontend/public/assets/fonts/space-grotesk-vietnamese-wght-normal.woff2` | I | binary | Locally package preserved Latin/Vietnamese font bytes or their redistribution license; no package/lockfile dependency changes. |
| `frontend/scripts/guided-qa.tsx` | H | +14/−2 | Extend local-only role fixtures with canonical synthetic financial history, stake summary and recovered funding/cards; no wallet provider or transaction runner. |
| `frontend/src/components/layout/AppLayout.tsx` | A,F | +15/−6 | One Sidebar and Header shell, existing Guided mode provider, mode toggle and demo provenance. |
| `frontend/src/components/layout/Footer.tsx` | A | +11/−32 | Compact non-home footer and existing marketing footer, current feature labels; exclude obsolete roadmap claims. |
| `frontend/src/components/layout/Header.tsx` | A,G | +25/−119 | Recovered network/testnet/wallet presentation, avatar and Escape handling; remove the old navigation; preserve production OnchainWalletControl. |
| `frontend/src/components/layout/RoutePageTitle.test.tsx` | H | +31/−0 | Direct regression test for recovered navigation, route title/scroll, cards or verified discovery. Existing production assertions retained; card gateway expectation matches production. |
| `frontend/src/components/layout/RoutePageTitle.tsx` | G | +21/−0 | Update document title from the loaded route heading. |
| `frontend/src/components/layout/RouteScrollReset.test.tsx` | H | +73/−0 | Direct regression test for recovered navigation, route title/scroll, cards or verified discovery. Existing production assertions retained; card gateway expectation matches production. |
| `frontend/src/components/layout/RouteScrollReset.tsx` | G | +57/−0 | Reset path scroll, preserve query navigation and lazy anchor targeting, stop anchor tracking on interaction. |
| `frontend/src/components/layout/Sidebar.test.tsx` | H | +24/−0 | Direct regression test for recovered navigation, route title/scroll, cards or verified discovery. Existing production assertions retained; card gateway expectation matches production. |
| `frontend/src/components/layout/Sidebar.tsx` | A,F | +46/−0 | Recovered desktop/mobile navigation, active project route, Escape/route close, inert closed mobile links; exclude research navigation. |
| `frontend/src/components/ui/Button.tsx` | G | +9/−6 | Preserved styling hooks and span rendering inside Links avoid nested interactive elements; native action-button semantics remain. |
| `frontend/src/components/ui/EvidenceIntegrityCard.tsx` | D,G | +15/−0 | Present original evidence bytes/hash/URI and safe external link, without changing hashing or submission. |
| `frontend/src/components/ui/HashDisplay.tsx` | D,G | +6/−0 | Truncated/full hash with copy result and graceful failure. |
| `frontend/src/components/ui/ProjectFundingOverview.tsx` | D,G | +17/−0 | One contract-derived funding/milestone summary, credited amount and refund pool; distinct from guided lifecycle steps. |
| `frontend/src/components/ui/ProjectVisual.tsx` | C,G | +27/−0 | Deterministic decorative project art; caller supplies any state, artwork does not determine protocol state. |
| `frontend/src/components/ui/ProtocolFlow.tsx` | B,G | +13/−0 | Illustrative five-step explanation separate from live project progress. |
| `frontend/src/components/ui/ProtocolVisual.tsx` | B,G | +26/−0 | Preserved decorative hero illustration. |
| `frontend/src/components/ui/WalletAvatar.tsx` | A,G | +6/−0 | Deterministic decorative wallet avatar. |
| `frontend/src/features/projects/ProjectCard.tsx` | C | +13/−23 | Recovered demo cards and milestone count; existing canonical demo data; exclude unsupported economics link. |
| `frontend/src/features/registry/RegistryProjectCard.test.tsx` | H | +48/−0 | Direct regression test for recovered navigation, route title/scroll, cards or verified discovery. Existing production assertions retained; card gateway expectation matches production. |
| `frontend/src/features/registry/RegistryProjectCard.tsx` | C | +86/−0 | Recovered real Registry cards with optional verified metadata/snapshot summary, full technical values and safe bytes32 deep links; no legacy routes. |
| `frontend/src/features/registry/registry-project-card.css` | C,E,F | +39/−0 | Recovered card, technical disclosure and responsive grid geometry. |
| `frontend/src/features/registry/registryProjectHref.ts` | I | +5/−0 | Validate bytes32 before linking to current production Registry route; omit unsupported legacy query. |
| `frontend/src/guided-ux.css` | E,F | +2/−6 | Retain Guided explanation/wrapping/modal rules and mobile connector fix; visual-fidelity owns wizard geometry. |
| `frontend/src/index.css` | E,F | +333/−2 | Shared palette, typography, shell/art/funding/evidence/reviewer foundations and responsive geometry; unused preserved selectors removed. |
| `frontend/src/main.tsx` | I | +2/−0 | Load local fonts, foundational CSS, visual-fidelity CSS, then Guided behavior CSS in explicit order. |
| `frontend/src/pages/ExplorePage/ExplorePage.tsx` | F | +3/−3 | Wrap demo toolbar and defer side-by-side heading/actions to desktop; fixes observed 768px overflow only. |
| `frontend/src/pages/HomePage/HomePage.tsx` | B | +52/−83 | Recovered primary/secondary home panels, art/flow, discovery and demo cards; exclude research navigation and obsolete community-voting claim in escrow explanation. |
| `frontend/src/pages/HomePage/HomeProjectDiscovery.test.tsx` | H | +69/−0 | Direct regression test for recovered navigation, route title/scroll, cards or verified discovery. Existing production assertions retained; card gateway expectation matches production. |
| `frontend/src/pages/HomePage/HomeProjectDiscovery.tsx` | B,I | +52/−0 | Adapt preserved home discovery to production Registry/readModel with pinned read-only optional summaries, verified metadata, cancellation and explicit unavailable/archive states. |
| `frontend/src/pages/SepoliaEscrowPage/SepoliaEscrowPage.tsx` | D | +20/−20 | Recovered funding and evidence presentation, Guided technical disclosures; suppress recent-event timeline when combined page has canonical financial history. Read/session/action body byte-identical. |
| `frontend/src/pages/SepoliaProjectPage/SepoliaProjectPage.tsx` | D | +11/−8 | Recovered artwork/title/technical disclosure; canonical financial history remains primary, archived state/activity only fallback; production Registry effects unchanged. |
| `frontend/src/pages/SepoliaProjectsPage/SepoliaProjectsPage.tsx` | B,C | +40/−15 | Card directory, optional bounded read-only summaries pinned to discovery block, explicit data source/modes and existing pagination/refresh; no legacy Registry dependency. |
| `frontend/src/recovered-fonts.css` | E,I | +32/−0 | Latin/Vietnamese variable-font faces for preserved typography, served locally. |
| `frontend/src/utils/clipboard.ts` | G,I | +22/−0 | Minimal preserved clipboard fallback; no wallet or blockchain access. |
| `frontend/src/utils/resourceLink.ts` | G,I | +4/−0 | Extract the production evidenceLink URI allowlist verbatim; no reviewer dependency chain or development gateway import. |
| `frontend/src/visual-fidelity.css` | E,F | +213/−0 | Relevant preserved palette, shell/home/card/wizard geometry only; exclude business research, duplicate Guided rules and unused selectors, preserve generated class styling. |

## 18. RC identity

The authorized single local commit message is `feat: restore full TrustLaunch UI with guided UX`. This report is included in that commit; its exact hash is resolved by `git -C /tmp/trustlaunch-full-ui-rc rev-parse HEAD` and printed in the final summary. Parent must be `996f7331522af97b342a4a4e98efd021385cb411`. No self-referential commit hash is embedded in its own committed report.

[Build identity](evidence/full-ui-recovery/build-identity.json) records the exact frontend source-file SHA-256 hashes, public build variables and 60 built artifact hashes using the existing artifact-manifest audit pattern. No noisy identity UI, risky runtime mechanism or deployment script was added. Runtime HTML alone still lacks a commit marker; any future release must preserve this manifest alongside its exact RC commit and deployment record rather than identify a dirty build by HEAD alone. Postcommit `/tmp/trustlaunch-full-ui-isolation/rc-identity.json` records the exact local commit, parent, cleanliness and manifest SHA-256.

## 19. Worktree integrity

[Precommit preservation evidence](evidence/full-ui-recovery/integrity.json): development HEAD/index/status and all 2,731 audited files unchanged; Guided HEAD/index/status and all 688 audited files unchanged. Existing wallet/financial worktrees retain their exact heads and clean tracked status. [Development initial state](evidence/full-ui-recovery/development-before.json) and [Guided initial state](evidence/full-ui-recovery/guided-before.json) record branch/status/staging boundaries. Complete before-file/index snapshots remain in `/tmp/trustlaunch-full-ui-isolation`. Postcommit verification repeats the same comparisons and is recorded in the external RC identity record. No reset, clean, discard or destructive stash was performed.

## 20. Decision

READY. All local correctness, protocol-isolation, presentation, responsive/browser and preservation gates pass. Freeze this exact combined RC after its one local commit. Do not deploy automatically while the live D2-M Phase 3 acceptance sequence remains active. Production remains unchanged. D2-M mutated: NO; live transactions: 0; wallet signatures: 0; contract changes: 0; deployments: 0; pushes: 0.
